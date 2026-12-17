/**
 * Shared physical-media painting recipes inspired by dino-zoom and slow-light:
 * multi-layer crayon coats, cast shadows in indigo/sepia scribble + ballpoint hatch,
 * broken-arc halos, and reusable 12fps live() animations (flames, ripples, turning pages).
 */
import { Pt, arc, ellipse, shrink, spiral } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, clamp, lerp, rng } from '../engine/rng';

/** Multi-layer crayon coat using 2-3 rotated scribble passes. */
export function coat(
  p: Painter,
  shape: Pt[],
  c1: string,
  c2?: string,
  o: { w?: number; p?: number; angle?: number; turn?: number; register?: number; seed?: string } = {}
): void {
  const cols = c2 ? [c1, c2] : [c1, shade(c1, -0.08)];
  p.lay(shape, cols, {
    w: o.w ?? 11,
    p: o.p ?? 0.88,
    angle: o.angle ?? 22,
    turn: o.turn ?? 26,
    register: o.register ?? 2.4,
    seed: o.seed,
  });
}

/** Inner shading or highlight using an inset polygon with light scribble + optional hatch. */
export function tint(
  p: Painter,
  shape: Pt[],
  color: string,
  o: { inset?: number; w?: number; p?: number; hatch?: boolean; ink?: string; angle?: number; seed?: string } = {}
): void {
  const inner = o.inset ? shrink(shape, o.inset) : shape;
  p.scribble(inner, {
    color,
    w: o.w ?? 9,
    p: o.p ?? 0.55,
    angle: o.angle ?? 32,
    gap: 0.76,
    register: 1.8,
    seed: o.seed,
  });
  if (o.hatch) {
    p.hatch(inner, {
      angle: (o.angle ?? 32) + 45,
      gap: 8,
      ink: o.ink ?? 'blue',
      w: 1.2,
      p: 0.42,
      seed: o.seed,
    });
  }
}

/** Grounded cast shadow made of layered indigo/sepia scribble + ballpoint cross-hatch. */
export function castShadow(
  p: Painter,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  o: { color?: string; ink?: string; p?: number; angle?: number } = {}
): void {
  const outer = ellipse(cx, cy, rx, ry, 20);
  const core = ellipse(cx, cy, rx * 0.62, ry * 0.58, 16);
  const pVal = o.p ?? 0.44;
  p.scribble(outer, {
    color: o.color ?? C.indigo,
    w: clamp(ry * 0.85, 4, 14),
    p: pVal * 0.82,
    alpha: clamp(pVal * 0.9, 0.2, 0.55),
    angle: o.angle ?? 12,
    gap: 0.72,
    maxRows: 10,
  });
  p.hatch(core, {
    angle: (o.angle ?? 12) + 28,
    gap: clamp(ry * 0.38, 4.5, 9),
    ink: o.ink ?? 'blue',
    w: 1.15,
    p: clamp(pVal * 0.95, 0.25, 0.6),
  });
}

