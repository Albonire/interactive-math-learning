import { courtyard } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { birdRig } from '../kit/life';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { cloud, ridge, sky, tree } from '../kit/nature';
import { groundShadow } from '../kit/build';
import { butterfly, steam } from '../kit/life';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset, roundRect } from './shapes';

const ID = 'copan';
const P = portalOf(ID);

/** The great shell painted on the stucco: the Maya sign for zero, and the way through. */
const MR = 168;
const HOLE: Pt[] = circle(P.x, P.y, MR, 80);

/** The shell sign for zero, centred at (x, y), about w long. */
function shellZero(p: Painter, x: number, y: number, w: number, o: { fill?: string; ink?: string; lw?: number } = {}): void {
  const h = w * 0.55;
  const ink = o.ink ?? 'dark';
  const lw = o.lw ?? Math.max(1.2, w * 0.03);
  const body = smooth(
    [
      [x - w * 0.5, y + h * 0.05],
      [x - w * 0.3, y - h * 0.5],
      [x + w * 0.2, y - h * 0.52],
      [x + w * 0.5, y - h * 0.1],
      [x + w * 0.42, y + h * 0.32],
      [x, y + h * 0.5],
      [x - w * 0.36, y + h * 0.4],
    ],
    true,
    2
  );
  p.fill(body, o.fill ?? C.ivory, { w: Math.max(2, w * 0.05), p: 1, passes: 1, angle: 20 });
  // the ridges of the shell, and the curl of its lip
  for (let k = 0; k < 3; k++) {
    const t = (k + 1) / 4;
    p.pen(spline([[x - w * 0.42, y + h * (0.1 - t * 0.1)], [x - w * 0.05, y - h * (0.38 - t * 0.62)], [x + w * 0.42, y - h * (0.05 - t * 0.2)]], 6), { ink, w: lw * 0.8, p: 0.8, dots: false });
  }
  p.pen(smooth([[x - w * 0.36, y + h * 0.4], [x - w * 0.18, y + h * 0.18], [x + w * 0.02, y + h * 0.3], [x - w * 0.08, y + h * 0.48]], false, 2), { ink, w: lw, p: 0.85, dots: false });
  p.outline(body, { ink, w: lw * 1.2, p: 0.9 });
}

/** A Maya numeral up to 19: bars for fives, dots for ones, or the shell for zero. */
function mayaNumber(p: Painter, x: number, y: number, n: number, s: number, color: string, upright = false): void {
  if (n === 0) {
    shellZero(p, x, y, s * 0.9, { ink: color });
    return;
  }
  const bars = Math.floor(n / 5);
  const dots = n % 5;
  const g = s * 0.26;
  if (!upright) {
    // bars stacked from the bottom, dots in a row above them
    for (let b = 0; b < bars; b++) p.wax([[x - s * 0.45, y + s * 0.3 - b * g], [x + s * 0.45, y + s * 0.3 - b * g]], color, { w: s * 0.15, p: 1, hand: 0 });
    for (let d = 0; d < dots; d++) p.spot(x + (d - (dots - 1) / 2) * s * 0.24, y + s * 0.3 - bars * g - s * 0.06, s * 0.08, color, 1);
  } else {
    // on the stela the bars stand upright and the dots run down beside them
    for (let b = 0; b < bars; b++) p.wax([[x + s * 0.3 - b * g, y - s * 0.45], [x + s * 0.3 - b * g, y + s * 0.45]], color, { w: s * 0.15, p: 1, hand: 0 });
    for (let d = 0; d < dots; d++) p.spot(x + s * 0.3 - bars * g - s * 0.04, y + (d - (dots - 1) / 2) * s * 0.24, s * 0.08, color, 1);
  }
}

