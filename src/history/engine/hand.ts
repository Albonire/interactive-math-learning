import { Pt, resample } from './geom';
import { clamp, rng, TAU } from './rng';

export interface HandOpts {
  w?: number;
  hand?: number;
  closed?: boolean;
  seed?: number | string;
  step?: number;
  eps?: number;
}

export interface ArcPolyline {
  pts: Pt[];
  s: Float32Array;
  total: number;
}

function hash1(n: number, seed: number): number {
  const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Smooth 1D value noise in [-1, 1] for wrist drift and finger tremor. */
export function noise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i, seed);
  const b = hash1(i + 1, seed);
  return (a + (b - a) * u) * 2 - 1;
}

function distToSeg(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0, 1);
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

function rdp(pts: Pt[], eps: number): Pt[] {
  const n = pts.length;
  if (n <= 2 || eps <= 0) return pts;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    let maxD = 0;
    let idx = -1;
    const a = pts[lo];
    const b = pts[hi];
    for (let i = lo + 1; i < hi; i++) {
      const d = distToSeg(pts[i], a, b);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps && idx > lo) {
      keep[idx] = 1;
      stack.push([lo, idx], [idx, hi]);
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

/** Computes cumulative arc length for each point of a polyline. */
export function arcLengths(pts: Pt[]): ArcPolyline {
  const n = pts.length;
  const s = new Float32Array(n);
  let acc = 0;
  for (let i = 1; i < n; i++) {
    acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    s[i] = acc;
  }
  return { pts, s, total: acc };
}

/**
 * Turns a geometric polyline into a hand-drawn curve: even resampling,
 * two-octave wrist drift, occasional mid-stroke hesitations on long lines,
 * and natural loop overshoot or micro-gap when closed.
 */
export function traceHand(raw: Pt[], o: HandOpts = {}): ArcPolyline {
  if (raw.length < 2) return arcLengths(raw.slice());
  const w = o.w ?? 2.4;
  const hand = o.hand ?? 1;
  const closed = !!o.closed;
  const R = rng('hand', o.seed ?? 0, Math.round(raw[0][0]), Math.round(raw[0][1]));
  const seed = R() * 1000;
  const step = o.step ?? clamp(w * 0.65, 2.0, 6.5);

  let src = raw;
  if (closed && raw.length >= 3) {
    // rotate closed loops to a natural start point and apply slight overlap or gap
    const startIdx = Math.floor(R() * raw.length);
    const rot: Pt[] = [];
    for (let i = 0; i < raw.length; i++) rot.push(raw[(startIdx + i) % raw.length]);
    rot.push(rot[0]);
    const sampled = resample(rot, step, false);
    const arc = arcLengths(sampled);
    if (arc.total > 24 && hand > 0.05) {
      if (R() < 0.68) {
        // slight natural overshoot past start
        const over = Math.min(arc.total * 0.14, 3 + R() * 16);
        let acc = 0;
        for (let i = 1; i < sampled.length && acc < over; i++) {
          acc += Math.hypot(sampled[i][0] - sampled[i - 1][0], sampled[i][1] - sampled[i - 1][1]);
          sampled.push(sampled[i]);
        }
      } else {
        // slight micro-gap before closing
        const gap = Math.min(arc.total * 0.08, 1.5 + R() * 6);
        let cut = 0;
        while (sampled.length > 3 && cut < gap) {
          const last = sampled.pop()!;
          const prev = sampled[sampled.length - 1];
          cut += Math.hypot(last[0] - prev[0], last[1] - prev[1]);
        }
      }
    }
    src = sampled;
  } else {
    src = resample(raw, step, false);
  }

  const base = arcLengths(src);
  if (hand <= 0.001 || base.total < 1e-3) {
    const simplified = rdp(src, o.eps ?? clamp(w * 0.08, 0.18, 0.55));
    return arcLengths(simplified);
  }

  // occasional hesitation bumps on long strokes where the hand shifts wrist support
  const bumps: Array<{ s0: number; sig: number; amp: number }> = [];
  if (base.total > 110) {
    const count = base.total > 260 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      bumps.push({
        s0: base.total * (0.25 + (k + R() * 0.5) * (0.5 / count)),
        sig: 12 + R() * 16,
        amp: (R() < 0.5 ? -1 : 1) * clamp(w * 0.22, 0.4, 2.2) * hand,
      });
    }
  }

  const ampLow = clamp(0.45 + w * 0.12, 0.45, 2.6) * hand;
  const ampHi = clamp(0.18 + w * 0.045, 0.18, 0.9) * hand;
  const ph = R() * TAU;
  const out: Pt[] = new Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const prev = src[Math.max(0, i - 1)];
    const next = src[Math.min(src.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const nx = -ty;
    const ny = tx;
    const si = base.s[i];
    // taper drift slightly at open endpoints so joined lines still meet closely
    const endFade = closed ? 1 : clamp(Math.min(si, base.total - si) / Math.max(6, w * 2), 0.25, 1);
    let d = (noise1(si / 46, seed) * ampLow + noise1(si / 15 + ph, seed + 19.3) * ampHi) * endFade;
    for (const b of bumps) {
      const z = (si - b.s0) / b.sig;
      d += b.amp * Math.exp(-z * z);
    }
    out[i] = [src[i][0] + nx * d, src[i][1] + ny * d];
  }

  const eps = o.eps ?? clamp(w * 0.075, 0.16, 0.5);
  return arcLengths(rdp(out, eps));
}
