import { workshop } from '../kit/scenery';
import { Pt, arc, circle, ellipse, rect, smooth, spline, thicken } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { crayonCloth, crayonSkin, skinInkOf } from '../kit/craft';
import { person } from '../kit/people';
import { steam } from '../kit/life';
import { snail, tally } from '../kit/motif';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';

const ID = 'godel';
const P = portalOf(ID);

/** The coffee in the cup, seen from above: the way through. */
const CR = 166;
const HOLE: Pt[] = circle(P.x, P.y, CR, 80);
const MARBLE = '#bfb2a2';

/** A bentwood chair seen from the front, at (x, y) on the floor. */
function thonet(p: Painter, x: number, y: number, s: number): void {
  const wood = C.cocoa;
  const o = { w: s * 0.06, p: 1, hand: 0.1 };
  p.wax([[x - s * 0.3, y], [x - s * 0.34, y - s * 0.9]], wood, o);
  p.wax([[x + s * 0.3, y], [x + s * 0.34, y - s * 0.9]], wood, o);
  p.wax(arc(x, y - s * 0.95, s * 0.34, s * 0.42, Math.PI, Math.PI * 2, 16), wood, o);
  p.wax(ellipse(x, y - s * 0.95, s * 0.2, s * 0.24, 16), wood, { ...o, w: s * 0.04 });
  p.fill(ellipse(x, y - s * 0.48, s * 0.4, s * 0.1, 18), shade(wood, 0.15), { w: 3, p: 1, passes: 1 });
  p.wax(ellipse(x, y - s * 0.2, s * 0.32, s * 0.06, 18), wood, { ...o, w: s * 0.03 });
}

/** A small marble table of the café with a newspaper reader, far off. */
function reader(p: Painter, x: number, y: number, h: number, f: 1 | -1, seed: string, coat: string): void {
  person(p, {
    x,
    y,
    h,
    pose: 'sit',
    seat: y - h * 0.22,
    facing: f,
    skin: C.skin1,
    outfit: 'suit',
    color: coat,
    trim: C.ivory,
    hair: 'short',
    hairColor: R2(seed) < 0.5 ? C.ash : C.cocoa,
    hands: { l: [x + f * h * 0.24, y - h * 0.55], r: [x + f * h * 0.3, y - h * 0.48] },
    still: true,
    seed,
  });
  // the newspaper held open in front of the face
  const nx = x + f * h * 0.3;
  const ny = y - h * 0.66;
  const paper: Pt[] = [[nx - h * 0.18, ny - h * 0.2], [nx + h * 0.18, ny - h * 0.22], [nx + h * 0.2, ny + h * 0.16], [nx - h * 0.16, ny + h * 0.18]];
  p.fill(paper, C.ivory, { w: 3, p: 1, passes: 1 });
  for (let k = 0; k < 5; k++) p.pen([[nx - h * 0.12, ny - h * 0.12 + k * h * 0.06], [nx + h * 0.12, ny - h * 0.13 + k * h * 0.06]], { ink: C.ash, w: 1, p: 0.6, dots: false });
  p.outline(paper, { w: 1.2, p: 0.8 });
}

/** Seen from straight above, a thing on the table casts its own outline, pushed away from the window. */
function drop(p: Painter, shape: Pt[], dx: number, dy: number): void {
  p.glaze(shape.map(([x, y]) => [x + dx, y + dy] as Pt), C.umber, 0.3);
  p.glaze(shape.map(([x, y]) => [x + dx * 1.8, y + dy * 1.8] as Pt), C.indigo, 0.1);
}