/** A scarlet macaw in flight. */
function macaw(p: Painter, x: number, y: number, s: number, f: number): void {
  const tail = [[x - f * s * 0.5, y + s * 0.1], [x - f * s * 1.9, y + s * 0.55], [x - f * s * 1.8, y + s * 0.42], [x - f * s * 0.4, y - s * 0.05]] as Pt[];
  p.fill(tail, C.red, { w: 3, p: 1, passes: 1 });
  p.pen([[x - f * s * 0.5, y + s * 0.08], [x - f * s * 1.8, y + s * 0.5]], { ink: C.cobalt, w: 2, p: 0.8, dots: false });
  const body = ellipse(x, y, s * 0.62, s * 0.24, 18, f * -0.15);
  p.fill(body, C.red, { w: 3, p: 1, passes: 1 });
  const wingUp: Pt[] = [[x - f * s * 0.1, y - s * 0.1], [x - f * s * 0.5, y - s * 0.95], [x + f * s * 0.1, y - s * 1.05], [x + f * s * 0.3, y - s * 0.1]];
  p.fill(wingUp, C.red, { w: 3, p: 1, passes: 1 });
  p.fill([[x - f * s * 0.3, y - s * 0.55], [x - f * s * 0.5, y - s * 0.95], [x + f * s * 0.1, y - s * 1.05], [x + f * s * 0.08, y - s * 0.6]], C.cobalt, { w: 3, p: 1, passes: 1 });
  p.fill([[x - f * s * 0.15, y - s * 0.3], [x - f * s * 0.3, y - s * 0.55], [x + f * s * 0.08, y - s * 0.6], [x + f * s * 0.2, y - s * 0.3]], C.lemon, { w: 3, p: 1, passes: 1 });
  p.outline(wingUp, { w: 1.2, p: 0.75 });
  const head = circle(x + f * s * 0.62, y - s * 0.12, s * 0.2, 12);
  p.fill(head, C.red, { w: 2, p: 1, passes: 1 });
  p.fill(circle(x + f * s * 0.64, y - s * 0.13, s * 0.09, 8), C.ivory, { w: 2, p: 1, passes: 1 });
  p.dot(x + f * s * 0.66, y - s * 0.14, s * 0.035, 'dark');
  p.fill([[x + f * s * 0.76, y - s * 0.2], [x + f * s * 0.98, y - s * 0.04], [x + f * s * 0.76, y + s * 0.02]], C.ivory, { w: 2, p: 1, passes: 1 });
  p.outline(body, { w: 1.2, p: 0.75 });
}

