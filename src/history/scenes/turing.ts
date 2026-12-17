import { workshop } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, arc, circle, ellipse, rect, smooth } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { floor, house, mug, padlock, radiator } from '../kit/build';
import { cloud, sky, tree } from '../kit/nature';
import { book } from '../kit/props';
import { motes, steam, sunflowerHead } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'turing';
const P = portalOf(ID);
const CW = 158;
const CH = 172;
const TAPE = { y0: P.y - CH, y1: P.y + CH };

/** The square under the reading head: one cell of the machine's endless tape. */
const CELL: Pt[] = [[P.x - CW, TAPE.y1], [P.x - CW, TAPE.y0], [P.x + CW, TAPE.y0], [P.x + CW, TAPE.y1]];
const HIGH = [
  { x0: -620, x1: -300 },
  { x0: 300, x1: 620 },
];
const HY = { y0: -760, y1: -500 };
const PAPER = '#f3ead2';

function park(p: Painter): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.7, color: C.mist }, { t: 1, color: C.ivory }], -400);
  p.fill(rect(-820, -560, 1640, 200), C.grass, { w: 14, p: 1, angle: 2 });
  // the Victorian mansion, with its green copper dome
  house(p, -470, -540, 300, 170, { wall: C.brick, roof: C.slate, roofKind: 'hip', windows: 3, floors: 2, seed: 'bp-mansion' });
  const dome = smooth([[-420, -700], [-400, -748], [-370, -760], [-340, -748], [-320, -700]], false, 2);
  p.fill([...dome, [-320, -690], [-420, -690]], C.teal, { w: 5, p: 1, passes: 1 });
  p.outline([...dome, [-320, -690], [-420, -690]], { w: 1.6, p: 0.8 });
  p.pen([[-370, -760], [-370, -790]], { ink: 'dark', w: 2, p: 0.8, dots: false });
  tree(p, -560, -540, 220, { kind: 'oak', colors: [C.forest, C.leaf], seed: 'bp-oak' });
  tree(p, 480, -540, 260, { kind: 'oak', colors: [C.moss, C.leaf], seed: 'bp-oak2' });
  tree(p, 380, -545, 180, { kind: 'round', colors: [C.forest, C.grass], seed: 'bp-yew' });
  // the lake
  p.fill(ellipse(560, -520, 160, 18, 24), C.cerulean, { w: 5, p: 0.9, passes: 1 });
}

