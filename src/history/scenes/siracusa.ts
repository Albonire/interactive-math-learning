import { courtyard } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, arc, ellipse, rect, smooth, spline } from '../engine/geom';
import { birdRig } from '../kit/life';
import { liveWaterRipples } from '../kit/paint';
import { C, mix, shade } from '../engine/palette';
import { Cell, Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { birds, cloud, grassTufts, pebbles, sky, tree, water } from '../kit/nature';
import { column, groundShadow } from '../kit/build';
import { ship } from '../kit/props';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'siracusa';
const P = portalOf(ID);

/** The circle scratched in the sand, seen a little from above: the way through. */
const RX = 196;
const RY = 156;
const CIRCLE: Pt[] = ellipse(P.x, P.y, RX, RY, 72);

/** A regular polygon of n sides on the ground: inside the circle (r = 1) or about it. */
function polygon(n: number, r: number, turn = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * TAU - Math.PI / 2;
    return [P.x + Math.cos(a) * RX * r, P.y + Math.sin(a) * RY * r] as Pt;
  });
}

/** The temple of Athena on Ortygia: a Doric front on its steps, far off across the harbour. */
function temple(p: Painter, x: number, y: number, w: number): void {
  const h = w * 0.42;
  const steps = rect(x - w / 2 - 8, y - 10, w + 16, 10);
  p.fill(steps, C.cream, { w: 4, p: 1, passes: 1 });
  const n = 6;
  for (let i = 0; i < n; i++) {
    const cx = x - w / 2 + 6 + (i * (w - 12)) / (n - 1);
    const shaft = rect(cx - w * 0.032, y - 10 - h * 0.78, w * 0.064, h * 0.78);
    p.fill(shaft, C.ivory, { w: 3, p: 1, passes: 1, angle: 88 });
    p.glaze(rect(cx + w * 0.006, y - 10 - h * 0.78, w * 0.026, h * 0.78), C.indigo, 0.18);
  }
  const entab = rect(x - w / 2 - 4, y - 10 - h * 0.92, w + 8, h * 0.14);
  p.fill(entab, C.cream, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 10; k++) p.pen([[x - w / 2 + k * (w / 10) + 4, y - 10 - h * 0.86], [x - w / 2 + k * (w / 10) + 4, y - 10 - h * 0.8]], { ink: 'sepia', w: 1, p: 0.6, dots: false, wobble: 0 });
  const ped: Pt[] = [[x - w / 2 - 8, y - 10 - h * 0.92], [x, y - 10 - h * 1.18], [x + w / 2 + 8, y - 10 - h * 0.92]];
  p.fill(ped, C.ivory, { w: 3, p: 1, passes: 1 });
  p.outline(ped, { ink: 'sepia', w: 1.3, p: 0.75 });
  p.outline(entab, { ink: 'sepia', w: 1.2, p: 0.7 });
}

/**
 * The screw that lifts water: a wooden drum wound inside with a helix, banded with
 * iron, lying on a slope from the canal up to a trough. Returns the top end.
 */