/** Concentric halo of broken wax/pencil arcs, radial pencil rays, and optional gel sparks. */
export function halo(
  p: Painter,
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  colors: string[],
  o: { rays?: number; sparks?: number; w?: number; p?: number; seed?: string; soft?: boolean } = {}
): void {
  const R = rng('halo', cx, cy, o.seed ?? '');
  if (o.soft !== false) {
    // a lamp's or a candle's light: soft burnished coats, warmest and densest at the
    // flame, the outer colour spread thin, and a spark or two caught in it
    const pr = o.p ?? 0.7;
    const n = colors.length;
    for (let i = n - 1; i >= 0; i--) {
      const t = n > 1 ? i / (n - 1) : 0;
      p.light(cx, cy, lerp(r0 * 1.3, r1, t), colors[i], pr * lerp(0.62, 0.22, t));
    }
    const sparks = Math.min(2, o.sparks ?? 2);
    for (let i = 0; i < sparks; i++) {
      const a = R() * TAU;
      const r = lerp(r0, r1 * 0.6, R());
      p.dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.2 + R() * 1.2, 'white', 0.8);
    }
    return;
  }
  const w = o.w ?? clamp((r1 - r0) * 0.24, 3.5, 16);
  const rings = Math.max(2, Math.min(6, Math.round((r1 - r0) / Math.max(8, w * 0.85))));
  for (let i = 0; i < rings; i++) {
    const t = i / Math.max(1, rings - 1);
    const r = lerp(r0, r1, t);
    const col = colors[Math.min(colors.length - 1, Math.floor(t * colors.length))];
    const pieces = 3 + Math.floor(R() * 3);
    for (let k = 0; k < pieces; k++) {
      const a0 = (k / pieces) * TAU + R() * 0.5;
      const a1 = a0 + (TAU / pieces) * (0.48 + R() * 0.38);
      const pts = arc(cx, cy, r + (R() - 0.5) * w * 0.2, r + (R() - 0.5) * w * 0.2, a0, a1, 10);
      if (i % 2 === 0) {
        p.wax(pts, col, { w: w * (1 - t * 0.35), p: (o.p ?? 0.78) * (1 - t * 0.45), hand: 0.7 });
      } else {
        p.pencil(pts, col, { w: clamp(w * 0.5, 2, 7), p: (o.p ?? 0.72) * (1 - t * 0.4), hand: 0.6 });
      }
    }
  }
  const nRays = o.rays ?? 9;
  for (let i = 0; i < nRays; i++) {
    const a = (i / nRays) * TAU + (R() - 0.5) * 0.25;
    const ra = r0 + (r1 - r0) * (0.15 + R() * 0.2);
    const rb = r1 * (0.85 + R() * 0.35);
    const col = colors[i % colors.length];
    p.pencil(
      [
        [cx + Math.cos(a) * ra, cy + Math.sin(a) * ra],
        [cx + Math.cos(a) * rb, cy + Math.sin(a) * rb],
      ],
      col,
      { w: clamp(w * 0.28, 1.5, 4), p: 0.68, hand: 0.45 }
    );
  }
  const sparks = o.sparks ?? 4;
  for (let i = 0; i < sparks; i++) {
    const a = R() * TAU;
    const r = lerp(r0, r1 * 0.9, R());
    p.dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.4 + R() * 1.4, 'white', 0.9);
  }
}

/** Sun or moon core drawn as a dense wax spiral + broken halo. */
export function spiralOrb(
  p: Painter,
  cx: number,
  cy: number,
  r: number,
  coreColor: string,
  haloColors: string[],
  o: { haloR?: number; rays?: number; seed?: string } = {}
): void {
  if (haloColors.length) {
    halo(p, cx, cy, r * 0.9, o.haloR ?? r * 2.1, haloColors, { rays: o.rays ?? 10, seed: o.seed, soft: false });
  }
  const sp = spiral(cx, cy, r * 0.08, r * 0.96, 3.5, { n: 48 });
  p.wax(sp, coreColor, { w: clamp(r * 0.34, 4, 22), p: 0.96, hand: 0.5 });
  p.compass(cx, cy, r * 1.02, { ink: shade(coreColor, -0.35), w: 1.4, p: 0.55, tool: 'pencil' });
}

/** 12fps live flickering campfire / oil-lamp / candle flame with rising gel sparks. */
export function liveFlame(
  p: Painter,
  t: number,
  x: number,
  y: number,
  s: number,
  o: { tongues?: number; sparks?: number; seed?: number } = {}
): void {
  const seed = o.seed ?? Math.round(x + y * 3);
  const tongues = o.tongues ?? 3;
  for (let i = 0; i < tongues; i++) {
    const ph = seed * 0.7 + i * 2.1;
    const sway = Math.sin(t * (5.2 + i * 1.3) + ph) * s * 0.24;
    const h = s * (0.95 + 0.28 * Math.sin(t * (7.1 + i * 1.7) + ph));
    const dx = (i - (tongues - 1) * 0.5) * s * 0.32;
    const pts: Pt[] = [
      [x + dx, y],
      [x + dx + sway * 0.5, y - h * 0.55],
      [x + dx * 0.4 + sway, y - h],
    ];
    p.wax(pts, i === 1 ? C.lemon : i % 2 === 0 ? C.tangerine : C.marigold, {
      w: s * (i === 1 ? 0.34 : 0.48),
      p: 0.92,
      hand: 0.3,
      boil: 0.5,
    });
  }
  // bright white-yellow gel core
  p.gel([[x, y - s * 0.12], [x + Math.sin(t * 8 + seed) * s * 0.08, y - s * 0.52]], C.ivory, {
    w: s * 0.2,
    p: 0.95,
    hand: 0.2,
    boil: 0.4,
  });
  // rising sparks
  const sparks = o.sparks ?? 4;
  for (let i = 0; i < sparks; i++) {
    const cycle = (t * (0.55 + (i % 3) * 0.16) + i * 0.27 + seed * 0.13) % 1;
    const sx = x + Math.sin(cycle * 9 + i * 2.4) * s * (0.4 + cycle * 0.6);
    const sy = y - s * (0.8 + cycle * 2.4);
    const a = (1 - cycle) * 0.92;
    if (a > 0.12) p.dot(sx, sy, Math.max(1.1, s * 0.08 * (1 - cycle * 0.5)), C.lemon, a);
  }
}

