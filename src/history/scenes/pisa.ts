import { courtyard } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, circle, ellipse, rect, spline } from '../engine/geom';
import { rabbitRig } from '../kit/life';
import { liveTurningPage } from '../kit/paint';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { archShape, house, table } from '../kit/build';
import { birds, cloud, grassTufts, sky, streak, water } from '../kit/nature';
import { rabbit, cat } from '../kit/people';
import { barrelEnd, scroll, ship, waxPanel } from '../kit/props';
import { butterfly } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'pisa';
const P = portalOf(ID);

/** The open book on its lectern: the right-hand page is the way through. */
const SPINE_TOP: Pt = [P.x - 180, P.y - 196];
const SPINE_BOT: Pt = [P.x - 176, P.y + 196];
const PAGE: Pt[] = [SPINE_BOT, SPINE_TOP, [P.x + 186, P.y - 212], [P.x + 192, P.y + 188]];
const LEFT: Pt[] = [[P.x - 548, P.y + 188], [P.x - 542, P.y - 212], SPINE_TOP, SPINE_BOT];

/** Romanesque arcaded storey, as on the cathedral and the tower of Pisa. */
function arcade(p: Painter, x0: number, x1: number, y: number, h: number, n: number): void {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + w * (i + 0.5);
    const a = archShape(cx, y, w * 0.62, h * 0.85, 'round');
    p.fill(a, C.stone, { w: 4, p: 0.9, passes: 1 });
    p.outline(a, { ink: 'light', w: 1.4, p: 0.7 });
    p.wax([[cx - w / 2, y], [cx - w / 2, y - h]], C.ivory, { w: 5, p: 1, hand: 0 });
  }
}

function tower(p: Painter, x: number, y: number, w: number, storeyH: number, storeys: number): void {
  const h = storeyH * storeys;
  const body = rect(x - w / 2, y - h, w, h);
  p.fill(body, C.ivory, { w: 10, angle: 88, p: 1 });
  p.fill(rect(x + w * 0.15, y - h, w * 0.35, h), C.cream, { w: 8, angle: 88, p: 0.8, passes: 1 });
  for (let s = 0; s < storeys; s++) {
    const sy = y - s * storeyH;
    arcade(p, x - w / 2, x + w / 2, sy - 6, storeyH * 0.85, s === 0 ? 4 : 6);
    p.wax([[x - w / 2 - 6, sy - storeyH], [x + w / 2 + 6, sy - storeyH]], C.cream, { w: 10, p: 1, hand: 0 });
  }
  p.outline(body, { w: 2, p: 0.8 });
  // unfinished top: building stopped at the third storey in 1178 and stayed so for decades,
  // so the top is a ragged course of stone with nothing on it
  const R = rng('pisa-top');
  const top: Pt[] = [[x - w / 2, y - h]];
  for (let i = 1; i < 8; i++) top.push([x - w / 2 + (i * w) / 8, y - h - 6 - R() * 16]);
  top.push([x + w / 2, y - h]);
  p.fill([...top, [x + w / 2, y - h + 4], [x - w / 2, y - h + 4]], C.cream, { w: 5, p: 1, passes: 1 });
  p.pen(top, { w: 1.8, p: 0.8, dots: false });
}