function screw(p: Painter, a: Pt, b: Pt, r: number): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const ux = dx / L;
  const uy = dy / L;
  const nx = -uy;
  const ny = ux;
  const at = (t: number, v: number): Pt => [a[0] + dx * t + nx * v * r, a[1] + dy * t + ny * v * r];
  const body: Pt[] = [at(0, -1), at(1, -1), at(1, 1), at(0, 1)];
  p.fill(body, C.umber, { w: 8, p: 1, angle: (Math.atan2(dy, dx) * 180) / Math.PI });
  p.clip(body, () => {
    // the staves, the light along the top, and the helix showing through the gaps
    for (const v of [-0.6, -0.2, 0.2, 0.6]) p.pen([at(0, v), at(1, v)], { ink: shade(C.umber, -0.4), w: 1.2, p: 0.5, dots: false });
    p.fill([at(0, -1), at(1, -1), at(1, -0.55), at(0, -0.55)], shade(C.umber, 0.3), { w: 5, p: 0.6, passes: 1, under: 0.2 });
    p.fill([at(0, 0.55), at(1, 0.55), at(1, 1), at(0, 1)], shade(C.umber, -0.3), { w: 5, p: 0.6, passes: 1, under: 0.2 });
    const turns = 9;
    for (let k = 0; k < turns; k++) {
      const t0 = k / turns;
      const t1 = (k + 0.5) / turns;
      p.pen([at(t0, -1), at(t1, 1)], { ink: C.cocoa, w: 2.4, p: 0.8, dots: false });
    }
  });
  for (const t of [0.08, 0.36, 0.64, 0.92]) p.wax([at(t, -1.06), at(t, 1.06)], C.slate, { w: r * 0.16, p: 1, hand: 0 });
  p.outline(body, { w: 2, p: 0.85 });
  // the end caps
  for (const [t, c] of [[0, C.cocoa], [1, shade(C.umber, -0.1)]] as Array<[number, string]>) {
    const e = ellipse(...at(t, 0), r * 0.36, r, 20, Math.atan2(dy, dx));
    p.fill(e, c, { w: 3, p: 1, passes: 1 });
    p.outline(e, { w: 1.6, p: 0.8 });
  }
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky, harbour, Ortygia
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.4, color: C.sky },
    { t: 0.66, color: C.butter },
    { t: 0.8, color: C.peach },
  ], 60);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -520], move: [40, 0, 56, 0.3] } });
  cloud(p, -470, -360, 260, 70, { under: C.peach });
  cloud(p, 330, -400, 220, 60, { under: C.blush });
  p.layer('birds', { rho: 0.62, anim: { pivot: [-300, -330], wander: [90, 26, 20, 0.2] } });
  birds(p, -300, -330, 6, 200, 'sira-birds');

  p.layer('harbour', { rho: 0.8 });
  water(p, rect(-820, -140, 1640, 200), [{ t: 0, color: C.cerulean }, { t: 0.5, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: -130, y1: 40 }, ripples: 40, glints: C.ivory, seed: 'sira-sea' });
  // Ortygia, the island of the old town, its wall and the temple of Athena above it
  const isl: Pt[] = spline([[280, -120], [360, -168], [560, -176], [760, -150], [830, -120]], 6);
  p.fill([...isl, [830, -110], [280, -110]], C.sand, { w: 10, p: 1 });
  p.fill(rect(300, -150, 520, 34), C.wheat, { w: 6, p: 1, passes: 1 });
  for (let x = 304; x < 820; x += 18) p.fill(rect(x, -158, 10, 9), C.wheat, { w: 3, p: 1, passes: 1 });
  p.pen([[300, -150], [820, -150]], { ink: 'sepia', w: 1.2, p: 0.6, dots: false });
  for (let k = 0; k < 7; k++) {
    const hx = 330 + k * 66 + R() * 20;
    if (hx > 480 && hx < 650) continue;
    const hh = rect(hx, -190 - R() * 20, 44, 44);
    p.fill(hh, R.pick([C.cream, C.peach, C.ivory]), { w: 4, p: 1, passes: 1 });
    p.outline(hh, { ink: 'sepia', w: 1.1, p: 0.6 });
  }
  temple(p, 566, -176, 150);
  p.layer('ship1', { rho: 0.8, anim: { pivot: [-480, 0], move: [36, 2, 24, 0.1], rot: [0.03, 4.2, 0] } });
  ship(p, -480, 0, 120, { sail: C.ivory, hull: C.umber, f: 1 });
  p.layer('ship2', { rho: 0.8, anim: { pivot: [120, -50], move: [-30, 2, 28, 0.5], rot: [0.03, 4.6, 0.4] } });
  ship(p, 120, -50, 70, { sail: C.peach, hull: C.bark, f: -1 });

  // ---------------------------------------------------------------- the courtyard by the water
  p.layer('main');
  const ground: Pt[] = [[-820, 40], [820, 40], [820, 820], [-820, 820]];
  p.bands(ground, [{ t: 0, color: C.wheat }, { t: 0.4, color: C.sand }, { t: 1, color: C.ochre }], { axis: 90, w: 20, angle: 4, len: 160, p: 0.95 });
  pebbles(p, { x0: -800, x1: 800, y0: 120, y1: 800 }, 50, [C.stone, C.clay, C.wheat], 'sira-peb');
  // wind ripples in the sand: short curved marks, each with its lit lip
  for (let k = 0; k < 46; k++) {
    const x = -800 + R() * 1600;
    const y = 80 + Math.pow(R(), 0.8) * 700;
    const l = 14 + (y - 40) * 0.05 + R() * 16;
    const pts: Pt[] = [[x - l, y], [x, y - l * 0.18], [x + l, y]];
    p.pen(pts, { ink: shade(C.sand, -0.32), w: 1.8, p: 0.6, dots: false, smooth: 1 });
    p.pen(pts.map(([a, b]) => [a + 1, b + 2.6] as Pt), { ink: shade(C.sand, 0.36), w: 1.6, p: 0.6, dots: false, smooth: 1 });
  }
  // the sand he has walked over all morning is packed darker round the circle, and
  // paler and looser where nobody treads, by the wall
  p.glaze(ellipse(60, 250, 470, 150, 36), shade(C.sand, -0.12), 0.3);
  p.glaze(ellipse(240, 330, 260, 80, 28), shade(C.sand, -0.1), 0.24);
  p.glaze(rect(-820, 46, 1640, 40), shade(C.wheat, 0.12), 0.3);
  // drifts of finer sand blown against the foot of the wall
  for (let x = -800; x < 820; x += 120 + R() * 80) {
    const w = 60 + R() * 80;
    p.glaze([[x, 48], [x + w, 48], [x + w * 0.7, 60 + R() * 8], [x + w * 0.2, 58 + R() * 8]], shade(C.wheat, 0.16), 0.4);
  }
  // shells and a broken sherd left in the sand
  for (const [x, y, a, c] of [[-380, 310, 0.4, C.ivory], [-150, 200, -0.3, C.peach], [300, 140, 1.1, C.ivory], [-60, 440, 0.2, C.peach], [560, 300, -0.8, C.ivory]] as const) shell(p, x, y, a, c);
  const sherd: Pt[] = ([[-470, 420], [-440, 408], [-418, 418], [-430, 436], [-462, 438]] as Pt[]).map(([x, y]) => [x + 434, y - 127] as Pt);
  p.glaze(sherd.map(([x, y]) => [x + 5, y + 5] as Pt), C.umber, 0.3);
  p.fill(sherd, C.terracotta, { w: 3, p: 1, passes: 1, lit: 0 });
  p.pen([[-32, 297], [8, 295]], { ink: C.charcoal, w: 2.2, p: 0.8, dots: false });
  p.outline(sherd, { w: 1.2, p: 0.8 });
  // the dividers he set down, open, beside a wax tablet with its stylus
  const tb: Pt[] = [[150, 412], [232, 404], [238, 446], [156, 454]];
  p.glaze(tb.map(([x, y]) => [x + 6, y + 6] as Pt), C.umber, 0.34);
  p.fill(tb, C.bark, { w: 4, p: 1, passes: 1, lit: 0 });
  const wax: Pt[] = [[158, 418], [226, 411], [231, 440], [163, 447]];
  p.fill(wax, mix(C.olive, C.charcoal, 0.35), { w: 3, p: 1, passes: 1, lit: 0 });
  for (let k = 0; k < 3; k++) p.pen([[166, 424 + k * 7], [214 - k * 8, 418 + k * 7]], { ink: mix(C.olive, C.ivory, 0.45), w: 1, p: 0.6, dots: false });
  p.outline(tb, { w: 1.3, p: 0.85 });
  p.wax([[244, 448], [292, 420]], C.ivory, { w: 3, p: 1, hand: 0 });
  p.pen([[244, 448], [292, 420]], { w: 0.9, p: 0.7, dots: false });
  // his quadrature of the parabola, scratched in the sand: the segment, the great
  // triangle inside it, the two smaller ones on its sides, and what it comes to
  const qx = -300;
  const qy = 446;
  const par = (u: number): Pt => [qx + u * 110, qy - 96 * (1 - u * u)];
  const arcPts: Pt[] = [];
  for (let i = 0; i <= 24; i++) arcPts.push(par(-1 + (i / 24) * 2));
  groove(p, arcPts);
  groove(p, [par(-1), par(1)]);
  groove(p, [par(-1), par(0), par(1)]);
  groove(p, [par(-1), par(-0.5), par(0)]);
  groove(p, [par(0), par(0.5), par(1)]);
  p.text('4/3', qx + 4, qy - 116, { size: 24, ink: shade(C.ochre, -0.45), rot: -0.04 });
  // his dividers, set down open beside it
  const hinge: Pt = [qx - 170, qy - 120];
  for (const d of [[qx - 214, qy - 40], [qx - 150, qy - 30]] as Pt[]) {
    p.pen([[hinge[0] + 5, hinge[1] + 6], [d[0] + 5, d[1] + 6]], { ink: shade(C.sand, -0.36), w: 3.4, p: 0.5, dots: false, wobble: 0 });
    p.pen([hinge, d], { ink: C.brass, w: 4.4, p: 1, dots: false, wobble: 0 });
    p.pen([hinge, d], { ink: mix(C.brass, C.ivory, 0.5), w: 1, p: 0.8, dots: false, wobble: 0 });
  }
  p.spot(hinge[0], hinge[1], 6, shade(C.brass, -0.1));
  p.dot(hinge[0] - 2, hinge[1] - 2, 2, C.ivory, 0.9);

  // more figures he has scratched in the sand with his stick: the sphere in its
  // cylinder (the result he wanted on his tomb) and a spiral of his own
  const sx = -96;
  const sy = 372;
  const sr = 44;
  groove(p, [[sx - sr, sy - sr], [sx - sr, sy + sr]]);
  groove(p, [[sx + sr, sy - sr], [sx + sr, sy + sr]]);
  groove(p, ellipse(sx, sy - sr, sr, sr * 0.24, 24), true);
  groove(p, arc(sx, sy + sr, sr, sr * 0.24, 0, Math.PI, 14));
  groove(p, ellipse(sx, sy, sr * 0.98, sr * 0.98, 28), true);
  groove(p, arc(sx, sy, sr * 0.98, sr * 0.26, 0, Math.PI, 14));
  const spiral: Pt[] = [];
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU * 2.6;
    const r = 3 + (i / 60) * 46;
    spiral.push([196 + Math.cos(a) * r, 372 + Math.sin(a) * r * 0.42]);
  }
  groove(p, spiral);
  // the dragged end of his stick, and the marks of his sandals where he paced
  for (let k = 0; k < 6; k++) {
    const fx = 40 + k * 46;
    const fy = 300 + (k % 2) * 22 + k * 6;
    p.glaze(ellipse(fx, fy, 12, 6, 10, 0.2), shade(C.sand, -0.3), 0.5);
    p.pen(arc(fx, fy, 11, 5, Math.PI * 1.1, Math.PI * 1.9, 6), { ink: shade(C.sand, -0.36), w: 1.2, p: 0.5, dots: false });
  }
  // a low wall along the quay, a column of an old portico at the end of it
  // a low wall of cut limestone blocks, two courses, each block its own tone, the
  // coping lit along its top and the foot of the wall in its own shadow
  const wall = rect(-820, 4, 1640, 40);
  const blocks: Cell[] = [];
  const RW = rng(ID, 'ashlar');
  for (const [y0, h, phase] of [[4, 20, 0], [24, 20, 35]] as const) {
    for (let x = -820 - phase; x < 820; ) {
      const w = 56 + RW() * 40;
      blocks.push({ x: Math.max(-820, x), y: y0, w: Math.min(820, x + w) - Math.max(-820, x), h, color: shade(mix(C.cream, C.wheat, 0.35), (RW() - 0.5) * 0.1) });
      x += w;
    }
  }
  p.cells(blocks, { x0: -820, y0: 4, x1: 820, y1: 44 });
  for (const b of blocks) {
    p.fill(rect(b.x + 1, b.y + 1, b.w - 2, b.h - 2), b.color, { w: 4, p: 0.5, passes: 1, angle: 8, lit: 0, seed: `blk${b.x}:${b.y}` });
    p.pen([[b.x + 3, b.y + 2], [b.x + b.w - 3, b.y + 2]], { ink: mix(b.color, '#fff6e0', 0.5), w: 1.2, p: 0.55, dots: false, wobble: 0.2 });
    p.pen([[b.x + b.w, b.y + 1], [b.x + b.w, b.y + b.h - 1]], { ink: shade(b.color, -0.36), w: 1.1, p: 0.6, dots: false, wobble: 0.3 });
    if (RW() < 0.3) p.spot(b.x + 10 + RW() * (b.w - 20), b.y + 6 + RW() * 8, 1.5, shade(b.color, -0.3), 0.6);
  }
  p.pen([[-820, 24], [820, 24]], { ink: shade(C.cream, -0.4), w: 1.1, p: 0.55, dots: false, wobble: 0.2 });
  p.wax([[-820, 3], [820, 3]], mix(C.cream, C.ivory, 0.5), { w: 5, p: 1, hand: 0 });
  p.glaze(rect(-820, 44, 1640, 14), C.umber, 0.22);
  p.outline(wall, { ink: 'sepia', w: 1.6, p: 0.7 });
  column(p, 690, 46, 380, 64, C.ivory, 'doric');
  tally(p, 615, 30, 24, { ink: 'dark' });
  // an olive tree, old and twisted
  p.with({ wind: 0.35 }, () => tree(p, 470, 60, 300, { kind: 'round', colors: [C.olive, C.moss, shade(C.olive, 0.2)], trunk: C.bark, seed: 'olive' }));
  // the canal and the trough the screw fills
  const canal: Pt[] = [[-820, 366], [-660, 356], [-640, 420], [-820, 436]];
  // the sand is wet and dark along the canal
  p.glaze([[-820, 340], [-640, 330], [-600, 446], [-820, 466]], shade(C.sand, -0.24), 0.36);
  water(p, canal, [{ t: 0, color: mix(C.teal, C.night, 0.2) }, { t: 0.45, color: C.teal }, { t: 1, color: C.aqua }], { region: { x0: -800, x1: -670, y0: 374, y1: 420 }, ripples: 6, seed: 'canal' });
  p.clip(canal, () => {
    // the far bank throws its shade on the water, the sky lies in the near half
    p.glaze([[-820, 366], [-660, 356], [-656, 372], [-820, 382]], C.night, 0.3);
    for (let k = 0; k < 5; k++) p.pen([[-800 + k * 30, 396 + k * 5], [-770 + k * 30, 394 + k * 5]], { ink: mix(C.sky, C.ivory, 0.5), w: 1.6, p: 0.7, dots: false });
  });
  // dressed stones along both banks, their tops lit
  for (const [a, b] of [[[-820, 362], [-658, 352]], [[-820, 440], [-638, 424]]] as Array<[Pt, Pt]>) {
    p.wax([a, b], C.stone, { w: 12, p: 1, hand: 0 });
    p.wax([[a[0], a[1] - 4], [b[0], b[1] - 4]], mix(C.stone, C.ivory, 0.45), { w: 3, p: 0.8, hand: 0 });
    for (let t = 0.18; t < 1; t += 0.27) {
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      p.pen([[x, y - 6], [x + 1, y + 6]], { ink: shade(C.stone, -0.4), w: 1, p: 0.6, dots: false });
    }
    p.pen([[a[0], a[1] + 6], [b[0], b[1] + 6]], { ink: shade(C.stone, -0.5), w: 1.1, p: 0.6, dots: false, wobble: 0.2 });
  }
  // the trough the screw fills, and the runnel that takes the water on to the garden
  // a stone trough: the rim catches the light, the inner wall on the near side is in
  // shade, the water in it is dark and still, and a wet stain spreads where it spills
  const trough = rect(-510, 128, 160, 42);
  groundShadow(p, -430, 172, 90, 8);
  p.glaze(ellipse(-360, 184, 70, 14, 16), shade(C.sand, -0.3), 0.4);
  p.bands(trough, [{ t: 0, color: mix(C.stone, C.ivory, 0.3) }, { t: 0.4, color: C.stone }, { t: 1, color: shade(C.stone, -0.16) }], { axis: 90, w: 5, angle: 2, p: 1, under: 0.9 });
  const pool = rect(-500, 134, 140, 16);
  p.bands(pool, [{ t: 0, color: mix(C.teal, C.night, 0.3) }, { t: 1, color: C.aqua }], { axis: 90, w: 3, angle: 1, p: 1, under: 0.9 });
  p.pen([[-490, 145], [-450, 144]], { ink: mix(C.sky, C.ivory, 0.6), w: 1.4, p: 0.7, dots: false });
  p.pen([[-430, 146], [-404, 145]], { ink: mix(C.sky, C.ivory, 0.6), w: 1.2, p: 0.6, dots: false });
  p.pen([[-500, 134], [-360, 134]], { ink: shade(C.stone, -0.5), w: 1.2, p: 0.7, dots: false, wobble: 0.2 });
  p.pen([[-508, 130], [-352, 130]], { ink: mix(C.stone, C.ivory, 0.6), w: 1.4, p: 0.6, dots: false, wobble: 0.2 });
  p.pen([[-470, 156], [-468, 168]], { ink: shade(C.stone, -0.4), w: 1, p: 0.5, dots: false });
  p.pen([[-400, 156], [-401, 168]], { ink: shade(C.stone, -0.4), w: 1, p: 0.5, dots: false });
  // the runnel cut in the sand that carries the water on to the garden
  const run = spline([[-352, 152], [-280, 158], [-200, 172], [-120, 200]], 6);
  p.wax(run, shade(C.sand, -0.3), { w: 14, p: 0.9, hand: 0.2 });
  p.wax(run, mix(C.aqua, C.teal, 0.3), { w: 8, p: 0.85, hand: 0.25 });
  p.pen(run.map(([x, y]) => [x, y - 3] as Pt), { ink: mix(C.sky, C.ivory, 0.6), w: 1, p: 0.55, dots: false });
  p.pen(run.map(([x, y]) => [x, y + 7] as Pt), { ink: shade(C.sand, 0.36), w: 1.4, p: 0.6, dots: false });
  p.outline(trough, { w: 1.6, p: 0.8 });
  // a boy behind the screw, at its crank
  p.glaze(ellipse(-610, 195, 58, 10, 18), C.indigo, 0.14);
  p.glaze(ellipse(-610, 194, 38, 6, 16), C.umber, 0.16);
  const crank = { pivot: [-540, 120] as Pt, spin: 0.9, grip: [34, 0] as Pt };
  draw_actor(p, 'sira-boy', -610, 196, 265, 1, crank);
  p.layer('screw');
  // the screw itself, on two trestles
  for (const [tx, ty] of [[-708, 332], [-600, 215]] as const) {
    p.wax([[tx - 30, ty + 80], [tx, ty], [tx + 30, ty + 80]], C.bark, { w: 7, p: 1, hand: 0.2 });
  }
  screw(p, [-780, 380], [-540, 120], 40);

  // the circumscribed hexagon, scratched round the outside of the circle
  const outer = polygon(6, 1 / Math.cos(Math.PI / 6));
  p.pen([...outer, outer[0]], { ink: '#85412d', w: 4.8, p: 1, dots: false });
  // the bounds, written in the sand below
  p.text('3 + 10/71  <  π  <  3 + 1/7', P.x, P.y + RY + 70, { size: 34, ink: 'sepia', align: 'center' });
  p.text('96', P.x + RX + 76, P.y - 70, { size: 30, ink: 'sepia', align: 'center' });
  p.pen([[P.x + RX + 56, P.y - 60], [P.x + RX + 8, P.y - 30]], { ink: 'sepia', w: 1.6, p: 0.7, dots: false });

  // 12fps harbour ripples + bronze mirror glint + 60fps gull
  p.live('harbour-live', { rho: 0.72 }, (lp, t) => {
    liveWaterRipples(lp, t, { x0: -780, y0: -110, x1: 780, y1: 40 }, { count: 14, color: C.ivory, glint: C.butter, seed: 29 });
    const glint = 0.5 + 0.5 * Math.sin(t * 4.2);
    const gx = 460;
    const gy = -140;
    lp.pencil([[gx - 18 * glint, gy], [gx + 18 * glint, gy]], C.lemon, { w: 2.2, p: 0.7 * glint, hand: 0.15, boil: 0.3 });
    lp.pencil([[gx, gy - 18 * glint], [gx, gy + 18 * glint]], C.lemon, { w: 2.2, p: 0.7 * glint, hand: 0.15, boil: 0.3 });
  });
  birdRig(p, 'syr-gull', -280, -320, 24, { color: C.ivory, wing: C.ash, rho: 0.7, f: 1, speed: 3.9 });

  // ---------------------------------------------------------------- the way in: the circle
  p.portal();
  p.layer('veil', { veil: true });
  const disc = offset(CIRCLE, 8);
  p.fill(disc, C.sand, { w: 12, p: 1, angle: -10, cross: true });
  p.clip(disc, () => {
    for (let i = 0; i < 40; i++) p.spot(P.x + (R() - 0.5) * RX * 2, P.y + (R() - 0.5) * RY * 2, 3, R() < 0.5 ? C.wheat : C.ochre);
    // inside: the hexagon, and the twelve sides it doubles to
    const hex = polygon(6, 1);
    p.pen([...hex, hex[0]], { ink: '#85412d', w: 4.8, p: 1, dots: false });
    const dodeca = polygon(12, 1, Math.PI / 12);
    p.pen([...dodeca, dodeca[0]], { ink: '#255c71', w: 3.1, p: 0.98, dots: false });
    for (const q of hex) p.pen([[P.x, P.y], q], { ink: 'sepia', w: 2.7, p: 0.87, dots: false });
    p.dot(P.x, P.y, 5, 'sepia');
  });
  p.layer('rim');
  p.wax([...CIRCLE, CIRCLE[0]], C.umber, { w: 12, p: 0.75, hand: 0.3 });
  p.pen([...offset(CIRCLE, 6), offset(CIRCLE, 6)[0]], { ink: 'sepia', w: 2, p: 0.8, dots: false });

  // ---------------------------------------------------------------- Archimedes, and a boy at the screw's crank
  courtyard(p, ID);
  p.layer('near', { rho: 1.2 });
  // the crank wheel at the top of the screw, turning
  p.layer('crank', { anim: crank });
  const wheel = ellipse(-540, 120, 44, 44, 24);
  p.pen([...wheel, wheel[0]], { ink: C.bark, w: 6, p: 1, dots: false });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    p.pen([[-540, 120], [-540 + Math.cos(a) * 44, 120 + Math.sin(a) * 44]], { ink: C.bark, w: 4, p: 1, dots: false, wobble: 0 });
  }
  p.spot(-506, 120, 8, C.umber);
  // water spilling into the trough
  p.layer('spill', { anim: { pivot: [-500, 130], move: [0, 5, 0.45, 0] } });
  for (let k = 0; k < 4; k++) p.wax([[-512 + k * 6, 112], [-506 + k * 7, 138 + k * 2]], C.aqua, { w: 4, p: 0.8, hand: 0.4 });
  p.layer('near');
  // amphorae waiting to be filled
  for (const [ax, s, ay] of [[-300, 1, 260], [-246, 0.85, 272]] as const) {
    groundShadow(p, ax, ay + 2, 34 * s, 8);
    const amph = spline([[ax - 16 * s, ay], [ax - 34 * s, ay - 50 * s], [ax - 26 * s, ay - 96 * s], [ax - 10 * s, ay - 112 * s], [ax + 10 * s, ay - 112 * s], [ax + 26 * s, ay - 96 * s], [ax + 34 * s, ay - 50 * s], [ax + 16 * s, ay]], 5);
    p.fill(amph, C.terracotta, { w: 5, p: 1, angle: 80 });
    p.clip(amph, () => {
      p.glaze(rect(ax + 4 * s, ay - 120 * s, 40 * s, 130 * s), C.night, 0.18);
      p.wax([[ax - 40 * s, ay - 70 * s], [ax + 40 * s, ay - 70 * s]], C.charcoal, { w: 5 * s, p: 0.8, hand: 0.2 });
    });
    p.outline(amph, { w: 1.7, p: 0.8 });
    // the mouth, and the two handles from the shoulder up to the neck
    const lip = ellipse(ax, ay - 113 * s, 15 * s, 4.5 * s, 14);
    p.fill(lip, shade(C.terracotta, -0.25), { w: 2, p: 1, passes: 1 });
    p.outline(lip, { w: 1.3, p: 0.8 });
    for (const d of [-1, 1]) {
      p.wax([[ax + d * 24 * s, ay - 90 * s], [ax + d * 34 * s, ay - 104 * s], [ax + d * 12 * s, ay - 108 * s]], shade(C.terracotta, -0.15), { w: 5 * s, p: 1, hand: 0.1 });
      p.pen([[ax + d * 24 * s, ay - 90 * s], [ax + d * 36 * s, ay - 105 * s], [ax + d * 12 * s, ay - 110 * s]], { w: 1.2, p: 0.75, dots: false, smooth: 1 });
    }
  }
  snail(p, -330, 4, 16, { f: 1 });
  p.glaze(ellipse(420, 413, 94, 16, 22), C.indigo, 0.16);
  p.glaze(ellipse(420, 411, 62, 10, 18), C.umber, 0.18);
  draw_actor(p, 'archimedes', 420, 415, 455);

  // ---------------------------------------------------------------- foreground
  p.layer('fore', { rho: 1.42 });
  grassTufts(p, { x0: -800, x1: 800, y0: 600, y1: 800 }, 40, [C.olive, C.moss, C.wheat], 'sira-grass');
  // a basket of figs
  const basket = smooth([[-520, 700], [-560, 620], [-360, 620], [-400, 700]], true, 1);
  groundShadow(p, -460, 704, 100, 12);
  p.fill(basket, C.wheat, { w: 5, p: 1, angle: 30, cross: true });
  for (let k = 0; k < 7; k++) p.spot(-520 + k * 22, 616 - (k % 2) * 10, 16, k % 3 ? C.plum : C.violet);
  p.outline(basket, { w: 1.8, p: 0.8 });
  p.layer('plants', { rho: 1.5 });
  p.with({ wind: 0.5 }, () => {
    for (let k = 0; k < 5; k++) {
      const x = 560 + k * 46;
      p.wax(spline([[x, 820], [x - 20 + k * 8, 640], [x - 50 + k * 18, 520]], 6), shade(C.leaf, k % 2 ? -0.1 : 0.1), { w: 22, p: 1, hand: 0.4 });
    }
  });
}

