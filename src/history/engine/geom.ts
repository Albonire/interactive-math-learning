import { Rng, TAU, lerp } from './rng';

export type Pt = [number, number];

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 40, rot = 0): Pt[] {
  const pts: Pt[] = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return pts;
}

export function circle(cx: number, cy: number, r: number, n = 40): Pt[] {
  return ellipse(cx, cy, r, r, n);
}

/** Organic closed shape: an ellipse whose radius wanders smoothly. */
export function blob(cx: number, cy: number, rx: number, ry: number, R: Rng, wobble = 0.12, n = 32): Pt[] {
  const k = 3 + Math.floor(R() * 3);
  const ph = [R() * TAU, R() * TAU, R() * TAU];
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const m =
      1 +
      wobble * (0.6 * Math.sin(a * k + ph[0]) + 0.3 * Math.sin(a * (k + 2) + ph[1]) + 0.2 * Math.sin(a * 7 + ph[2]));
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return pts;
}

/** Puffy cloud / tree-crown outline: scalloped bumps around an ellipse. */
export function scallop(cx: number, cy: number, rx: number, ry: number, bumps: number, R: Rng, depth = 0.18): Pt[] {
  const pts: Pt[] = [];
  const per = 6;
  const n = bumps * per;
  const off = R() * TAU;
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * TAU;
    const local = (i % per) / per;
    const bump = Math.sin(local * Math.PI);
    const m = 1 - depth + depth * bump * (0.8 + 0.4 * R());
    pts.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return pts;
}

export function rect(x: number, y: number, w: number, h: number): Pt[] {
  return [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
}

export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 24): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

/** Chaikin corner cutting. */
export function smooth(pts: Pt[], closed = false, iterations = 2): Pt[] {
  let out = pts;
  for (let it = 0; it < iterations; it++) {
    const next: Pt[] = [];
    const n = out.length;
    if (n < 3) return out;
    const lim = closed ? n : n - 1;
    if (!closed) next.push(out[0]);
    for (let i = 0; i < lim; i++) {
      const a = out[i];
      const b = out[(i + 1) % n];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) next.push(out[n - 1]);
    out = next;
  }
  return out;
}

/** Catmull-Rom spline through control points. */
export function spline(ctrl: Pt[], perSeg = 8): Pt[] {
  if (ctrl.length < 3) return ctrl.slice();
  const pts: Pt[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let j = 0; j < perSeg; j++) {
      const t = j / perSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(ctrl[ctrl.length - 1]);
  return pts;
}

export function bbox(pts: Pt[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}

export function translate(pts: Pt[], dx: number, dy: number): Pt[] {
  return pts.map(([x, y]) => [x + dx, y + dy] as Pt);
}

export function mirrorX(pts: Pt[], cx: number): Pt[] {
  return pts.map(([x, y]) => [2 * cx - x, y] as Pt);
}

export function rotate(pts: Pt[], cx: number, cy: number, a: number): Pt[] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return pts.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    return [cx + dx * c - dy * s, cy + dx * s + dy * c] as Pt;
  });
}

/**
 * Turns a centre line with per-point widths into a closed outline, used for limbs,
 * sleeves, branches and anything else that should be drawn as a filled tapered shape.
 */
export function thicken(line: Pt[], widths: number | number[]): Pt[] {
  const n = line.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const w = (Array.isArray(widths) ? widths[Math.min(i, widths.length - 1)] : widths) / 2;
    left.push([line[i][0] - dy * w, line[i][1] + dx * w]);
    right.push([line[i][0] + dy * w, line[i][1] - dx * w]);
  }
  return left.concat(right.reverse());
}

/** Resamples a polyline at roughly even spacing. */
export function resample(pts: Pt[], step: number, closed = false): Pt[] {
  const src = closed ? pts.concat([pts[0]]) : pts;
  const out: Pt[] = [src[0]];
  let carry = 0;
  for (let i = 1; i < src.length; i++) {
    const a = src[i - 1];
    const b = src[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (seg === 0) continue;
    let d = step - carry;
    while (d <= seg) {
      const t = d / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      d += step;
    }
    carry = seg - (d - step);
  }
  const last = src[src.length - 1];
  const tail = out[out.length - 1];
  if (!closed && (tail[0] !== last[0] || tail[1] !== last[1])) out.push(last);
  return out;
}

export function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Two-bone inverse kinematics: returns the elbow (or knee) for a limb reaching from root to target. */
export function ik(root: Pt, target: Pt, l1: number, l2: number, bend: number): Pt {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, Math.hypot(dx, dy)));
  const a = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const off = Math.acos(Math.max(-1, Math.min(1, cosA))) * bend;
  return [root[0] + Math.cos(a + off) * l1, root[1] + Math.sin(a + off) * l1];
}

/** Sorted horizontal scanline intervals [x0, x1] inside a polygon at height y. */
export function spans(poly: Pt[], y: number): Array<[number, number]> {
  const n = poly.length;
  if (n < 3) return [];
  const xs: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
      const t = (y - a[1]) / (b[1] - a[1]);
      xs.push(a[0] + (b[0] - a[0]) * t);
    }
  }
  xs.sort((u, v) => u - v);
  const out: Array<[number, number]> = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1] - xs[i] > 0.25) out.push([xs[i], xs[i + 1]]);
  }
  return out;
}