function cathedral(p: Painter, x: number, y: number, w: number, h: number): void {
  const facade: Pt[] = [[x - w / 2, y], [x - w / 2, y - h * 0.6], [x - w * 0.22, y - h * 0.75], [x - w * 0.22, y - h], [x + w * 0.22, y - h], [x + w * 0.22, y - h * 0.75], [x + w / 2, y - h * 0.6], [x + w / 2, y]];
  p.fill(facade, C.ivory, { w: 10, angle: 85, p: 1 });
  for (let k = 0; k < 4; k++) arcade(p, x - w * 0.2, x + w * 0.2, y - h * 0.6 - k * h * 0.1, h * 0.09, 7);
  arcade(p, x - w / 2 + 10, x + w / 2 - 10, y - 4, h * 0.45, 7);
  for (let k = 0; k < 6; k++) p.pen([[x - w / 2, y - h * 0.08 * k], [x + w / 2, y - h * 0.08 * k]], { ink: 'light', w: 1.2, p: 0.3, dots: false });
  p.outline(facade, { w: 2, p: 0.8 });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.4, color: C.sky },
    { t: 0.6, color: C.mist },
    { t: 0.72, color: C.butter },
  ], -40);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -500], move: [42, 0, 46, 0.7] } });
  cloud(p, 120, -620, 300, 80, { under: C.blush });
  cloud(p, 600, -500, 220, 60, { under: C.peach });
  streak(p, -420, -660, 280, { color: C.ivory, under: C.mist, n: 4 });
  p.layer('birds', { rho: 0.65, anim: { pivot: [380, -380], move: [70, 16, 20, 0.3] } });
  birds(p, 380, -380, 6, 200);

  // ---------------------------------------------------------------- the cathedral square and the tower, three storeys so far
  p.layer('town', { rho: 0.78 });
  cathedral(p, -500, -40, 500, 420);
  tower(p, 560, -40, 150, 105, 3);
  for (let i = 0; i < 3; i++) house(p, 250 + i * 100, -36 + (i % 2) * 6, 96, 120 + R() * 50, { wall: R.pick([C.peach, C.sand, C.cream]), roof: C.terracotta, windows: 2, floors: 2, seed: `h${i}` });
  house(p, 740, -30, 140, 150, { wall: C.wheat, roof: C.terracotta, windows: 2, floors: 2, door: true });

  // ---------------------------------------------------------------- the Arno
  p.layer('harbour', { rho: 0.88 });
  water(p, rect(-820, -40, 1640, 150), [{ t: 0, color: C.aqua }, { t: 1, color: C.teal }], { region: { x0: -800, x1: 800, y0: -30, y1: 100 }, ripples: 30, seed: 'arno' });
  p.layer('ship1', { rho: 0.88, anim: { pivot: [730, 70], move: [-30, 2, 24, 0], rot: [0.03, 4.4, 0] } });
  ship(p, 730, 70, 170, { lateen: true, sail: C.ivory, hull: C.umber, f: -1, sails: 2 });
  p.layer('ship2', { rho: 0.88, anim: { pivot: [-600, 60], move: [36, 2, 20, 0.5], rot: [0.03, 4, 0.2] } });
  ship(p, -600, 60, 120, { lateen: true, sail: C.cream, hull: C.bark, f: 1 });

  // ---------------------------------------------------------------- quay and market square
  p.layer('main');
  const quay = rect(-820, 100, 1640, 720);
  p.bands(quay, [{ t: 0, color: C.stone }, { t: 0.2, color: C.sand }, { t: 1, color: C.clay }], { w: 20, angle: 4, len: 150, p: 0.95 });
  p.clip(quay, () => {
    for (let y = 120; y < 820; y += 40) p.pen([[-820, y], [820, y + 4]], { ink: 'sepia', w: 1.2, p: 0.3, dots: false });
  });
  p.wax([[-820, 102], [820, 102]], C.ivory, { w: 10, p: 1, hand: 0 });
  // barrels and sacks from the ships
  for (const [bx0, by0] of [[620, 220], [700, 230], [660, 160]] as const) {
    const e = barrelEnd(p, bx0, by0, 50, 40);
    p.fill(e, C.wheat, { w: 6, p: 1 });
    p.outline(e, { w: 2, p: 0.8 });
  }
  // carved medieval oak lectern supporting the giant Liber Abaci codex
  p.glaze(ellipse(P.x - 180, 384, 195, 18, 20), C.indigo, 0.2);
  for (const sx of [-1, 1]) {
    const leg: Pt[] = [
      [P.x - 180 + sx * 76, P.y + 206],
      [P.x - 180 + sx * 96, P.y + 206],
      [P.x - 180 + sx * 178, 382],
      [P.x - 180 + sx * 156, 382],
    ];
    waxPanel(p, leg, C.bark, { maxBands: 14 });
    p.outline(leg, { ink: 'sepia', w: 1.7, p: 0.84 });
  }
  const pillar = rect(P.x - 194, P.y + 206, 28, 160 - P.y);
  waxPanel(p, pillar, shade(C.bark, -0.08), { vertical: true });
  p.pencil([[P.x - 188, P.y + 212], [P.x - 188, 362]], shade(C.bark, 0.24), { w: 2.2, p: 0.7, hand: 0.08 });
  p.outline(pillar, { ink: 'sepia', w: 1.8, p: 0.85 });
  // horizontal crossbar & carved lectern book-shelf ledge with wooden pegs
  const crossbar = rect(P.x - 295, 308, 230, 14);
  waxPanel(p, crossbar, shade(C.bark, -0.12), { maxBands: 3 });
  p.outline(crossbar, { ink: 'sepia', w: 1.5, p: 0.8 });

  // the book: crisp tooled leather binding with brass corner bosses, stacked parchment fore-edge, and chapter one
  const cover: Pt[] = [[P.x - 568, P.y + 208], [P.x - 562, P.y - 230], [P.x + 206, P.y - 230], [P.x + 214, P.y + 208]];
  waxPanel(p, cover, C.brick, { maxBands: 24 });
  p.clip(cover, () => {
    p.glaze(rect(P.x - 570, P.y + 188, 786, 24), C.night, 0.24);
  });
  p.outline(cover, { ink: shade(C.brick, -0.55), w: 2.2, p: 0.88 });
  // embossed medieval brass corner bosses on the visible left leather board
  for (const [bx, by] of [
    [P.x - 555, P.y - 219],
    [P.x - 561, P.y + 197],
  ] as const) {
    const boss = circle(bx, by, 7.5, 12);
    p.scribble(boss, { color: C.brass, w: 2.2, p: 0.96, maxRows: 4 });
    p.outline(boss, { ink: C.umber, w: 1.2, p: 0.85 });
    p.dot(bx - 1.5, by - 1.5, 1.8, C.ivory, 0.9);
  }
  // 3D stacked vellum parchment fore-edge along the left & bottom margins of LEFT page
  const leftFore: Pt[] = [
    [P.x - 556, P.y + 196],
    [P.x - 550, P.y - 216],
    [P.x - 542, P.y - 212],
    [P.x - 548, P.y + 188],
    [P.x - 176, P.y + 196],
    [P.x - 176, P.y + 203],
  ];
  waxPanel(p, leftFore, mix(C.ivory, C.wheat, 0.55), { maxBands: 16 });
  for (let k = 1; k <= 2; k++) {
    p.pen([[P.x - 548 - k * 3, P.y + 191 + k * 2], [P.x - 542 - k * 3, P.y - 213]], {
      ink: 'sepia',
      w: 0.95,
      p: 0.6,
      dots: false,
    });
  }
  p.outline(leftFore, { ink: 'sepia', w: 1.3, p: 0.78 });

  // wooden book-rest lip & two retaining pegs supporting the heavy codex from underneath
  const ledge = rect(P.x - 580, P.y + 208, 804, 15);
  waxPanel(p, ledge, C.bark, { maxBands: 3 });
  p.pencil([[P.x - 576, P.y + 211], [P.x + 220, P.y + 211]], shade(C.bark, 0.25), { w: 1.8, p: 0.7, hand: 0.06 });
  p.outline(ledge, { ink: 'sepia', w: 1.8, p: 0.86 });
  for (const px of [P.x - 420, P.x + 40]) {
    const peg = rect(px - 7, P.y + 200, 14, 26);
    waxPanel(p, peg, shade(C.bark, 0.1), { vertical: true });
    p.outline(peg, { ink: 'sepia', w: 1.4, p: 0.85 });
  }

  p.clip(LEFT, () => {
    // vellum laid thick enough that the red binding under it does not freckle through
    p.bands(LEFT, [{ t: 0, color: C.cream }, { t: 0.85, color: C.ivory }, { t: 1, color: C.wheat }], { axis: 0, w: 12, angle: 85, p: 1, under: 0.9 });
    p.glaze(rect(P.x - 208, P.y - 220, 32, 425), C.umber, 0.18);
  });
  p.outline(LEFT, { ink: 'sepia', w: 1.8, p: 0.84 });
  p.text('Liber Abaci', P.x - 360, P.y - 150, { size: 40, ink: 'red' });
  p.text('Novem figure indorum', P.x - 360, P.y - 90, { size: 24, ink: 'sepia' });
  p.text('he sunt', P.x - 360, P.y - 58, { size: 24, ink: 'sepia' });
  p.text('9 8 7 6 5 4 3 2 1', P.x - 360, P.y - 6, { size: 38, ink: 'blue' });
  p.text('cum his itaque novem', P.x - 360, P.y + 50, { size: 22, ink: 'sepia' });
  p.text('figuris, et cum hoc', P.x - 360, P.y + 80, { size: 22, ink: 'sepia' });
  p.text('signo 0 ...', P.x - 360, P.y + 110, { size: 22, ink: 'sepia' });
  // gold-leaf & lapis illuminated initial 'N'
  const illumOuter = rect(P.x - 524, P.y - 200, 54, 58);
  p.clip(illumOuter, () => p.fill(illumOuter, C.gold, { w: 3.5, p: 1, passes: 1 }));
  p.outline(illumOuter, { ink: 'sepia', w: 1.3, p: 0.85 });
  const illumInner = rect(P.x - 520, P.y - 196, 46, 50);
  p.clip(illumInner, () => p.fill(illumInner, C.lapis, { w: 3.5, p: 1, passes: 1 }));
  p.outline(illumInner, { ink: C.ivory, w: 1.0, p: 0.78 });
  p.text('N', P.x - 497, P.y - 168, { size: 36, ink: C.marigold });

  // 12fps turning Liber Abaci parchment page + 60fps hopping Fibonacci rabbit pair
  p.live('liber-page', { rho: 1 }, (lp, t) => {
    liveTurningPage(lp, t, -340, 290, 120, 74, { period: 7.2, ink: 'sepia', paper: C.ivory });
  });
  rabbitRig(p, 'fib-rabbit-1', 420, 330, 32, { color: C.ivory, rho: 1, f: -1, phase: 0 });
  rabbitRig(p, 'fib-rabbit-2', 495, 342, 26, { color: C.sand, rho: 1, f: -1, phase: 1.7 });

  // ---------------------------------------------------------------- the way in: the rabbit page
  p.portal();
  p.layer('veil', { veil: true });
  p.bands(offset(PAGE, 6), [{ t: 0, color: C.wheat }, { t: 0.15, color: C.ivory }, { t: 1, color: C.cream }], { axis: 0, w: 12, angle: 95, p: 1, under: 0.9 });
  p.text('Quot paria coniculorum', P.x + 10, P.y - 165, { size: 22, ink: 'red' });
  p.text('in uno anno ex uno pario', P.x + 10, P.y - 138, { size: 20, ink: 'sepia' });
  p.text('germinentur', P.x + 10, P.y - 114, { size: 20, ink: 'sepia' });
  // the family tree of pairs, month by month: 1, 1, 2, 3, 5
  const rows = [1, 1, 2, 3, 5];
  rows.forEach((n, i) => {
    const y = P.y - 70 + i * 52;
    for (let k = 0; k < n; k++) {
      const x = P.x - 90 + ((k + 0.5) * 200) / n;
      p.fill(ellipse(x - 6, y, 9, 7, 10), k < (rows[i - 1] ?? 1) ? C.stone : C.clay, { w: 3, p: 1, passes: 1 });
      p.fill(ellipse(x + 8, y, 9, 7, 10), k < (rows[i - 1] ?? 1) ? C.stone : C.clay, { w: 3, p: 1, passes: 1 });
      if (i > 0) p.pen([[P.x - 90 + ((Math.min(k, rows[i - 1] - 1) + 0.5) * 200) / rows[i - 1], y - 40], [x, y - 10]], { ink: 'sepia', w: 1.2, p: 0.6, dots: false });
    }
  });
  // the margin list of the manuscript: pairs, first month 2, second 3, ... twelfth 377
  [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377].forEach((v, i) => p.text(String(v), P.x + 150, P.y - 160 + i * 26, { size: 18, ink: 'sepia', align: 'center' }));
  p.pen([[P.x + 124, P.y - 176], [P.x + 128, P.y + 180]], { ink: 'red', w: 1.4, p: 0.6, dots: false });

  // page edges, the gutter and a ribbon that stirs
  p.layer('rim');
  p.wax([SPINE_BOT, SPINE_TOP], C.umber, { w: 18, p: 0.6, hand: 0.2 });
  p.wax([PAGE[2], PAGE[3]], C.wheat, { w: 12, p: 1, hand: 0.2 });
  for (let k = 1; k < 4; k++) p.pen([[PAGE[2][0] + k * 4, PAGE[2][1] + 6], [PAGE[3][0] + k * 4, PAGE[3][1] - 4]], { ink: 'sepia', w: 1.2, p: 0.6, dots: false });
  p.wax([SPINE_TOP, PAGE[2]], C.ivory, { w: 6, p: 0.9, hand: 0.2 });
  p.wax([SPINE_BOT, PAGE[3]], C.ivory, { w: 6, p: 0.9, hand: 0.2 });
  p.pen([...PAGE, PAGE[0]], { ink: 'sepia', w: 2, p: 0.85, dots: false });
  p.with({ wind: 0.9 }, () => p.wax(spline([[SPINE_BOT[0] + 6, SPINE_BOT[1]], [SPINE_BOT[0] + 14, SPINE_BOT[1] + 50], [SPINE_BOT[0] + 2, SPINE_BOT[1] + 110]], 6), C.red, { w: 10, p: 1, hand: 0.2 }));

  // ---------------------------------------------------------------- the rabbit pen
  p.layer('pen', { rho: 1.12 });
  const penShape: Pt[] = [[-820, 330], [-470, 330], [-450, 470], [-820, 470]];
  p.fill(penShape, C.grass, { w: 12, p: 1, angle: 10 });
  grassTufts(p, { x0: -800, x1: -460, y0: 340, y1: 460 }, 30, [C.leaf, C.moss], 'pen-grass', 18);
  const rx = [-760, -620, -510, -730, -580];
  for (let i = 0; i < rx.length; i++) rabbit(p, rx[i], 380 + (i % 3) * 30, 52 - (i % 2) * 14, i % 3 === 0 ? C.stone : i % 3 === 1 ? C.ivory : C.clay, i % 2 ? 1 : -1);
  p.layer('hop', { rho: 1.12, anim: { pivot: [-660, 420], move: [0, -10, 0.8, 0] } });
  rabbit(p, -680, 430, 50, C.ivory, 1);
  rabbit(p, -560, 445, 40, C.clay, -1);
  p.layer('pen');
  for (let i = 0; i < 8; i++) p.wax([[-800 + i * 50, 330], [-795 + i * 50, 470]], C.bark, { w: 6, p: 1, hand: 0.3 });
  p.wax([[-820, 350], [-450, 350]], C.bark, { w: 5, p: 1 });
  p.wax([[-820, 430], [-450, 430]], C.bark, { w: 5, p: 1 });

  // ---------------------------------------------------------------- Fibonacci, a merchant and a child
  courtyard(p, ID);
  p.layer('near', { rho: 1.2 });
  p.glaze(ellipse(330, 492, 86, 15, 22), C.indigo, 0.16);
  p.glaze(ellipse(330, 490, 56, 9, 18), C.umber, 0.18);
  draw_actor(p, 'fibonacci', 330, 494, 460);
  p.layer('near');
  draw_actor(p, 'merchant', 560, 500, 430);
  p.layer('near');
  for (let i = 0; i < 5; i++) {
    const coin = ellipse(470 + (i % 3) * 14, 280 - Math.floor(i / 3) * 8, 10, 5, 12);
    p.fill(coin, C.gold, { w: 3, p: 1, passes: 1 });
    p.outline(coin, { w: 1.2, p: 0.8 });
  }
  draw_actor(p, 'listener', -330, 510, 300);
  p.layer('near');

  // ---------------------------------------------------------------- foreground: the counting table
  butterfly(p, 'butterfly', -580, 340, 20, { rho: 1.3, color: C.lemon, range: [130, 80] });
  p.layer('fore', { rho: 1.45 });
  table(p, 0, 820, 640, 180, C.umber, C.red);
  const board = rect(-260, 650, 300, 50);
  p.fill(board, C.wheat, { w: 5, p: 1, passes: 1 });
  for (let i = 0; i < 9; i++) p.spot(-240 + i * 32, 675, 11, i % 2 ? C.marigold : C.ivory);
  p.outline(board, { w: 1.6, p: 0.8 });
  for (let i = 0; i < 6; i++) {
    const coin = ellipse(120 + (i % 3) * 30, 680 - Math.floor(i / 3) * 12, 14, 7, 12);
    p.fill(coin, C.gold, { w: 3, p: 1, passes: 1 });
    p.outline(coin, { w: 1.2, p: 0.8 });
  }
  p.layer('cat', { rho: 1.45, anim: { pivot: [560, 780], rot: [0.03, 3, 0] } });
  cat(p, 560, 790, 110, C.tangerine, -1);
  void shade;
  void circle;
  void scroll;

  // the snail and the five notches that turn up in every drawing
  snail(p, 60, 300, 15, { f: -1 });
  tally(p, 660, 140, 22, { ink: 'dark' });
}

export const pisa: SceneDef = {
  id: ID,
  hole: PAGE,
  draw,
  paper: '#f5e8ce',
  atmos: { haze: '#eddcc0', light: [-0.68, -0.73], grade: { tint: '#d49a5c', amount: 0.07, sat: 1.04 } },
};