/** A cockle shell lying in the sand: a fan with its ribs, lit on its upper side. */
function shell(p: Painter, x: number, y: number, a: number, color: string): void {
  const fan: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = Math.PI * (1.05 + (i / 10) * 0.9);
    fan.push([x + Math.cos(t + a) * 10, y + Math.sin(t + a) * 8]);
  }
  fan.push([x + Math.cos(a + Math.PI / 2) * 3, y + Math.sin(a + Math.PI / 2) * 3]);
  p.glaze(fan.map(([u, v]) => [u + 3, v + 3] as Pt), C.umber, 0.3);
  p.fill(fan, color, { w: 2, p: 1, passes: 1, lit: 0 });
  for (let i = 2; i <= 8; i += 2) p.pen([fan[10 + 1], fan[i]], { ink: shade(color, -0.3), w: 0.8, p: 0.6, dots: false });
  p.outline(fan, { w: 1, p: 0.7 });
}

/** A line scratched into the sand: the dark furrow and the lit edge thrown up beside it. */
function groove(p: Painter, pts: Pt[], closed = false): void {
  const ring = closed ? [...pts, pts[0]] : pts;
  p.pen(ring, { ink: shade(C.ochre, -0.42), w: 3.4, p: 0.92, dots: false });
  p.pen(ring.map(([x, y]) => [x + 2, y + 3.4] as Pt), { ink: shade(C.sand, 0.4), w: 2.2, p: 0.75, dots: false });
}

export const siracusa: SceneDef = {
  id: ID,
  hole: CIRCLE,
  draw,
  paper: '#f3e6cc',
  atmos: { haze: '#e4e8e2', light: [-0.62, -0.78], grade: { tint: '#d99e60', amount: 0.07, sat: 1.04 } },
};