/** A broad tropical leaf on a stem, from (x, y) toward angle a. */
function bigLeaf(p: Painter, x: number, y: number, len: number, a: number, color: string): void {
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const at = (t: number, v: number): Pt => [x + ux * len * t - uy * v * len, y + uy * len * t + ux * v * len];
  const blade = smooth([at(0.3, 0), at(0.5, -0.2), at(0.8, -0.18), at(1, 0), at(0.8, 0.18), at(0.5, 0.2)], true, 2);
  p.wax([at(0, 0), at(0.32, 0)], shade(color, -0.2), { w: len * 0.03, p: 1, hand: 0.2 });
  p.fill(blade, color, { w: 6, p: 1, angle: (a * 180) / Math.PI + 60 });
  p.pen([at(0.3, 0), at(1, 0)], { ink: shade(color, 0.35), w: 1.6, p: 0.7, dots: false });
  for (let k = 1; k < 6; k++) {
    const t = 0.32 + k * 0.11;
    p.pen([at(t, 0), at(t + 0.08, -0.15)], { ink: shade(color, 0.25), w: 1.1, p: 0.55, dots: false });
    p.pen([at(t, 0), at(t + 0.08, 0.15)], { ink: shade(color, 0.25), w: 1.1, p: 0.55, dots: false });
  }
  p.outline(blade, { w: 1.4, p: 0.7 });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky, hills, a temple far off
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.5, color: C.sky },
    { t: 0.8, color: C.mint },
  ], -80);
  p.layer('clouds', { rho: 0.58, anim: { pivot: [0, -420], move: [36, 0, 50, 0.6] } });
  cloud(p, -380, -470, 260, 70, { under: C.mist });
  cloud(p, 420, -410, 200, 56, { under: C.mist });
  p.layer('hills', { rho: 0.68 });
  const hl = ridge(R, -820, 820, -300, 120, 8, 0.3);
  p.bands([...hl, [820, 40], [-820, 40]], [{ t: 0, color: mix(C.pine, C.sky, 0.45) }, { t: 1, color: mix(C.forest, C.sky, 0.25) }], { axis: 90, w: 14, p: 0.9, angle: 60, len: 120 });
  // a stepped temple rising out of the trees, painted red
  const tx = 560;
  for (let k = 0; k < 5; k++) {
    const w = 260 - k * 42;
    const step = rect(tx - w / 2, -330 - k * 34, w, 34);
    p.fill(step, mix(C.brick, C.sky, 0.3), { w: 5, p: 1, passes: 1 });
    p.outline(step, { ink: mix(C.cocoa, C.sky, 0.3), w: 1.2, p: 0.6 });
  }
  p.fill(rect(tx - 18, -330, 36, 170), mix(C.ivory, C.sky, 0.3), { w: 4, p: 1, passes: 1 });
  const shrine = rect(tx - 44, -540, 88, 40);
  p.fill(shrine, mix(C.brick, C.sky, 0.2), { w: 4, p: 1, passes: 1 });
  p.fill(rect(tx - 12, -526, 24, 26), mix(C.cocoa, C.sky, 0.2), { w: 3, p: 1, passes: 1 });
  p.fill(rect(tx - 30, -580, 60, 40), mix(C.brick, C.sky, 0.25), { w: 3, p: 1, passes: 1 });
  p.layer('jungle', { rho: 0.76 });
  p.with({ wind: 0.3 }, () => {
    for (let k = 0; k < 12; k++) {
      const x = -800 + k * 140 + R() * 50;
      if (Math.abs(x - tx) < 150) continue;
      tree(p, x, -150 + R() * 40, 220 + R() * 120, { kind: R() < 0.3 ? 'acacia' : 'round', colors: [C.forest, C.pine, C.leaf], trunk: C.bark, seed: `cj${k}` });
    }
  });
  p.layer('macaws', { rho: 0.66, anim: { pivot: [-420, -430], wander: [160, 24, 18, 0.1] } });
  macaw(p, -420, -430, 46, 1);
  macaw(p, -290, -405, 36, 1);
  p.layer('macaw3', { rho: 0.66, anim: { pivot: [260, -660], wander: [120, 30, 22, 0.5] } });
  macaw(p, 260, -660, 44, -1);

  // ---------------------------------------------------------------- the plaza and the painted wall
  p.layer('main');
  const plaza: Pt[] = [[-820, 40], [820, 40], [820, 820], [-820, 820]];
  p.bands(plaza, [{ t: 0, color: mix(LIME, C.ochre, 0.12) }, { t: 0.45, color: LIME }, { t: 1, color: shade(mix(C.sand, C.ochre, 0.48), -0.2) }], { axis: 90, w: 18, p: 1, angle: 3, len: 180, under: 0.8 });
  paving(p, R);
  // the sun from the upper left warms the middle of the plaza; the near slabs fall
  // into the shade of the trees behind the viewer
  p.glaze(ellipse(-120, 260, 620, 170, 40), mix(C.butter, C.ivory, 0.4), 0.16);
  p.glaze(ellipse(-160, 250, 360, 96, 32), C.ivory, 0.1);
  p.glaze([[-820, 560], [820, 560], [820, 830], [-820, 830]], mix(C.umber, C.moss, 0.35), 0.14);
  p.glaze([[-820, 680], [820, 680], [820, 830], [-820, 830]], mix(C.umber, C.moss, 0.35), 0.12);
  // the wall and the stair throw a cool shadow across the first course of slabs
  p.glaze([[-480, 40], [480, 40], [520, 78], [-440, 78]], mix(C.indigo, C.moss, 0.3), 0.2);
  p.glaze([[-820, 40], [-500, 40], [-470, 70], [-820, 70]], mix(C.indigo, C.moss, 0.3), 0.18);
  // the wall of red stucco, its moulding, the medallion's band
  const wall = rect(-470, -330, 940, 370);
  p.fill(wall, C.brick, { w: 10, p: 1, angle: 4 });
  p.hatch(wall, { angle: 70, gap: 3, ink: shade(C.brick, -0.25), w: 1.4, p: 0.35, len: 60 });
  const mould = rect(-490, -372, 980, 46);
  p.fill(mould, shade(C.brick, 0.12), { w: 6, p: 1, passes: 1 });
  p.fill(rect(-490, -334, 980, 10), shade(C.brick, -0.3), { w: 4, p: 1, passes: 1 });
  for (let x = -470; x < 480; x += 60) p.fill(rect(x, -364, 34, 28), shade(C.brick, -0.15), { w: 3, p: 1, passes: 1 });
  p.outline(mould, { w: 1.8, p: 0.85 });
  p.outline(wall, { w: 1.8, p: 0.85 });
  // the plinth the wall stands on, in the same tuff as the stela: lit along its top
  p.fill(rect(-480, 24, 960, 22), TUFFS, { w: 6, p: 1, passes: 1 });
  p.wax([[-480, 26], [480, 26]], shade(TUFFS, 0.3), { w: 3, p: 0.7, hand: 0 });
  p.pen([[-480, 46], [480, 46]], { ink: shade(TUFFS, -0.5), w: 1.4, p: 0.7, dots: false });
  // a painted band of dots round the medallion
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    if (P.y + Math.sin(a) * (MR + 36) > 20) continue;
    p.spot(P.x + Math.cos(a) * (MR + 36), P.y + Math.sin(a) * (MR + 36), 7, C.butter, 1);
  }

  // the Hieroglyphic Stairway on the left, carved glyph blocks on each riser
  for (let k = 0; k < 11; k++) {
    const y0 = 40 - k * 40;
    const riser = rect(-820, y0 - 40, 320 - k * 6, 40);
    p.fill(riser, k % 2 ? TUFFS : shade(TUFFS, 0.08), { w: 5, p: 1, passes: 1 });
    p.wax([[-820, y0 - 40], [-500 - k * 6, y0 - 40]], shade(TUFFS, 0.3), { w: 5, p: 0.8, hand: 0 });
    for (let g = 0; g < 6; g++) {
      const gx = -800 + g * 48;
      if (gx > -530 - k * 6) break;
      const blk = roundRect(gx + 18, y0 - 18, 36, 28, 7, 3);
      p.outline(blk, { ink: shade(TUFFS, -0.45), w: 1.2, p: 0.6 });
      p.spot(gx + 12, y0 - 20, 3, shade(TUFFS, -0.45), 0.8);
      p.pen([[gx + 20, y0 - 26], [gx + 28, y0 - 12]], { ink: shade(TUFFS, -0.45), w: 1, p: 0.6, dots: false });
    }
    p.outline(riser, { ink: shade(TUFFS, -0.5), w: 1.2, p: 0.6 });
  }
  tally(p, -560, -100, 24, { ink: shade(C.stone, -0.6) });

  // the censer by the stair, copal smoke rising
  const ix = -580;
  const iy = 250;
  groundShadow(p, ix, iy + 4, 70, 10);
  const pot = smooth([[ix - 50, iy], [ix - 58, iy - 80], [ix - 48, iy - 120], [ix + 48, iy - 120], [ix + 58, iy - 80], [ix + 50, iy]], false, 1);
  p.fill([...pot, [ix - 50, iy]], C.terracotta, { w: 5, p: 1, angle: 80 });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) p.fill(circle(ix - 36 + c * 24 + (r % 2) * 12, iy - 96 + r * 30, 6, 8), shade(C.terracotta, 0.15), { w: 2, p: 1, passes: 1 });
  p.outline([...pot, [ix - 50, iy]], { w: 1.6, p: 0.8 });
  const rimI = ellipse(ix, iy - 120, 52, 12, 18);
  p.fill(rimI, C.cocoa, { w: 3, p: 1, passes: 1 });
  p.outline(rimI, { w: 1.4, p: 0.8 });
  steam(p, 'copal', ix, iy - 130, 260, { color: C.ivory });
  p.layer('main');

  // 60fps scarlet macaws soaring above the Maya temple canopy
  birdRig(p, 'macaw1', -300, -320, 28, { color: C.red, wing: C.cobalt, rho: 0.76, f: 1, speed: 4.2 });
  birdRig(p, 'macaw2', 320, -280, 24, { color: C.vermilion, wing: C.marigold, rho: 0.72, f: -1, speed: 4.6 });

  // ---------------------------------------------------------------- the way in
  p.portal();
  p.layer('veil', { veil: true });
  const disc = offset(HOLE, 8);
  p.fill(disc, C.cream, { w: 12, p: 1, angle: -20, cross: true });
  p.clip(disc, () => {
    p.light(P.x - 50, P.y - 60, MR, C.ivory, 0.4);
    shellZero(p, P.x, P.y + 4, MR * 1.25, { fill: shade(C.ivory, -0.02), ink: C.cocoa, lw: 4 });
    // the red wash the painter laid behind the sign
    p.glaze(ellipse(P.x, P.y, MR * 0.9, MR * 0.7, 40), C.red, 0.08);
  });
  p.layer('rim');
  p.wax([...HOLE, HOLE[0]], C.red, { w: 18, p: 1, hand: 0.2 });
  p.pen([...offset(HOLE, 10), offset(HOLE, 10)[0]], { w: 2, p: 0.85, dots: false });
  p.pen([...offset(HOLE, -8), offset(HOLE, -8)[0]], { ink: C.cocoa, w: 1.6, p: 0.7, dots: false });

  // ---------------------------------------------------------------- the stela with its Long Count
  courtyard(p, ID);
  p.layer('near', { rho: 1.15 });
  const sx = 340;
  const sw = 150;
  const stela = rect(sx - sw / 2, -270, sw, 640);
  groundShadow(p, sx, 372, 110, 12);
  p.fill(stela, TUFFS, { w: 8, p: 1, angle: 86 });
  // carved in the round: the sunny face lit, the far side turning into shade, the
  // tuff pitted and stained green where the rain runs down it
  p.glaze(rect(sx - sw / 2, -270, sw * 0.16, 640), C.ivory, 0.22);
  p.glaze(rect(sx + sw * 0.2, -270, sw * 0.3, 640), C.indigo, 0.14);
  for (const [gx, gy, gl] of [[sx - 52, -260, 180], [sx + 44, -120, 260], [sx - 10, 120, 210]] as const) {
    p.glaze([[gx - 6, gy], [gx + 6, gy], [gx + 9, gy + gl], [gx - 9, gy + gl]], C.moss, 0.12);
  }
  for (let k = 0; k < 26; k++) p.spot(sx - sw / 2 + 8 + R() * (sw - 16), -260 + R() * 620, 1.4 + R() * 1.6, shade(TUFFS, -0.4), 0.5);
  // a border carved round the face
  p.outline(rect(sx - sw / 2 + 8, -262, sw - 16, 624), { ink: shade(TUFFS, -0.42), w: 1.3, p: 0.55 });
  p.pen([[sx - sw / 2 + 10, 360], [sx - sw / 2 + 10, -260], [sx + sw / 2 - 10, -260]], { ink: shade(TUFFS, 0.32), w: 1.3, p: 0.5, dots: false });
  // traces of the red paint along the carved border, worn away where the rain runs
  for (const [ry, rl, side] of [[-250, 90, 0], [-40, 140, 1], [200, 110, 0], [300, 50, 1]] as const) {
    const rx = side ? sx + sw / 2 - 14 : sx - sw / 2 + 6;
    p.glaze([[rx, ry], [rx + 8, ry + 6], [rx + 8, ry + rl], [rx, ry + rl - 10]], C.red, 0.22);
  }
  p.outline(stela, { w: 2, p: 0.85 });
  // the introductory glyph, then 9 bak'tun, 16 k'atun, 0 tun, 0 winal, 0 k'in
  const intro = roundRect(sx, -220, sw - 30, 70, 14, 4);
  p.fill(intro, shade(TUFFS, 0.1), { w: 4, p: 1, passes: 1 });
  p.glaze(offset(intro, -5), mix(C.red, C.rust, 0.4), 0.18);
  p.outline(intro, { ink: shade(TUFFS, -0.5), w: 1.6, p: 0.8 });
  p.pen(smooth([[sx - 30, -230], [sx, -250], [sx + 30, -230], [sx + 20, -200], [sx - 20, -200]], true, 2), { ink: shade(TUFFS, -0.5), w: 1.4, p: 0.7, dots: false });
  const coeff = [9, 16, 0, 0, 0];
  coeff.forEach((n, i) => {
    const gy = -140 + i * 96;
    const cell = roundRect(sx, gy, sw - 30, 84, 12, 4);
    p.fill(cell, shade(TUFFS, 0.06), { w: 4, p: 1, passes: 1 });
    p.outline(cell, { ink: shade(TUFFS, -0.5), w: 1.6, p: 0.8 });
    mayaNumber(p, sx - 30, gy, n, 52, shade(TUFFS, -0.55), true);
    // the period glyph beside the number: a face in a cartouche
    const face = roundRect(sx + 32, gy, 46, 60, 12, 3);
    // the stelae of Copan were painted red; the colour survives deep in the carving
    p.glaze(face, mix(C.red, C.rust, 0.4), 0.2 + 0.06 * (i % 2));
    p.outline(face, { ink: shade(TUFFS, -0.5), w: 1.3, p: 0.7 });
    p.spot(sx + 26, gy - 8, 4, shade(TUFFS, -0.5), 0.9);
    p.pen(arc3(sx + 32, gy + 10, 12, i), { ink: shade(TUFFS, -0.5), w: 1.2, p: 0.7, dots: false });
  });
  snail(p, 220, 40, 15, { f: 1, rho: 1.15 });

  // ---------------------------------------------------------------- the scribe and his apprentice
  p.layer('near2', { rho: 1.22 });
  const mat: Pt[] = [[-470, 220], [130, 220], [180, 360], [-520, 360]];
  p.fill(mat, C.wheat, { w: 5, p: 1, angle: 0, cross: true });
  for (let k = 1; k < 10; k++) p.pen([[-470 + k * 60, 220], [-520 + k * 70, 360]], { ink: shade(C.wheat, -0.35), w: 1.1, p: 0.5, dots: false });
  p.outline(mat, { ink: 'sepia', w: 1.6, p: 0.8 });
  // the folding book of bark paper, its pages coated white, numbers in red and black
  const pages = 5;
  const pw = 76;
  const px0 = -230;
  const py = 286;
  for (let i = 0; i < pages; i++) {
    const x0 = px0 + i * pw;
    const pg: Pt[] = [[x0, py - 100], [x0 + pw, py - 100 + (i % 2 ? 6 : -6)], [x0 + pw, py], [x0, py]];
    p.fill(pg, C.ivory, { w: 4, p: 1, passes: 1 });
    p.pen([[x0 + 4, py - 80], [x0 + pw - 4, py - 80]], { ink: C.red, w: 1.4, p: 0.7, dots: false });
    p.outline(pg, { ink: 'sepia', w: 1.4, p: 0.8 });
  }
  const written = [0, 1, 5, 13, 19];
  written.forEach((n, i) => mayaNumber(p, px0 + i * pw + pw / 2, py - 40, n, 44, i % 2 ? C.red : C.charcoal));
  // the conch-shell ink pot and a little pot of red
  const conch = spline([[-250, 300], [-282, 286], [-300, 262], [-276, 250], [-236, 262], [-226, 290], [-250, 300]], 4);
  p.fill(conch, C.blush, { w: 3, p: 1, passes: 1 });
  p.pen(spline([[-284, 270], [-266, 262], [-246, 272]], 4), { ink: 'sepia', w: 1.2, p: 0.7, dots: false });
  p.fill(ellipse(-262, 266, 14, 6, 10), C.charcoal, { w: 2, p: 1, passes: 1 });
  p.outline(conch, { ink: 'sepia', w: 1.4, p: 0.8 });
  const redPot = ellipse(160, 300, 20, 8, 12);
  p.fill(redPot, C.red, { w: 2, p: 1, passes: 1 });
  p.outline(redPot, { ink: 'sepia', w: 1.2, p: 0.8 });
  p.glaze(ellipse(-375, 366, 108, 18, 22), C.cocoa, 0.22);
  draw_actor(p, 'scribe', -375, 368, 345);
  p.layer('near2');
  p.glaze(ellipse(230, 368, 76, 15, 20), C.cocoa, 0.2);
  p.glaze(ellipse(230, 366, 48, 9, 16), C.umber, 0.16);
  draw_actor(p, 'apprentice', 230, 370, 245, 1.22);

  // ---------------------------------------------------------------- foreground
  p.layer('fore', { rho: 1.38 });
  // a painted cylinder vase for cacao, and a basket of pods
  const vx = 560;
  const vy = 430;
  groundShadow(p, vx, vy + 4, 76, 12);
  // a Maya cylinder vase: orange slip, red rim bands, a lord seated in a glyph frame,
  // its round body lit from the left and turning away into shade on the right
  const vh = 150;
  const vw = 112;
  const bottom = Array.from({ length: 13 }, (_, k) => [vx + vw / 2 - (k / 12) * vw, vy + Math.sin((k / 12) * Math.PI) * 9] as Pt);
  const vase: Pt[] = [[vx - vw / 2, vy - vh], [vx + vw / 2, vy - vh], ...bottom];
  const SLIP = mix(C.peach, C.marigold, 0.3);
  p.flat(vase, SLIP, 0.96);
  p.fill(vase, SLIP, { w: 5, p: 1, angle: 88 });
  p.clip(vase, () => {
    p.fill(rect(vx - vw / 2, vy - vh, vw, 22), C.red, { w: 4, p: 1, passes: 1, angle: 0 });
    p.fill(rect(vx - vw / 2, vy - 26, vw, 40), C.red, { w: 4, p: 1, passes: 1, angle: 0 });
    p.pen([[vx - vw / 2, vy - vh + 26], [vx + vw / 2, vy - vh + 26]], { ink: C.cocoa, w: 1.4, p: 0.8, dots: false });
    p.pen([[vx - vw / 2, vy - 30], [vx + vw / 2, vy - 30]], { ink: C.cocoa, w: 1.4, p: 0.8, dots: false });
    // the band of glyphs under the rim
    for (let g = 0; g < 4; g++) {
      const gx = vx - 42 + g * 28;
      p.outline(roundRect(gx, vy - vh + 38, 20, 16, 5, 3), { ink: C.cocoa, w: 1.2, p: 0.75 });
      p.spot(gx - 3, vy - vh + 36, 2.4, C.cocoa, 0.9);
    }
    // a lord seated cross-legged, in black line on the slip
    const lx = vx - 8;
    const ly = vy - 40;
    p.fill(circle(lx, ly - 54, 9, 10), shade(SLIP, -0.25), { w: 2, p: 1, passes: 1 });
    p.pen(smooth([[lx - 8, ly - 62], [lx - 2, ly - 76], [lx + 14, ly - 80], [lx + 20, ly - 70]], false, 2), { ink: C.cocoa, w: 1.3, p: 0.8, dots: false });
    p.fill([[lx - 10, ly - 44], [lx + 10, ly - 44], [lx + 14, ly - 18], [lx - 14, ly - 18]], C.ivory, { w: 2, p: 1, passes: 1 });
    p.fill([[lx - 22, ly - 18], [lx + 22, ly - 18], [lx + 18, ly - 8], [lx - 18, ly - 8]], C.red, { w: 2, p: 1, passes: 1 });
    p.pen([[lx + 10, ly - 38], [lx + 26, ly - 30], [lx + 30, ly - 36]], { ink: C.cocoa, w: 1.2, p: 0.8, dots: false });
    p.outline(circle(lx, ly - 54, 9, 10), { ink: C.cocoa, w: 1.2, p: 0.8 });
    // a column of glyphs beside him
    for (let g = 0; g < 3; g++) p.outline(roundRect(vx + 34, vy - 98 + g * 22, 16, 16, 4, 3), { ink: C.cocoa, w: 1.1, p: 0.7 });
    // the round body: lit on the left, the far side in shade
    p.glaze(rect(vx - vw / 2, vy - vh, vw * 0.22, vh + 12), C.ivory, 0.22);
    p.glaze(rect(vx + vw * 0.16, vy - vh, vw * 0.34, vh + 12), C.night, 0.18);
    p.glaze(rect(vx + vw * 0.36, vy - vh, vw * 0.14, vh + 12), C.night, 0.14);
  });
  p.outline(vase, { w: 1.8, p: 0.85 });
  const mouth = ellipse(vx, vy - vh, vw / 2, 9, 20);
  p.fill(mouth, C.cocoa, { w: 3, p: 1, passes: 1 });
  p.wax(ellipse(vx, vy - vh, vw / 2, 9, 20).slice(10, 21), shade(SLIP, 0.25), { w: 2.4, p: 0.7, hand: 0 });
  p.outline(mouth, { w: 1.5, p: 0.85 });
  // the cacao basket: pods heaped on top, the weave plaited round its sides
  const bx = -540;
  const by = 440;
  groundShadow(p, bx, by + 4, 104, 13);
  const basket = smooth([[bx - 100, by - 70], [bx - 86, by], [bx + 86, by], [bx + 100, by - 70]], false, 1);
  for (let k = 0; k < 5; k++) {
    const pod = ellipse(bx - 64 + k * 32, by - 80 - (k % 2) * 14, 24, 13, 14, -0.3 + k * 0.15);
    p.flat(pod, k % 2 ? C.ochre : C.rust, 0.96);
    p.fill(pod, k % 2 ? C.ochre : C.rust, { w: 3, p: 1, passes: 1, angle: 40 });
    p.glaze(ellipse(bx - 70 + k * 32, by - 86 - (k % 2) * 14, 12, 5, 10, -0.3 + k * 0.15), C.ivory, 0.24);
    p.pen([[bx - 80 + k * 32, by - 82 - (k % 2) * 14], [bx - 48 + k * 32, by - 78 - (k % 2) * 14]], { ink: shade(C.rust, -0.4), w: 1.1, p: 0.6, dots: false });
    p.outline(pod, { w: 1.2, p: 0.75 });
  }
  const bshape: Pt[] = [...basket, [bx - 100, by - 70]];
  p.flat(bshape, C.wheat, 0.96);
  p.fill(bshape, C.wheat, { w: 5, p: 1, angle: 0 });
  p.clip(bshape, () => {
    for (let r = 0; r < 5; r++) {
      const yy = by - 62 + r * 14;
      p.fill(rect(bx - 104, yy, 208, 14), shade(C.wheat, r % 2 ? -0.12 : 0.06), { w: 4, p: 1, passes: 1, angle: 0 });
      p.pen([[bx - 104, yy], [bx + 104, yy]], { ink: shade(C.wheat, -0.45), w: 1.4, p: 0.8, dots: false, wobble: 0.3 });
      for (let c = 0; c < 14; c++) {
        const xx = bx - 98 + c * 15 + (r % 2) * 7;
        p.pen([[xx, yy + 2], [xx + 3, yy + 12]], { ink: shade(C.wheat, -0.42), w: 1.8, p: 0.8, dots: false });
      }
    }
    p.glaze(rect(bx + 30, by - 80, 80, 90), C.night, 0.16);
    p.glaze(rect(bx - 104, by - 80, 40, 90), C.ivory, 0.16);
  });
  p.wax([[bx - 100, by - 70], [bx + 100, by - 70]], shade(C.wheat, -0.18), { w: 6, p: 1, hand: 0.1 });
  p.outline(bshape, { w: 1.6, p: 0.8 });
  butterfly(p, 'morpho', 120, -360, 20, { color: C.cobalt, spot: C.midnight, rho: 1.1 });
  p.layer('plants', { rho: 1.5 });
  p.with({ wind: 0.5 }, () => {
    bigLeaf(p, -820, 780, 420, -1.0, C.leaf);
    bigLeaf(p, -800, 820, 360, -0.6, shade(C.leaf, -0.15));
    bigLeaf(p, -700, 860, 300, -1.35, C.grass);
    bigLeaf(p, 820, 780, 420, -2.1, C.leaf);
    bigLeaf(p, 800, 820, 340, -2.6, shade(C.leaf, -0.15));
    bigLeaf(p, 420, 860, 300, -1.9, C.moss);
    bigLeaf(p, -420, 860, 280, -1.2, C.grass);
  });
}