function R2(seed: string): number {
  return rng('reader', seed)();
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the café behind
  p.layer('cafe', { rho: 0.72 });
  p.fill(rect(-820, -820, 1640, 520), mix(C.cream, C.peach, 0.25), { w: 14, p: 1, angle: 80 });
  p.fill(rect(-820, -420, 1640, 420), C.umber, { w: 12, p: 1, angle: 2 });
  for (let x = -800; x < 820; x += 160) p.outline(rect(x + 12, -400, 136, 120), { ink: shade(C.umber, -0.45), w: 1.4, p: 0.7 });
  p.wax([[-820, -420], [820, -420]], C.cocoa, { w: 8, p: 1, hand: 0 });
  // tall windows full of afternoon light
  for (const wx of [-560, 0, 560]) {
    const win = [...arc(wx, -700, 110, 80, Math.PI, Math.PI * 2, 16), [wx + 110, -430], [wx - 110, -430]] as Pt[];
    p.fill(win, mix(C.ivory, C.sky, 0.25), { w: 6, p: 1, passes: 1 });
    p.light(wx, -580, 220, C.ivory, 0.35);
    p.pen([[wx, -780], [wx, -430]], { ink: C.cocoa, w: 3, p: 0.9, dots: false, wobble: 0 });
    p.pen([[wx - 110, -600], [wx + 110, -600]], { ink: C.cocoa, w: 3, p: 0.9, dots: false, wobble: 0 });
    p.outline(win, { w: 2, p: 0.85 });
  }
  // the chandelier
  p.pen([[0, -820], [0, -760]], { ink: 'dark', w: 2, p: 0.9, dots: false, wobble: 0 });
  p.with({ glow: 1 }, () => {
    for (let k = -2; k <= 2; k++) {
      p.fill(ellipse(k * 40, -740 + Math.abs(k) * 6, 10, 14, 10), C.butter, { w: 2, p: 1, passes: 1 });
      p.light(k * 40, -740, 60, C.marigold, 0.25);
    }
  });
  p.wax(arc(0, -760, 90, 24, 0, Math.PI, 14), C.brass, { w: 4, p: 1, hand: 0 });
  // chairs, and readers by the windows behind their newspapers
  for (const cx of [-320, 300, 720]) thonet(p, cx, -300, 150);
  reader(p, -560, -300, 280, 1, 'reader-a', C.charcoal);
  reader(p, 560, -300, 270, -1, 'reader-b', C.slate);
  for (const tx of [-420, 420]) {
    p.fill(ellipse(tx, -370, 60, 16, 18), C.ivory, { w: 3, p: 1, passes: 1 });
    p.wax([[tx, -360], [tx, -300]], C.charcoal, { w: 5, p: 1, hand: 0 });
  }
  // a coat stand with hats
  p.wax([[-160, -300], [-160, -620]], C.cocoa, { w: 8, p: 1, hand: 0 });
  for (const [hx, hy, c] of [[-190, -610, C.charcoal], [-130, -590, C.umber]] as const) p.fill(ellipse(hx, hy, 30, 14, 14), c, { w: 3, p: 1, passes: 1 });

  // the waiter, gliding between the tables with his tray held high
  p.layer('waiter', { rho: 0.72, anim: { pivot: [160, -300], move: [170, 0, 26, 0.2] } });
  person(p, {
    x: 160,
    y: -280,
    h: 320,
    facing: -1,
    pose: 'walk',
    skin: C.skin1,
    outfit: 'suit',
    color: C.charcoal,
    trim: C.ivory,
    hair: 'short',
    hairColor: C.charcoal,
    beard: 'moustache',
    beardColor: C.charcoal,
    hands: { l: [110, -540], r: [200, -420] },
    still: true,
    seed: 'waiter',
  });
  p.fill(ellipse(110, -548, 60, 10, 16), C.ash, { w: 3, p: 1, passes: 1 });
  p.fill(rect(90, -580, 18, 30), C.ivory, { w: 2, p: 1, passes: 1 });
  p.fill(rect(120, -574, 14, 24), mix(C.sky, C.ivory, 0.5), { w: 2, p: 1, passes: 1 });
  p.wax([[150, -480], [150, -370]], C.ivory, { w: 26, p: 1, hand: 0 });

  // ---------------------------------------------------------------- the marble table, from above
  p.layer('main');
  const top = ellipse(0, 300, 900, 700, 90);
  // a grey-rose marble, darker than the china on it so the cup, the papers and
  // the sugar bowl stand out; the window light pools on the far left of it
  p.fill(top, MARBLE, { w: 16, p: 1, angle: 20, len: 150 });
  p.clip(top, () => {
    p.glaze(ellipse(-300, 40, 640, 420, 40), C.ivory, 0.3);
    p.glaze(ellipse(-420, -60, 320, 220, 32), C.white, 0.22);
    p.glaze(ellipse(520, 620, 640, 360, 40), C.umber, 0.16);
    // veins wandering across the stone, dark ones and a few pale ones
    for (let k = 0; k < 14; k++) {
      const x0 = -800 + R() * 1600;
      const y0 = -300 + R() * 800;
      const pts: Pt[] = [[x0, y0]];
      for (let j = 0; j < 6; j++) pts.push([pts[j][0] + 70 + R() * 90, pts[j][1] + (R() - 0.5) * 130]);
      const pale = k % 3 === 0;
      p.pen(spline(pts, 5), { ink: pale ? mix(C.ivory, MARBLE, 0.25) : shade(MARBLE, -0.3), w: pale ? 2.4 : 1.2 + R() * 1.4, p: 0.55, dots: false });
      if (!pale) p.pen(spline(pts.map(([x, y]) => [x + 6, y + 9] as Pt), 5), { ink: shade(MARBLE, -0.16), w: 0.9, p: 0.4, dots: false });
    }
  });
  p.wax([...top.slice(20, 71)], C.brass, { w: 12, p: 1, hand: 0 });
  p.pen(top.slice(20, 71), { w: 1.8, p: 0.8, dots: false });

  // the sugar bowl, its lid and knob
  const sx = -440;
  const sy = -110;
  drop(p, circle(sx, sy, 76, 32), 14, 16);
  const bowl = circle(sx, sy, 76, 32);
  p.fill(bowl, C.ivory, { w: 4, p: 1, passes: 1, under: 0.9 });
  p.pen([...circle(sx, sy, 60, 28), circle(sx, sy, 60, 28)[0]], { ink: C.gold, w: 2, p: 0.8, dots: false });
  p.fill(circle(sx - 6, sy - 6, 16, 12), shade(C.ivory, -0.06), { w: 2, p: 1, passes: 1 });
  p.light(sx - 24, sy - 24, 40, C.white, 0.5);
  p.outline(bowl, { w: 1.6, p: 0.85 });

  // the newspaper on its wooden holder
  const nx = 470;
  const ny = -40;
  const rot = 0.32;
  const at = (u: number, v: number): Pt => [nx + u * Math.cos(rot) - v * Math.sin(rot), ny + u * Math.sin(rot) + v * Math.cos(rot)];
  const sheet: Pt[] = [at(-150, -200), at(150, -200), at(150, 200), at(-150, 200)];
  drop(p, [at(-150, -200), at(150, -200), at(150, 200), at(-150, 200)], 10, 12);
  p.fill(sheet, mix(C.ivory, C.cream, 0.5), { w: 6, p: 1, angle: 20, under: 0.9 });
  p.text('Neue Freie Presse', ...at(0, -150), { size: 26, ink: 'dark', rot, font: 'gentium' });
  p.pen([at(-130, -128), at(130, -128)], { ink: 'dark', w: 1.6, p: 0.85, dots: false });
  for (let c = 0; c < 3; c++) {
    for (let k = 0; k < 14; k++) {
      const u0 = -130 + c * 90;
      const v = -108 + k * 20;
      p.pen([at(u0, v), at(u0 + 76 - (k % 4 === 3 ? 30 : 0), v)], { ink: C.slate, w: 2.6, p: 0.85, dots: false });
    }
  }
  p.outline(sheet, { w: 1.4, p: 0.8 });
  const holder: Pt[] = [at(-170, -214), at(170, -214), at(170, -196), at(-170, -196)];
  p.fill(holder, C.umber, { w: 4, p: 1, passes: 1 });
  p.fill([at(170, -216), at(250, -216), at(256, -194), at(170, -194)], C.umber, { w: 4, p: 1, passes: 1 });
  p.outline(holder, { w: 1.4, p: 0.85 });
  tally(p, ...at(210, -205), 12, { rot: rot + Math.PI / 2, ink: C.cream });

  // the glass of water on its little silver tray
  const gx = 360;
  const gy = 330;
  const tray = ellipse(gx, gy, 130, 96, 30);
  drop(p, ellipse(gx, gy, 130, 96, 30), 12, 14);
  p.fill(tray, C.ash, { w: 5, p: 1, angle: 30, under: 0.8 });
  p.pen([...ellipse(gx, gy, 116, 84, 30), ellipse(gx, gy, 116, 84, 30)[0]], { ink: shade(C.ash, 0.35), w: 2, p: 0.8, dots: false });
  p.outline(tray, { w: 1.6, p: 0.85 });
  const glass = circle(gx + 30, gy - 10, 50, 28);
  p.fill(glass, mix(C.mist, C.ivory, 0.4), { w: 3, p: 0.9, passes: 1 });
  p.pen([...circle(gx + 30, gy - 10, 42, 24), circle(gx + 30, gy - 10, 42, 24)[0]], { ink: mix(C.sky, C.ivory, 0.2), w: 2, p: 0.8, dots: false });
  p.light(gx + 14, gy - 26, 26, C.white, 0.6);
  p.outline(glass, { ink: C.slate, w: 1.4, p: 0.8 });

  // the saucer, the spoon on it, and the cup's handle
  drop(p, circle(P.x, P.y, 280, 60), 18, 22);
  const saucer = circle(P.x, P.y, 280, 60);
  p.fill(saucer, C.ivory, { w: 8, p: 1, angle: 30, under: 0.9 });
  p.pen([...circle(P.x, P.y, 262, 56), circle(P.x, P.y, 262, 56)[0]], { ink: C.gold, w: 2.4, p: 0.85, dots: false });
  p.glaze(ellipse(P.x + 40, P.y + 40, 230, 230, 40), C.indigo, 0.06);
  p.outline(saucer, { w: 1.8, p: 0.85 });
  const spoon = smooth([[P.x - 240, P.y + 120], [P.x - 200, P.y + 104], [P.x - 120, P.y + 150], [P.x - 200, P.y + 116]], true, 1);
  p.fill(spoon, C.ash, { w: 3, p: 1, passes: 1 });
  p.fill(ellipse(P.x - 236, P.y + 118, 22, 14, 14, -0.4), C.ash, { w: 3, p: 1, passes: 1 });
  p.outline(spoon, { w: 1.2, p: 0.8 });
  const handle = smooth([[P.x + 180, P.y - 30], [P.x + 250, P.y - 34], [P.x + 262, P.y], [P.x + 250, P.y + 34], [P.x + 180, P.y + 30]], false, 2);
  p.wax(handle, C.ivory, { w: 22, p: 1, hand: 0.1 });
  p.pen(handle, { w: 1.6, p: 0.85, dots: false });
  // the cup's outer wall, seen from above as a ring
  const wall = circle(P.x, P.y, CR + 26, 64);
  p.fill(wall, C.ivory, { w: 6, p: 1, passes: 1, under: 0.9 });
  p.light(P.x - 80, P.y - 100, 120, C.white, 0.5);
  p.outline(wall, { w: 1.8, p: 0.85 });
  snail(p, -150, 380, 15, { f: 1 });

  // ---------------------------------------------------------------- the way in
  p.portal();
  p.layer('veil', { veil: true });
  const foam = offset(HOLE, 8);
  p.fill(foam, '#7b3923', { w: 10, p: 1, angle: 0, cross: true });
  p.clip(foam, () => {
    p.fill(ellipse(P.x + 30, P.y + 30, CR * 0.9, CR * 0.9, 40), '#a75c32', { w: 8, p: 0.6, passes: 1 });
    // the milk poured in a swirl through the coffee
    const sw: Pt[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const a = t * TAU * 2.2;
      const r = CR * 0.85 * (1 - t);
      sw.push([P.x + Math.cos(a) * r, P.y + Math.sin(a) * r]);
    }
    p.wax(sw, mix(C.ivory, C.sand, 0.2), { w: 18, p: 0.9, hand: 0.2 });
    for (let k = 0; k < 40; k++) p.spot(P.x + (R() - 0.5) * CR * 1.6, P.y + (R() - 0.5) * CR * 1.6, 1.6 + R() * 2, C.cocoa, 0.5);
    p.light(P.x - 50, P.y - 60, CR * 0.7, C.white, 0.3);
  });
  p.layer('rim');
  p.wax([...HOLE, HOLE[0]], C.ivory, { w: 16, p: 1, hand: 0 });
  p.pen([...circle(P.x, P.y, CR + 8, 64), circle(P.x, P.y, CR + 8, 64)[0]], { ink: C.gold, w: 2.4, p: 0.85, dots: false });
  p.pen([...offset(HOLE, -2), offset(HOLE, -2)[0]], { w: 1.4, p: 0.7, dots: false });
  steam(p, 'melange', P.x - 20, P.y - 40, 220, { color: C.ivory, rho: 1.1 });

  // ---------------------------------------------------------------- Gödel's notebook and his hand
  workshop(p, ID);
  p.layer('near', { rho: 1.2 });
  const bx = -416;
  const by = 258;
  const br = -0.12;
  const bt = (u: number, v: number): Pt => [bx + u * Math.cos(br) - v * Math.sin(br), by + u * Math.sin(br) + v * Math.cos(br)];
  drop(p, [bt(-210, -140), bt(210, -140), bt(210, 140), bt(-210, 140)], 10, 12);
  const book: Pt[] = [bt(-210, -140), bt(210, -140), bt(210, 140), bt(-210, 140)];
  p.fill(book, C.ivory, { w: 5, p: 1, angle: 4, under: 0.9 });
  for (let k = 0; k < 11; k++) p.pen([bt(-196, -80 + k * 20), bt(196, -80 + k * 20)], { ink: mix(C.sky, C.ivory, 0.3), w: 1, p: 0.6, dots: false });
  p.pen([bt(0, -140), bt(0, 140)], { ink: C.ash, w: 1.6, p: 0.7, dots: false });
  p.outline(book, { w: 1.6, p: 0.85 });
  p.text('Über formal', ...bt(105, -104), { size: 21, ink: 'dark', rot: br });
  p.text('unentscheidbare', ...bt(105, -80), { size: 21, ink: 'dark', rot: br });
  p.text('Sätze', ...bt(105, -56), { size: 21, ink: 'dark', rot: br });
  p.text('17 Gen r', ...bt(105, -14), { size: 26, ink: C.red, rot: br });
  for (let k = 0; k < 6; k++) p.pen([bt(-180, -84 + k * 22), bt(-30 - (k % 3) * 24, -86 + k * 22)], { ink: 'dark', w: 2.4, p: 0.85, dots: false, wobble: 0.3 });
  // his round glasses, folded on the page edge
  for (const dx of [-14, 14]) p.pen([...circle(...bt(-110 + dx * 1.6, 96), 18, 16), circle(...bt(-110 + dx * 1.6, 96), 18, 16)[0]], { ink: 'dark', w: 2, p: 0.9, dots: false });
  // the sleeve and hand coming in from below, a pencil in it
  const { rig } = p.puppet('hand', { rho: 1.2, anim: { pivot: [-560, 820], group: 'hand' } });
  const wrist = rig.bone('wrist', { at: [-381, 355] });
  p.hot('hand', ellipse(-340, 312, 94, 64));

  const sleeve: Pt[] = smooth(
    [
      [-718, 860],
      [-556, 860],
      [-332, 392],
      [-418, 346],
    ],
    true,
    1
  );
  crayonCloth(p, sleeve, C.charcoal, 1.35, { edge: 1.8, angle: 58, maxRows: 18, seed: 'gdlslv' });
  p.clip(sleeve, () => {
    p.hatch(sleeve, {
      tool: 'pencil',
      ink: shade(C.charcoal, 0.22),
      angle: 142,
      gap: 9,
      w: 1.3,
      p: 0.35,
    });
  });
  // crisp French shirt cuff & brass cufflink emerging from suit sleeve
  const cuff: Pt[] = smooth(
    [
      [-342, 398],
      [-424, 352],
      [-406, 326],
      [-330, 372],
    ],
    true,
    1
  );
  crayonCloth(p, cuff, C.ivory, 1.15, { edge: 1.5, maxRows: 8, hatch: false, seed: 'gdlcuff' });
  const link = ellipse(-354, 375, 5.5, 4, 12, 0.5);
  p.scribble(link, { color: C.brass, w: 2.2, p: 0.95, maxRows: 4 });
  p.outline(link, { ink: C.umber, w: 1.2, p: 0.85 });

  p.bind(rig.rigid(wrist), () => {
    const skin = C.skin1;
    const sInk = skinInkOf(skin);

    // soft cast shadow of the writing hand & pencil onto the open notebook page
    p.scribble(
      smooth(
        [
          [-394, 366],
          [-326, 326],
          [-264, 252],
          [-298, 354],
          [-356, 384],
        ],
        true,
        1
      ),
      { color: C.umber, w: 7, p: 0.3, alpha: 0.22, angle: 18, maxRows: 8 }
    );

    // 1. tucked pinky & ring fingers resting on paper + middle finger supporting pencil from underneath
    const ringFinger = smooth(thicken([[-362, 360], [-334, 356], [-314, 344]], [18, 16, 13]), true, 1);
    crayonSkin(p, ringFinger, shade(skin, -0.1), 1.05, { edge: 1.45, maxRows: 7, seed: 'gdlrf' });
    const midFinger = smooth(thicken([[-356, 344], [-324, 334], [-299, 316]], [19, 17, 13.5]), true, 1);
    crayonSkin(p, midFinger, shade(skin, -0.05), 1.05, { edge: 1.5, maxRows: 8, seed: 'gdlmf' });

    // 2. sculpted dorsum / back of hand
    const dorsum = smooth(
      [
        [-406, 334],
        [-374, 304],
        [-334, 300],
        [-316, 320],
        [-336, 364],
        [-380, 372],
      ],
      true,
      2
    );
    crayonSkin(p, dorsum, skin, 1.15, { edge: 1.65, maxRows: 12, seed: 'gdldor' });
    p.pencil([[-384, 332], [-348, 314]], sInk, { w: 1.15, p: 0.42, hand: 0.2 });
    p.pencil([[-376, 346], [-340, 330]], sInk, { w: 1.1, p: 0.38, hand: 0.2 });

    // 3. hexagonal yellow drafting pencil passing UNDER index finger & thumb and OVER middle finger
    // sharpened cedar wood cone + graphite lead tip at exact [-266, 248]
    const cone: Pt[] = [
      [-287, 266],
      [-266, 248],
      [-279, 274],
    ];
    p.scribble(cone, { color: '#dfc092', w: 2.6, p: 0.95, maxRows: 5 });
    p.outline(cone, { ink: '#705132', w: 1.2, p: 0.8 });
    p.wax([[-272, 254], [-266, 248]], C.charcoal, { w: 3.6, p: 0.98, hand: 0.04 });

    // hexagonal painted shaft (two lit facets) + brass ferrule + coral eraser
    p.wax([[-398, 396], [-283, 270]], shade(C.marigold, -0.14), { w: 9.2, p: 0.96, hand: 0.05 });
    p.wax([[-400, 394], [-285, 268]], C.marigold, { w: 6.2, p: 0.96, hand: 0.05 });
    p.pencil([[-397, 392], [-286, 269]], C.butter, { w: 2.0, p: 0.8, hand: 0.06 });
    p.liner([[-402, 392], [-286, 266]], '#6b4718', { w: 1.2, p: 0.78, hand: 0.06 });
    p.liner([[-395, 399], [-280, 273]], '#6b4718', { w: 1.2, p: 0.78, hand: 0.06 });

    // ribbed brass ferrule & pink rubber eraser at tail end
    p.wax([[-396, 394], [-405, 404]], C.brass, { w: 9.4, p: 0.96, hand: 0.04 });
    p.liner([[-399, 397], [-394, 401]], C.umber, { w: 1.1, p: 0.8 });
    p.wax([[-405, 404], [-413, 413]], C.coral, { w: 9.0, p: 0.95, hand: 0.06 });
    p.outline(thicken([[-404, 403], [-413, 413]], [9.2, 8.6]), { ink: shade(C.coral, -0.48), w: 1.15, p: 0.8 });

    // 4. articulated index finger arching over shaft + opposable thumb pinching from below
    const indexFinger = smooth(
      thicken(
        [
          [-368, 310],
          [-332, 298],
          [-300, 299],
        ],
        [20, 17, 13.5]
      ),
      true,
      1
    );
    crayonSkin(p, indexFinger, skin, 1.08, { edge: 1.55, maxRows: 8, seed: 'gdlidx' });
    // fingernail & knuckle warmth on index finger
    p.scribble(ellipse(-333, 300, 7, 4.5, 10), { color: C.coral, w: 2, p: 0.4, alpha: 0.38, maxRows: 4 });
    p.pen([[-304, 295], [-296, 297], [-298, 303]], { ink: mix(skin, C.ivory, 0.45), w: 1.4, p: 0.75, dots: false });

    const thumb = smooth(
      thicken(
        [
          [-382, 352],
          [-348, 344],
          [-318, 323],
        ],
        [22, 18.5, 14.5]
      ),
      true,
      1
    );
    crayonSkin(p, thumb, skin, 1.08, { edge: 1.55, maxRows: 8, seed: 'gdlthm' });
    p.scribble(ellipse(-348, 344, 7, 5, 10), { color: C.coral, w: 2, p: 0.38, alpha: 0.36, maxRows: 4 });
    p.pen([[-334, 305], [-329, 311]], { ink: sInk, w: 1.05, p: 0.55, dots: false });
  });
  rig.solve();
  p.live('pencil-line', { rho: 1.2 }, (lp) => {
    const tip = rig.point(wrist, [-266, 248]);
    const trail: Pt[] = [];
    for (let k = 0; k < 14; k++) {
      trail.push([-351 + k * 5, 260 + Math.sin(k * 1.6) * 4 - k * 0.55]);
    }
    lp.pencil([...trail, tip], C.charcoal, { w: 3, p: 1, hand: 0.3 });
  });
  p.tick((t, env) => {
    const beat = Math.sin(t * 8);
    rig.set(wrist, {
      tx: 8 * Math.sin(t * 1.6), ty: 3 * beat,
      rot: 0.045 * beat + 0.21 * Math.sin(Math.PI * env.poked('hand')),
    });
  });
}

export const godel: SceneDef = {
  id: ID,
  hole: HOLE,
  draw,
  paper: '#f0e4cc',
  atmos: { haze: '#e6dac2', light: [-0.75, -0.66], grade: { tint: '#c49664', amount: 0.09, sat: 1.02 } },
};