/** 12fps live water glints and drifting ripples across a rectangular water band. */
export function liveWaterRipples(
  p: Painter,
  t: number,
  r: { x0: number; y0: number; x1: number; y1: number },
  o: { count?: number; color?: string; glint?: string; seed?: number } = {}
): void {
  const n = o.count ?? 14;
  const seed = o.seed ?? 17;
  const col = o.color ?? C.ivory;
  const glint = o.glint ?? C.butter;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    const drift = ((t * (14 + (i % 4) * 5) + i * 97 + seed * 13) % (r.x1 - r.x0)) + r.x0;
    const y = lerp(r.y0, r.y1, (f * 1.37 + Math.sin(i * 4.1 + seed) * 0.12 + 1) % 1);
    const len = 18 + (i % 5) * 11 + 6 * Math.sin(t * 2.3 + i);
    const wave = Math.sin(t * 3.1 + i * 1.7) * 2.2;
    const pts: Pt[] = [
      [drift - len * 0.5, y],
      [drift, y + wave],
      [drift + len * 0.5, y - wave * 0.4],
    ];
    if (i % 3 === 0) {
      p.gel(pts, glint, { w: 1.7, p: 0.75, alpha: 0.65, hand: 0.2, boil: 0.35 });
    } else {
      p.pencil(pts, col, { w: 2.2, p: 0.65, alpha: 0.6, hand: 0.25, boil: 0.35 });
    }
  }
}

/** 12fps live 3D turning parchment page on an open book (inspired by slow-light room-life.js). */
export function liveTurningPage(
  p: Painter,
  t: number,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { period?: number; ink?: string; paper?: string } = {}
): void {
  const period = o.period ?? 7.5;
  const phase = (t % period) / period;
  // rest most of the cycle, turn smoothly across 0.15..0.55
  if (phase < 0.12 || phase > 0.58) return;
  const u = (phase - 0.12) / 0.46;
  const ease = u * u * (3 - 2 * u);
  const ang = ease * Math.PI;
  const hw = w * 0.48;
  const hh = h * 0.46;
  const lift = Math.sin(ang) * h * 0.22;
  const tipX = x + Math.cos(ang) * hw;
  const midX = x + Math.cos(ang * 0.72) * hw * 0.56;
  const top: Pt[] = [
    [x, y - hh],
    [midX, y - hh - lift],
    [tipX, y - hh - lift * 0.55],
  ];
  const bot: Pt[] = [
    [x, y + hh],
    [midX, y + hh - lift * 0.75],
    [tipX, y + hh - lift * 0.4],
  ];
  const sheet: Pt[] = [top[0], top[1], top[2], bot[2], bot[1], bot[0]];
  p.scribble(sheet, { color: o.paper ?? C.ivory, w: Math.max(4, h * 0.14), p: 0.88, angle: 12, maxRows: 8, hand: 0.2, boil: 0.3 });
  p.liner([top[0], top[1], top[2], bot[2], bot[1], bot[0]], o.ink ?? 'sepia', { w: 1.3, p: 0.78, hand: 0.18, boil: 0.3 });
  // faint lines of writing curving across the turning page
  for (let r = 1; r <= 4; r++) {
    const f = r / 5;
    const a: Pt = [lerp(top[0][0], bot[0][0], f), lerp(top[0][1], bot[0][1], f)];
    const m: Pt = [lerp(top[1][0], bot[1][0], f), lerp(top[1][1], bot[1][1], f)];
    const b: Pt = [lerp(top[2][0], bot[2][0], f), lerp(top[2][1], bot[2][1], f)];
    p.pencil([a, m, b], o.ink ?? 'sepia', { w: 1.0, p: 0.5, hand: 0.15, boil: 0.3 });
  }
}