/** Subdivides a polyline so no segment exceeds `step` units (for smooth skinning and sway). */
export function dense(pts: Pt[], closed = false, step = 10): Pt[] {
  if (pts.length < 2) return pts.slice();
  const out: Pt[] = [];
  const lim = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < lim; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.ceil(seg / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}

/** Shrinks (d > 0) or expands (d < 0) a simple polygon inward along vertex normals. */
export function shrink(poly: Pt[], d: number): Pt[] {
  const n = poly.length;
  if (n < 3) return poly.slice();
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const sgn = area > 0 ? -1 : 1;
  const out: Pt[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = poly[(i - 1 + n) % n];
    const b = poly[(i + 1) % n];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    out[i] = [poly[i][0] + (ty / l) * d * sgn, poly[i][1] - (tx / l) * d * sgn];
  }
  return out;
}

export interface TubeResult {
  mid: Pt[];
  top: Pt[];
  bot: Pt[];
  poly: Pt[];
  back: Pt[];
  belly: Pt[];
  pointAt(t: number, v?: number): [number, number, number];
}

/**
 * Builds an organic variable-radius body/limb tube from spine joints [x, y, rTop, rBot?].
 * Returns full outline (`poly`), upper half (`back`), lower half (`belly`), and `pointAt`.
 */
export function tube(
  joints: Array<[number, number, number, number?]>,
  o: { perSeg?: number; capStart?: boolean; capEnd?: boolean } = {}
): TubeResult {
  const perSeg = o.perSeg ?? 5;
  const ctrl: Pt[] = joints.map((j) => [j[0], j[1]]);
  const mid = spline(ctrl, perSeg);
  const m = mid.length;
  const ra = new Float32Array(m);
  const rb = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const f = (i / Math.max(1, m - 1)) * (joints.length - 1);
    const k = Math.min(joints.length - 2, Math.floor(f));
    const u = f - k;
    const j0 = joints[k];
    const j1 = joints[k + 1];
    ra[i] = lerp(j0[2], j1[2], u);
    rb[i] = lerp(j0[3] ?? j0[2], j1[3] ?? j1[2], u);
  }
  const top: Pt[] = new Array(m);
  const bot: Pt[] = new Array(m);
  const tan: Pt[] = new Array(m);
  for (let i = 0; i < m; i++) {
    const a = mid[Math.max(0, i - 1)];
    const b = mid[Math.min(m - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const tx = dx / l;
    const ty = dy / l;
    tan[i] = [tx, ty];
    top[i] = [mid[i][0] + ty * ra[i], mid[i][1] - tx * ra[i]];
    bot[i] = [mid[i][0] - ty * rb[i], mid[i][1] + tx * rb[i]];
  }
  const capEnd: Pt[] = [];
  if (o.capEnd !== false) {
    const r = (ra[m - 1] + rb[m - 1]) * 0.5;
    const [tx, ty] = tan[m - 1];
    const c = mid[m - 1];
    for (let k = 1; k < 5; k++) {
      const a = (k / 5) * Math.PI;
      capEnd.push([c[0] + ty * Math.cos(a) * r + tx * Math.sin(a) * r * 0.85, c[1] - tx * Math.cos(a) * r + ty * Math.sin(a) * r * 0.85]);
    }
  }
  const capStart: Pt[] = [];
  if (o.capStart !== false) {
    const r = (ra[0] + rb[0]) * 0.5;
    const [tx, ty] = tan[0];
    const c = mid[0];
    for (let k = 1; k < 5; k++) {
      const a = (k / 5) * Math.PI;
      capStart.push([c[0] - ty * Math.cos(a) * r - tx * Math.sin(a) * r * 0.85, c[1] + tx * Math.cos(a) * r - ty * Math.sin(a) * r * 0.85]);
    }
  }
  const poly = [...top, ...capEnd, ...bot.slice().reverse(), ...capStart];
  const back = [...top, ...mid.slice().reverse()];
  const belly = [...mid, ...bot.slice().reverse()];
  const pointAt = (t: number, v = 0): [number, number, number] => {
    const f = Math.max(0, Math.min(1, t)) * (m - 1);
    const i = Math.min(m - 2, Math.floor(f));
    const u = f - i;
    const x = lerp(mid[i][0], mid[i + 1][0], u);
    const y = lerp(mid[i][1], mid[i + 1][1], u);
    const tx = lerp(tan[i][0], tan[i + 1][0], u);
    const ty = lerp(tan[i][1], tan[i + 1][1], u);
    const r = v < 0 ? lerp(ra[i], ra[i + 1], u) * -v : lerp(rb[i], rb[i + 1], u) * v;
    const sgn = v < 0 ? 1 : -1;
    return [x + ty * r * sgn, y - tx * r * sgn, Math.atan2(ty, tx)];
  };
  return { mid, top, bot, poly, back, belly, pointAt };
}

/** Archimedean spiral from r0 to r1 over `turns` revolutions. */
export function spiral(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  turns: number,
  o: { n?: number; a0?: number; aspect?: number } = {}
): Pt[] {
  const n = o.n ?? Math.max(24, Math.round(turns * 28));
  const a0 = o.a0 ?? 0;
  const aspect = o.aspect ?? 1;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + t * turns * TAU;
    const r = lerp(r0, r1, t);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * aspect]);
  }
  return pts;
}

/** Ear-clipping triangulation of a simple polygon (portals can be concave). */
export function triangulate(poly: Pt[]): number[] {
  const pts = poly.slice();
  // drop a repeated closing point
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  const idx = pts.map((_, i) => i);
  if (area < 0) idx.reverse();
  const out: number[] = [];
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const inside = (p: Pt, a: Pt, b: Pt, c: Pt) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length];
      const ib = idx[i];
      const ic = idx[(i + 1) % idx.length];
      const a = pts[ia];
      const b = pts[ib];
      const c = pts[ic];
      if (cross(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        if (inside(pts[j], a, b, c)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push(a[0], a[1], b[0], b[1], c[0], c[1]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) {
    for (const j of idx) out.push(pts[j][0], pts[j][1]);
  }
  return out;
}