/** One rotor drum of the Bombe, lettered round its rim so its turning shows. */
function drum(p: Painter, x: number, y: number, r: number, color: string): void {
  const d = circle(x, y, r, 30);
  p.fill(d, color, { w: 5, p: 1, passes: 1 });
  p.fill(circle(x, y, r * 0.58, 22), shade(color, 0.32), { w: 4, p: 1, passes: 1 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    p.text(String.fromCharCode(65 + i), x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, { size: r * 0.2, ink: 'dark', rot: a + Math.PI / 2 });
  }
  p.spot(x, y - r * 0.4, r * 0.08, C.ivory);
  p.fill(circle(x, y, r * 0.16, 12), C.ash, { w: 3, p: 1, passes: 1 });
  p.outline(d, { w: 1.8, p: 0.85 });
}

function enigma(p: Painter, x: number, y: number, w: number): void {
  const box: Pt[] = [[x - w / 2, y], [x - w / 2 + 24, y - w * 0.46], [x + w / 2 - 24, y - w * 0.46], [x + w / 2, y]];
  p.fill(box, C.charcoal, { w: 7, p: 1 });
  p.outline(box, { w: 2, p: 0.85 });
  const lid = rect(x - w / 2 + 10, y - w * 0.62, w - 20, w * 0.16);
  p.fill(lid, C.cocoa, { w: 6, p: 1, passes: 1 });
  p.outline(lid, { w: 1.6, p: 0.8 });
  for (let k = 0; k < 3; k++) {
    const wh = rect(x - w * 0.15 + k * w * 0.11, y - w * 0.6, w * 0.07, w * 0.13);
    p.fill(wh, C.stone, { w: 3, p: 1, passes: 1 });
    p.text('AQZ'[k], x - w * 0.115 + k * w * 0.11, y - w * 0.535, { size: w * 0.06, ink: 'dark' });
    p.outline(wh, { w: 1.2, p: 0.8 });
  }
  // lampboard, then keys
  for (let r = 0; r < 3; r++) for (let k = 0; k < 9 - r; k++) {
    const kx = x - w * 0.36 + k * (w * 0.09) + r * w * 0.045;
    p.fill(circle(kx, y - w * 0.36 + r * w * 0.07, w * 0.025, 10), C.ash, { w: 2, p: 1, passes: 1 });
    p.spot(kx, y - w * 0.13 + r * w * 0.045, w * 0.022, C.ivory);
  }
  p.glow(0.8);
  p.light(x - w * 0.36 + 4 * w * 0.09, y - w * 0.36, w * 0.12, C.lemon, 0.7);
  p.spot(x - w * 0.36 + 4 * w * 0.09, y - w * 0.36, w * 0.028, C.lemon);
  p.glow(0);
}

/**
 * A reel of punched teleprinter tape lying on the boards, its tape run out along the
 * floor under the little machine that steps across it, then curling loose toward us.
 */
function tapeReel(p: Painter, cy: number, floorColor: string): void {
  const R = rng(ID, 'reel');
  const rx = -200;
  const TW = 40;
  p.glaze(ellipse(rx + 8, cy + 18, 76, 18, 20), shade(floorColor, -0.55), 0.36);
  const path: Pt[] = smooth([[rx + 40, cy], [-120, cy], [150, cy], [200, cy + 8], [236, cy + 36], [214, cy + 66], [150, cy + 74], [100, cy + 92], [150, cy + 122], [300, cy + 128], [420, cy + 120]], false, 3);
  p.wax(path.map(([x, y]) => [x + 5, y + 8] as Pt), shade(floorColor, -0.5), { w: TW - 4, p: 0.6, hand: 0.1, alpha: 0.5 });
  p.wax(path, PAPER, { w: TW, p: 1.1, hand: 0.06 });
  for (const sgn of [-1, 1]) p.pen(path.map(([x, y]) => [x, y + sgn * (TW / 2 - 1)] as Pt), { ink: shade(PAPER, -0.45), w: 1, p: 0.6, dots: false });
  // feed holes down the middle and the code punched beside them, where the machine is not
  for (let i = 1; i < path.length - 1; i += 2) {
    const [x, y] = path[i];
    if (x > -150 && x < 150 && Math.abs(y - cy) < 2) continue;
    p.spot(x, y, 1.6, shade(PAPER, -0.5), 0.8);
    const code = 1 + Math.floor(R() * 31);
    for (let b = 0; b < 5; b++) if (code & (1 << b)) p.spot(x + 5, y - 14 + b * 6 + (b > 2 ? 4 : 0), 1.8, C.charcoal, 0.85);
  }
  // the reel: a fat roll of tape, its face wound round and round
  const side = ellipse(rx, cy + 8, 60, 22, 30);
  p.fill(side, shade(PAPER, -0.12), { w: 4, p: 1, passes: 1, under: 0.9, lit: 0 });
  p.outline(side, { w: 1.4, p: 0.8 });
  const face = ellipse(rx, cy - 8, 60, 22, 30);
  p.fill(face, PAPER, { w: 4, p: 1, passes: 1, under: 0.9, lit: 0 });
  for (let k = 1; k < 8; k++) p.pen(ellipse(rx, cy - 8, 60 - k * 6, 22 - k * 2.2, 24), { ink: shade(PAPER, -0.28), w: 0.8, p: 0.45, dots: false, closed: true });
  p.fill(ellipse(rx, cy - 8, 11, 4.5, 12), C.charcoal, { w: 2, p: 1, passes: 1 });
  p.outline(face, { w: 1.4, p: 0.85 });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- Bletchley Park, through the high windows
  p.layer('park', { rho: 0.75 });
  park(p);
  p.layer('clouds', { rho: 0.75, anim: { pivot: [0, -700], move: [90, 0, 40, 0] } });
  cloud(p, -450, -720, 180, 50, { under: C.mist, seed: 'bp-c1' });
  cloud(p, 470, -700, 150, 44, { under: C.blush, seed: 'bp-c2' });

  // ---------------------------------------------------------------- inside the hut
  p.layer('main');
  const wallPieces = [
    rect(-820, -820, 1640, HY.y0 + 820),
    rect(-820, HY.y1, 1640, 180 - HY.y1),
    rect(-820, HY.y0, HIGH[0].x0 + 820, HY.y1 - HY.y0),
    rect(HIGH[0].x1, HY.y0, HIGH[1].x0 - HIGH[0].x1, HY.y1 - HY.y0),
    rect(HIGH[1].x1, HY.y0, 820 - HIGH[1].x1, HY.y1 - HY.y0),
  ];
  for (const piece of wallPieces) p.fill(piece, C.cream, { w: 22, angle: 86, p: 0.95, len: 280 });
  for (let x = -820; x < 820; x += 120) {
    if (HIGH.some((h) => x > h.x0 - 4 && x < h.x1 + 4)) {
      p.pen([[x, HY.y1], [x, 60]], { ink: 'sepia', w: 1.3, p: 0.3, dots: false });
      p.pen([[x, -820], [x, HY.y0]], { ink: 'sepia', w: 1.3, p: 0.3, dots: false });
    } else p.pen([[x, -820], [x, 60]], { ink: 'sepia', w: 1.3, p: 0.3, dots: false });
  }
  const dado = rect(-820, 60, 1640, 120);
  p.fill(dado, C.forest, { w: 12, angle: 88, p: 1 });
  p.outline(dado, { w: 2, p: 0.8 });
  // scrubbed deal boards, lighter than the walls' green, so the hut has a floor to stand on
  const BOARDS = mix(C.umber, C.sand, 0.3);
  floor(p, 180, 820, BOARDS, { kind: 'planks', vx: 0, ink: shade(BOARDS, -0.5) });
  tapeReel(p, 345, BOARDS);
  // the high windows, criss-crossed with anti-blast tape, blackout curtains pulled back
  for (const h of HIGH) {
    const fr = [rect(h.x0 - 20, HY.y0 - 20, h.x1 - h.x0 + 40, 20), rect(h.x0 - 20, HY.y0, 20, HY.y1 - HY.y0), rect(h.x1, HY.y0, 20, HY.y1 - HY.y0), rect(h.x0 - 34, HY.y1, h.x1 - h.x0 + 68, 22)];
    for (const f of fr) {
      p.fill(f, C.ivory, { w: 5, p: 1, passes: 1 });
      p.outline(f, { w: 1.6, p: 0.8 });
    }
    const mx = (h.x0 + h.x1) / 2;
    p.wax([[mx, HY.y0], [mx, HY.y1]], C.ivory, { w: 10, p: 1, hand: 0 });
    for (const [a, b] of [[[h.x0, HY.y0], [h.x1, HY.y1]], [[h.x1, HY.y0], [h.x0, HY.y1]]] as Array<[Pt, Pt]>) p.wax([a, b], '#efe2bf', { w: 16, p: 0.85, hand: 0.2, alpha: 0.85 });
    p.wax([[h.x0, (HY.y0 + HY.y1) / 2], [h.x1, (HY.y0 + HY.y1) / 2]], '#efe2bf', { w: 14, p: 0.85, hand: 0.2, alpha: 0.85 });
  }
  // a hanging rail, along which the reading head slides
  p.wax([[-820, -440], [820, -440]], C.slate, { w: 14, p: 1, hand: 0 });
  p.pen([[-820, -447], [820, -447]], { ink: 'dark', w: 1.4, p: 0.6, dots: false });
  for (const x of [-700, -260, 260, 700]) p.wax([[x, -820], [x, -440]], C.slate, { w: 5, p: 1, hand: 0 });
  // the poster between the windows
  const poster = rect(-110, -740, 220, 200);
  p.fill(poster, C.lemon, { w: 6, p: 1, passes: 1 });
  p.fill(rect(-110, -740, 220, 58), C.red, { w: 6, p: 1, passes: 1 });
  p.text('CARELESS', 0, -712, { size: 32, ink: 'white', weight: 700 });
  p.text('TALK', 0, -650, { size: 40, ink: 'dark', weight: 700 });
  p.text('COSTS', 0, -608, { size: 32, ink: 'dark', weight: 700 });
  p.text('LIVES', 0, -566, { size: 32, ink: 'red', weight: 700 });
  p.outline(poster, { w: 1.8, p: 0.8 });
  // the endless tape, pinned across the hut from wall to wall
  const tape: Pt[] = [[-830, TAPE.y1], [-830, TAPE.y0], [830, TAPE.y0], [830, TAPE.y1]];
  // its shadow on the boards, a little lower where the light comes from above
  p.glaze(rect(-830, TAPE.y1 - 6, 1660, 34), C.umber, 0.26);
  p.glaze(rect(-830, TAPE.y1 + 4, 1660, 14), C.night, 0.14);
  p.fill(tape, PAPER, { w: 18, angle: 4, p: 1, under: 0.95 });
  p.clip(tape, () => {
    // the paper curls a little: lit along the top, rounding into shade at the foot
    p.glaze(rect(-830, TAPE.y0, 1660, 40), C.ivory, 0.5);
    p.glaze(rect(-830, TAPE.y1 - 52, 1660, 52), shade(PAPER, -0.22), 0.4);
    p.glaze(rect(-830, TAPE.y1 - 18, 1660, 18), C.umber, 0.16);
  });
  // a row of sprocket holes punched along each edge, as on teleprinter tape
  for (let x = -810; x < 830; x += 36) {
    if (Math.abs(x - P.x) < CW + 10) continue;
    for (const yy of [TAPE.y0 + 26, TAPE.y1 - 26]) {
      p.fill(circle(x, yy, 6, 10), shade(C.cream, -0.5), { w: 2, p: 1, passes: 1 });
      p.pen(arc(x, yy, 6, 6, Math.PI * 0.1, Math.PI * 0.9, 6), { ink: C.ivory, w: 1.2, p: 0.6, dots: false });
    }
  }
  // the work done in each cell: an old symbol rubbed out under the new one, the
  // state the machine was in when it passed, a cell number in the corner
  const notes: Array<[number, string, string, string]> = [[-632, '0', 'q₁', '−2'], [-316, '1', 'q₂', '−1'], [316, '0', 'q₄', '+1'], [632, '1', 'q₃', '+2']];
  for (const [x, old, q, n] of notes) {
    p.text(old, x + 46, P.y - 6, { size: 170, ink: shade(PAPER, -0.12), rot: 0.06 });
    p.glaze(ellipse(x + 46, P.y - 10, 70, 90, 20, 0.3), PAPER, 0.55);
    p.text(q, x + 110, TAPE.y1 - 64, { size: 30, ink: 'blue', rot: -0.05 });
    p.text(n, x - 126, TAPE.y0 + 58, { size: 22, ink: 'sepia' });
    p.pen([[x - 120, TAPE.y1 - 58], [x - 72, TAPE.y1 - 62]], { ink: 'blue', w: 1.6, p: 0.7, dots: false });
    p.pen([[x - 84, TAPE.y1 - 70], [x - 70, TAPE.y1 - 62], [x - 86, TAPE.y1 - 54]], { ink: 'blue', w: 1.6, p: 0.7, dots: false });
  }
  for (const yy of [TAPE.y0 + 4, TAPE.y1 - 4]) p.pen([[-830, yy], [830, yy]], { ink: 'sepia', w: 2.2, p: 0.8, dots: false });
  for (const x of [-790, -474, 474, 790]) p.pen([[x, TAPE.y0], [x, TAPE.y1]], { ink: 'sepia', w: 2.4, p: 0.8, dots: false });
  const symbols: Array<[number, string]> = [[-632, '1'], [-316, '0'], [316, '1'], [632, '0']];
  for (const [x, s] of symbols) p.text(s, x, P.y + 8, { size: 230, ink: 'dark', rot: (R() - 0.5) * 0.08 });
  for (const x of [-632, -316, 316, 632]) {
    p.spot(x - 120, TAPE.y0 + 18, 7, C.red);
    p.spot(x + 120, TAPE.y0 + 18, 7, C.red);
  }
  for (let i = 0; i < 14; i++) p.glaze(ellipse(-800 + R() * 1600, TAPE.y0 + R() * (TAPE.y1 - TAPE.y0), 40 + R() * 60, 10, 10, R() * 0.3), C.wheat, 0.18);

  // the radiator, and the mug Turing chained to it
  radiator(p, 440, 176, 240, 80);
  // the mug stands on the radiator; a chain runs from its handle to a padlock on a pipe
  mug(p, 490, 96, 40, 36, C.ivory, C.cocoa);
  const links: Pt[] = [];
  for (let i = 0; i < 9; i++) links.push([528 + i * 11, 84 + Math.sin(i * 0.55) * 7 + i * 1.5]);
  links.forEach(([lx, ly], i) => p.pen(ellipse(lx, ly, i % 2 ? 2 : 6, 4, 8), { ink: C.slate, w: 1.8, p: 0.85, dots: false, closed: true, wobble: 0 }));
  padlock(p, 632, 106, 18);

  // two enamel lamps hanging from the rail, swaying a little
  for (const [i, x] of [[0, -560], [1, 560]] as Array<[number, number]>) {
    p.layer(`lamp${i}`, { anim: { pivot: [x, -440], rot: [0.04, 3 + i * 0.7, i] } });
    p.pen([[x, -440], [x, -380]], { ink: 'dark', w: 2, p: 0.8, dots: false, wobble: 0 });
    const shadeShape: Pt[] = [[x - 18, -384], [x + 18, -384], [x + 54, -336], [x - 54, -336]];
    p.with({ glow: 0.8 }, () => {
      p.light(x, -320, 140, C.lemon, 0.28);
      p.spot(x, -332, 16, C.lemon);
    });
    p.fill(shadeShape, C.forest, { w: 5, p: 1, passes: 1 });
    p.outline(shadeShape, { w: 1.6, p: 0.85 });
  }
  p.layer('main');

  // 60fps Bombe spinning drums Rig + 12fps stepping Turing machine tape
  const { rig: bombeRig } = p.puppet('bombe-drums', { rho: 0.92 });
  const drums = [
    { name: 'd0', x: -420, y: -140, c: C.red, sp: 1.9 },
    { name: 'd1', x: -330, y: -140, c: C.cobalt, sp: 0.65 },
    { name: 'd2', x: -240, y: -140, c: C.marigold, sp: 0.25 },
  ];
  for (const d of drums) {
    bombeRig.bone(d.name, { at: [d.x, d.y] });
    p.bind(bombeRig.rigid(d.name), () => {
      p.compass(d.x, d.y, 32, { ink: d.c, w: 3.5, tool: 'liner' });
      p.liner([[d.x, d.y - 26], [d.x, d.y + 26]], d.c, { w: 2.4 });
      p.liner([[d.x - 26, d.y], [d.x + 26, d.y]], 'dark', { w: 1.8 });
    });
  }
  p.tick((t) => {
    for (const d of drums) bombeRig.set(d.name, { rot: t * d.sp });
  });
  p.live('turing-tape-live', { rho: 1 }, (lp, t) => {
    const step = Math.floor(t * 2.2);
    const shift = ((t * 2.2) % 1) < 0.2 ? (((t * 2.2) % 1) / 0.2) * 34 : 34;
    const baseY = 345;
    for (let i = -3; i <= 3; i++) {
      const cx = i * 34 - shift + 17;
      const cell = rect(cx - 17, baseY - 16, 34, 32);
      lp.liner(cell, 'sepia', { w: 1.3, closed: true, hand: 0.15, boil: 0.3 });
      const bit = ((i + step + 100) % 3 === 0) ? '1' : '0';
      if (bit === '1') lp.liner([[cx, baseY - 9], [cx, baseY + 9]], 'blue', { w: 2.2, hand: 0.15, boil: 0.3 });
      else lp.compass(cx, baseY, 7, { ink: 'blue', w: 2.0, tool: 'liner', boil: 0.3 });
    }
    // q3 read/write head pointer
    lp.gel([[0, baseY - 32], [-7, baseY - 18], [7, baseY - 18], [0, baseY - 32]], C.red, { w: 2.0, hand: 0.12, boil: 0.25 });
  });

  // ---------------------------------------------------------------- the way in: the cell under the head
  p.portal();
  p.layer('veil', { veil: true });
  p.fill(offset(CELL, 8), PAPER, { w: 18, angle: 4, p: 1, under: 0.95 });
  p.text('1', P.x, P.y + 8, { size: 250, ink: 'dark' });
  for (let i = 0; i < 4; i++) p.glaze(ellipse(P.x + (R() - 0.5) * 220, P.y + (R() - 0.5) * 260, 50, 12, 10, R() * 0.3), C.wheat, 0.2);

  p.layer('rim');
  for (const yy of [TAPE.y0, TAPE.y1]) p.wax([[P.x - CW - 30, yy], [P.x + CW + 30, yy]], C.cocoa, { w: 8, p: 0.9, hand: 0.2 });
  for (const x of [P.x - CW, P.x + CW]) p.wax([[x, TAPE.y0 - 6], [x, TAPE.y1 + 6]], C.charcoal, { w: 9, p: 0.9, hand: 0.2 });

  // the reading head, riding the rail
  p.layer('head', { anim: { pivot: [0, -440], move: [5, 0, 3.2, 0] } });
  const carriage = rect(-60, -456, 120, 32);
  p.fill(carriage, C.slate, { w: 5, p: 1, passes: 1 });
  p.outline(carriage, { w: 1.6, p: 0.8 });
  for (const x of [-36, 36]) {
    p.fill(circle(x, -452, 14, 14), C.charcoal, { w: 3, p: 1, passes: 1 });
    p.spot(x, -452, 4, C.ash);
  }
  const headBox = rect(-96, -424, 192, 118);
  p.fill(headBox, C.bronze, { w: 7, p: 1, angle: 80 });
  p.outline(headBox, { w: 2, p: 0.85 });
  for (const [x, y] of [[-84, -412], [84, -412], [-84, -318], [84, -318]] as Pt[]) p.spot(x, y, 4, C.brass);
  const label = rect(-56, -406, 112, 64);
  p.fill(label, C.charcoal, { w: 4, p: 1, passes: 1 });
  p.with({ glow: 0.8 }, () => {
    p.light(0, -374, 70, C.lemon, 0.35);
    p.text('q₃', 0, -374, { size: 58, ink: C.lemon });
  });
  const tip: Pt[] = [[-40, -306], [40, -306], [0, -256]];
  p.fill(tip, C.brass, { w: 4, p: 1, passes: 1 });
  p.outline(tip, { w: 1.8, p: 0.85 });

  // ---------------------------------------------------------------- the Bombe and the people at work
  workshop(p, ID);
  p.layer('near', { rho: 1.2 });
  const cab = rect(-860, -170, 520, 680);
  p.fill(cab, C.charcoal, { w: 12, angle: 88, p: 1 });
  p.outline(cab, { w: 2.4, p: 0.85 });
  const lip = rect(-860, -190, 540, 26);
  p.fill(lip, C.slate, { w: 5, p: 1, passes: 1 });
  p.outline(lip, { w: 1.6, p: 0.8 });
  for (let k = 0; k < 7; k++) p.pen([[-850, 400 + k * 8], [-360, 400 + k * 8]], { ink: k % 2 ? C.red : C.lemon, w: 2, p: 0.6, dots: false });
  for (let i = 0; i < 6; i++) {
    const x0 = -820 + i * 80;
    p.wax(smooth([[x0, 470], [x0 + 30, 520], [x0 + 70, 480]], false, 2), C.red, { w: 6, p: 1, hand: 0.4 });
  }
  const DR = 50;
  const cols = [-780, -664, -548, -432];
  const rows = [-90, 36, 162, 288];
  const colors = [C.red, C.lemon, C.ivory, C.cerulean, C.leaf, C.tangerine];
  rows.forEach((y, ri) => {
    cols.forEach((x, ci) => {
      p.layer(`drum${ri}${ci}`, { rho: 1.2, anim: { pivot: [x, y], spin: [1.6, -0.6, 0.25, -0.08][ri] * (ci % 2 ? 1 : 1.15) } });
      drum(p, x, y, DR, colors[(ri * 2 + ci) % colors.length]);
    });
  });

  // a Wren checks the drums
  p.layer('near');
  p.glaze(ellipse(-255, 518, 80, 14, 20), C.indigo, 0.16);
  p.glaze(ellipse(-255, 516, 52, 8, 16), C.umber, 0.18);
  draw_actor(p, 'wren', -255, 520, 430);
  p.layer('near');
  // Alan Turing, notebook in hand, at the tape
  p.glaze(ellipse(305, 516, 86, 15, 22), C.indigo, 0.16);
  p.glaze(ellipse(305, 514, 56, 9, 18), C.umber, 0.18);
  draw_actor(p, 'turing', 305, 518, 460);
  p.layer('near');
  // his bicycle against the radiator
  const bx = 640;
  for (const wx of [bx - 100, bx + 120]) {
    p.pen(circle(wx, 420, 92, 40), { ink: 'dark', w: 4, p: 0.9, dots: false, closed: true });
    p.pen(circle(wx, 420, 84, 40), { ink: C.ash, w: 2, p: 0.6, dots: false, closed: true });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      p.pen([[wx, 420], [wx + Math.cos(a) * 84, 420 + Math.sin(a) * 84]], { ink: C.ash, w: 1, p: 0.5, dots: false, wobble: 0 });
    }
  }
  const frame: Pt[] = [[bx - 100, 420], [bx - 10, 420], [bx + 60, 300], [bx - 50, 300], [bx - 100, 420]];
  p.pen(frame, { ink: C.forest, w: 7, p: 1, dots: false });
  p.pen([[bx - 10, 420], [bx - 60, 280]], { ink: C.forest, w: 7, p: 1, dots: false });
  p.pen([[bx + 60, 300], [bx + 120, 420]], { ink: C.forest, w: 7, p: 1, dots: false });
  p.pen([[bx + 60, 300], [bx + 50, 260], [bx + 90, 250]], { ink: 'dark', w: 5, p: 1, dots: false });
  p.fill(ellipse(bx - 64, 270, 30, 9, 10), C.cocoa, { w: 3, p: 1, passes: 1 });
  p.fill(circle(bx - 10, 420, 18, 14), C.ash, { w: 3, p: 1, passes: 1 });

  // ---------------------------------------------------------------- foreground: the desk with an Enigma and his paper
  motes(p, 'dust', { x0: -700, x1: 700, y0: -560, y1: -250 }, 30, { rho: 1.12, color: C.ivory });
  p.layer('fore', { rho: 1.4 });
  const desk = rect(-860, 600, 1720, 260);
  p.fill(desk, C.umber, { w: 14, p: 1, angle: 2 });
  p.outline(desk, { w: 2, p: 0.8 });
  p.layer('enigma', { rho: 1.4 });
  enigma(p, -380, 660, 300);
  p.layer('fore');
  book(p, 260, 640, 300, 120, { cover: C.lapis, left: ['On Computable', 'Numbers, 1936'], right: ['0 1 1 0 1', 'q₁ → q₃'], size: 20 });
  const strip: Pt[] = smooth([[-120, 720], [-20, 700], [90, 724], [170, 706]], false, 2);
  p.wax(strip, C.ivory, { w: 34, p: 1, hand: 0 });
  const bits = '0110100111';
  for (let i = 0; i < bits.length; i++) p.text(bits[i], -110 + i * 28, 712 + Math.sin(i * 0.9) * 6, { size: 22, ink: 'dark' });
  p.wax([[-230, 790], [-90, 768]], C.ochre, { w: 8, p: 1, hand: 0 });
  p.wax([[-90, 768], [-76, 766]], C.charcoal, { w: 6, p: 1, hand: 0 });
  // a sunflower head: Turing counted Fibonacci spirals in them
  sunflowerHead(p, -690, 715, 70);
  // a cup of tea, still steaming
  const saucer = ellipse(640, 760, 82, 18, 24);
  p.fill(saucer, C.ivory, { w: 4, p: 1, passes: 1 });
  p.outline(saucer, { w: 1.4, p: 0.8 });
  const cup: Pt[] = smooth([[590, 700], [690, 700], [680, 748], [650, 760], [630, 760], [600, 748]], true, 2);
  p.fill(cup, C.ivory, { w: 4, p: 1, angle: 80 });
  p.wax(smooth([[594, 716], [686, 716]], false, 1), C.cerulean, { w: 6, p: 0.9, hand: 0 });
  p.outline(cup, { w: 1.6, p: 0.85 });
  p.outline(smooth([[688, 712], [716, 716], [712, 738], [684, 740]], false, 2), { w: 1.6, p: 0.85 });
  p.fill(ellipse(640, 700, 50, 9, 18), C.cocoa, { w: 3, p: 1, passes: 1 });
  steam(p, 'tea-steam', 640, 690, 90, { rho: 1.4 });

  // the snail and the five notches that turn up in every drawing
  snail(p, -100, 150, 15, { f: 1 });
  tally(p, 250, 170, 22, { ink: C.cream });
}

export const turing: SceneDef = {
  id: ID,
  hole: CELL,
  draw,
  paper: '#e5e2d5',
  atmos: { haze: '#c7d0d6', light: [-0.52, -0.85], grade: { tint: '#7f93a3', amount: 0.1, sat: 1.02 } },
};