const LIME = '#e0c896';
/** The greenish volcanic tuff the sculptors of Copan carved. */
const TUFFS = mix('#b8b0a2', '#97a07f', 0.42);

/**
 * The plaza laid in big limestone slabs, coursed in rows that shrink toward the wall:
 * each slab its own tone, joints staggered row to row, the odd corner chipped and a
 * tuft of grass where a joint has opened.
 */
function paving(p: Painter, R: () => number): void {
  const y0 = 40;
  const y1 = 830;
  const W = (y: number) => lerp(980, 2600, (y - y0) / (y1 - y0));
  const xAt = (u: number, y: number) => u * W(y) * 0.5;
  const joint = shade(C.sand, -0.5);
  // the stone of Copan is a volcanic tuff: greenish greys, warm buffs, the odd rosy block
  const TUFF = [mix(LIME, '#93a07a', 0.42), mix(LIME, C.ochre, 0.55), mix(LIME, '#c98f78', 0.58), shade(LIME, -0.16), mix(LIME, '#b59a74', 0.5)];
  const rows: number[] = [y0];
  while (rows[rows.length - 1] < y1) rows.push(rows[rows.length - 1] + 24 + (rows[rows.length - 1] - y0) * 0.22);
  for (let r = 0; r < rows.length - 1; r++) {
    const ya = rows[r];
    const yb = rows[r + 1];
    p.pen([[-820, yb], [820, yb]], { ink: joint, w: 1.9, p: 0.74, dots: false, wobble: 0.3 });
    p.pen([[-820, yb + 2.5], [820, yb + 2.5]], { ink: shade(LIME, 0.3), w: 1.1, p: 0.45, dots: false, wobble: 0.3 });
    let u = -1.1 - R() * 0.18;
    while (u < 1.1) {
      const next = u + 0.16 + R() * 0.12;
      const cell: Pt[] = [[xAt(u, ya), ya], [xAt(next, ya), ya], [xAt(next, yb), yb], [xAt(u, yb), yb]];
      if (cell[1][0] > -830 && cell[0][0] < 830) {
        const tone = R();
        p.glaze(cell, TUFF[Math.floor(tone * TUFF.length)], 0.42 + 0.18 * R());
        // worn edges catch the light on the side toward the sun, and dirt gathers on the other
        p.pen([[cell[0][0] + 3, ya + 3], [cell[1][0] - 3, ya + 3]], { ink: shade(LIME, 0.32), w: 1.2, p: 0.4, dots: false, wobble: 0.3 });
        if (R() < 0.22) p.glaze([[cell[2][0], yb], [cell[3][0], yb], [cell[3][0] + (cell[2][0] - cell[3][0]) * 0.2, yb - (yb - ya) * 0.4], [cell[2][0], yb - (yb - ya) * 0.5]], mix(C.moss, C.umber, 0.5), 0.14);
        if (r > 2 && R() < 0.18) {
          // a chipped corner
          const [cx, cy] = cell[2];
          const s = (yb - ya) * 0.3;
          p.fill([[cx, cy], [cx - s * 1.4, cy], [cx, cy - s]], shade(LIME, -0.3), { w: 2, p: 1, passes: 1 });
        }
        p.pen([cell[1], cell[2]], { ink: joint, w: 1.8, p: 0.72, dots: false, wobble: 0.3 });
        if (r > 3 && R() < 0.12) {
          const gx = cell[2][0];
          for (let k = 0; k < 4; k++) p.pen([[gx + (k - 1.5) * 3, yb], [gx + (k - 1.5) * 6, yb - 10 - R() * 10]], { ink: k % 2 ? C.moss : C.leaf, w: 1.6, p: 0.8, dots: false });
        }
      }
      u = next;
    }
  }
}

/** A small curved mark inside a period glyph, varied a little from one glyph to the next. */
function arc3(x: number, y: number, r: number, i: number): Pt[] {
  return Array.from({ length: 9 }, (_, k) => {
    const a = Math.PI * (0.1 + (0.8 * k) / 8) + i * 0.1;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6] as Pt;
  });
}

export const copan: SceneDef = {
  id: ID,
  hole: HOLE,
  draw,
  paper: '#ebe7d4',
  atmos: { haze: '#cde0d2', light: [-0.48, -0.88], grade: { tint: '#79a882', amount: 0.07, sat: 1.04 } },
};
