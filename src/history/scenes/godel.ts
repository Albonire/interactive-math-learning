import { workshop } from '../kit/scenery';
import { Pt, arc, circle, ellipse, rect, smooth, spline, thicken } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { crayonCloth, crayonSkin, skinInkOf } from '../kit/craft';
import { waxPanel } from '../kit/props';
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
  p.flat(shape.map(([x, y]) => [x + dx * 1.8, y + dy * 1.8] as Pt), mix(C.indigo, C.umber, 0.5), 0.1);
  p.flat(shape.map(([x, y]) => [x + dx, y + dy] as Pt), shade(C.umber, -0.1), 0.26);
}

/** Where the rule between newspaper column c-1 and column c runs. */
function u0Rule(c: number): number {
  return -130 + c * 90 - 7;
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
  // laid thick, so the stone reads as polished marble and not as paper showing through
  p.fill(top, MARBLE, { w: 16, p: 1, angle: 20, len: 150, under: 0.8, lit: 0 });
  p.clip(top, () => {
    p.glaze(ellipse(-300, 40, 640, 420, 40), C.ivory, 0.13);
    p.glaze(ellipse(-420, -60, 320, 220, 32), C.white, 0.09);
    p.glaze(ellipse(520, 620, 640, 360, 40), C.umber, 0.16);
    // veins wandering across the stone, dark ones and a few pale ones
    for (let k = 0; k < 14; k++) {
      const x0 = -800 + R() * 1600;
      const y0 = -300 + R() * 800;
      const pts: Pt[] = [[x0, y0]];
      for (let j = 0; j < 6; j++) pts.push([pts[j][0] + 70 + R() * 90, pts[j][1] + (R() - 0.5) * 130]);
      const pale = k % 3 === 0;
      p.pen(spline(pts, 5), { ink: pale ? mix(C.ivory, MARBLE, 0.25) : shade(MARBLE, -0.36), w: pale ? 2.4 : 1.2 + R() * 1.4, p: 0.7, dots: false });
      if (!pale) p.pen(spline(pts.map(([x, y]) => [x + 6, y + 9] as Pt), 5), { ink: shade(MARBLE, -0.2), w: 0.9, p: 0.5, dots: false });
      // a soft cloud of colour along the darker veins, as marble has
      if (!pale && k % 2 === 0) p.glaze(thicken(spline(pts, 5), 18), shade(MARBLE, -0.12), 0.22);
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
  const NEWS = mix(C.cream, C.sand, 0.22);
  p.fill(sheet, NEWS, { w: 6, p: 1, angle: 20, under: 0.9 });
  p.text('Neue Freie Presse', ...at(0, -158), { size: 26, ink: 'dark', rot, font: 'gentium' });
  // the masthead's double rule and the dateline between
  p.pen([at(-136, -138), at(136, -138)], { ink: 'dark', w: 1.8, p: 0.85, dots: false });
  p.text('Wien, 1931', ...at(-96, -128), { size: 9, ink: C.slate, rot, font: 'gentium' });
  p.pen([at(-136, -120), at(136, -120)], { ink: 'dark', w: 1.1, p: 0.8, dots: false });
  // a headline across the first two columns, a picture in the third, text below
  p.pen([at(-130, -104), at(36, -104)], { ink: C.charcoal, w: 5, p: 0.9, dots: false });
  p.pen([at(-130, -90), at(10, -90)], { ink: C.charcoal, w: 5, p: 0.9, dots: false });
  const pic: Pt[] = [at(52, -108), at(130, -108), at(130, -44), at(52, -44)];
  p.fill(pic, mix(C.ash, NEWS, 0.35), { w: 3, p: 1, passes: 1 });
  p.clip(pic, () => {
    // a halftone photograph: a dome against the sky, dots coarse in the newsprint
    p.fill([at(62, -44), at(70, -70), at(91, -84), at(112, -70), at(120, -44)], shade(C.ash, -0.35), { w: 3, p: 1, passes: 1 });
    for (let k = 0; k < 30; k++) p.spot(...at(54 + (k % 6) * 14, -104 + Math.floor(k / 6) * 12), 1.3, shade(C.ash, -0.2), 0.5);
  });
  p.outline(pic, { ink: C.charcoal, w: 1.1, p: 0.8 });
  for (let c = 0; c < 3; c++) {
    for (let k = 0; k < 13; k++) {
      const u0 = -130 + c * 90;
      const v = -70 + k * 19 + (c === 2 ? 10 : 0);
      if (c === 2 && v < -34) continue;
      // a paragraph ends short, and a sub-head sits in the middle column
      const sub = c === 1 && k === 6;
      p.pen([at(u0, v), at(u0 + 76 - (k % 4 === 3 ? 30 : 0) - (sub ? 20 : 0), v)], { ink: sub ? C.charcoal : C.slate, w: sub ? 3.4 : 2.2, p: 0.85, dots: false });
    }
    if (c > 0) p.pen([at(u0Rule(c), -76), at(u0Rule(c), 180)], { ink: mix(C.slate, NEWS, 0.4), w: 1, p: 0.6, dots: false });
  }
  // the fold across the middle: a crease, a little shade below it
  p.glaze([at(-150, 6), at(150, 6), at(150, 30), at(-150, 30)], C.umber, 0.1);
  p.pen([at(-150, 4), at(150, 4)], { ink: shade(NEWS, -0.25), w: 1.2, p: 0.6, dots: false });
  p.pen([at(-150, 1), at(150, 1)], { ink: C.ivory, w: 1.4, p: 0.6, dots: false });
  p.outline(sheet, { w: 1.4, p: 0.8 });
  const holder: Pt[] = [at(-170, -214), at(170, -214), at(170, -196), at(-170, -196)];
  p.fill(holder, C.umber, { w: 4, p: 1, passes: 1 });
  p.fill([at(170, -216), at(250, -216), at(256, -194), at(170, -194)], C.umber, { w: 4, p: 1, passes: 1 });
  p.outline(holder, { w: 1.4, p: 0.85 });
  tally(p, ...at(210, -205), 12, { rot: rot + Math.PI / 2, ink: C.cream });

  // the glass of water on its little silver tray, as a Viennese café brings it with the
  // coffee: a polished oval with a raised rim, and a tumbler seen from above, the
  // window light caught on its rim and focused through the water into a bright spot
  // in the middle of its shadow
  const gx = 360;
  const gy = 330;
  const tray = ellipse(gx, gy, 130, 96, 36);
  const SILVER = mix(C.ash, C.mist, 0.35);
  drop(p, ellipse(gx, gy, 130, 96, 36), 12, 14);
  p.fill(tray, SILVER, { w: 5, p: 1, angle: 30, under: 0.85 });
  p.clip(tray, () => {
    // the bowl of the tray dips a little: cooler toward the far side, a sheen across it
    p.glaze(ellipse(gx + 26, gy + 22, 104, 74, 28), shade(SILVER, -0.26), 0.36);
    p.glaze([[gx - 140, gy + 10], [gx - 40, gy - 110], [gx - 6, gy - 110], [gx - 106, gy + 10]], C.white, 0.32);
    p.glaze([[gx - 70, gy + 70], [gx + 40, gy - 60], [gx + 52, gy - 60], [gx - 58, gy + 70]], C.white, 0.18);
  });
  // the raised rim: lit toward the window, dark where it turns away
  p.pen(arc(gx, gy, 116, 84, Math.PI * 0.9, Math.PI * 1.75, 22), { ink: C.white, w: 3, p: 0.8, dots: false });
  p.pen(arc(gx, gy, 116, 84, -Math.PI * 0.2, Math.PI * 0.7, 22), { ink: shade(SILVER, -0.42), w: 2.4, p: 0.75, dots: false });
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * TAU;
    p.spot(gx + Math.cos(a) * 123, gy + Math.sin(a) * 90, 1.6, shade(SILVER, -0.35), 0.7);
  }
  p.outline(tray, { w: 1.6, p: 0.85 });
  const cx = gx + 26;
  const cy = gy - 8;
  // the tumbler's shadow on the tray, thrown away from the window, with the caustic in it
  p.glaze(circle(cx + 24, cy + 22, 56, 30), C.indigo, 0.3);
  p.glaze(circle(cx + 28, cy + 26, 42, 24), C.night, 0.16);
  p.with({ glow: 0.8 }, () => {
    p.light(cx + 32, cy + 30, 24, C.lemon, 0.7);
    p.spot(cx + 32, cy + 30, 6, C.ivory, 0.9);
  });
  // the glass: a thick rim, the water inside it, the foot seen through the water
  const rim = circle(cx, cy, 56, 36);
  const water = circle(cx, cy, 47, 32);
  p.fill(rim, mix(C.mist, C.slate, 0.22), { w: 3, p: 0.9, passes: 1 });
  p.fill(water, mix(C.aqua, C.ivory, 0.45), { w: 3, p: 0.9, passes: 1, angle: -30 });
  p.clip(water, () => {
    p.glaze(circle(cx + 10, cy + 10, 40, 28), mix(C.aqua, C.sky, 0.4), 0.22);
    p.pen([...circle(cx + 5, cy + 5, 33, 26), circle(cx + 5, cy + 5, 33, 26)[0]], { ink: mix(C.aqua, C.slate, 0.4), w: 1.6, p: 0.55, dots: false });
  });
  // a crescent of light along the near rim, a dark line along the far one, one glint
  p.pen(arc(cx, cy, 52, 52, Math.PI * 0.95, Math.PI * 1.6, 14), { ink: C.white, w: 3.4, p: 0.85, dots: false });
  p.pen(arc(cx, cy, 51, 51, Math.PI * 0.05, Math.PI * 0.6, 12), { ink: mix(C.slate, C.aqua, 0.3), w: 2, p: 0.7, dots: false });
  p.dot(cx - 22, cy - 26, 4, C.white, 0.95);
  p.dot(cx - 13, cy - 33, 2, C.white, 0.85);
  p.outline(rim, { ink: shade(C.slate, -0.25), w: 1.6, p: 0.85 });
  p.pen([...water, water[0]], { ink: mix(C.slate, C.aqua, 0.3), w: 1.3, p: 0.65, dots: false });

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
    // the coffee lightens toward the middle, where the milk went in
    p.fill(ellipse(P.x, P.y, CR * 0.93, CR * 0.93, 48), '#8f4a2a', { w: 7, p: 1, passes: 1, angle: 14, lit: 0 });
    p.fill(ellipse(P.x + 4, P.y + 4, CR * 0.72, CR * 0.72, 48), '#a75c32', { w: 7, p: 1, passes: 1, angle: -10, lit: 0 });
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
  drop(p, [bt(-220, -144), bt(220, -144), bt(222, 150), bt(-222, 150)], 10, 12);

  // 1. Viennese dark cloth hardcover boards & spine strip (waxPanel prevents any ragged loops outside the binding!)
  const coverBoard: Pt[] = [bt(-220, -143), bt(220, -143), bt(222, 150), bt(-222, 150)];
  waxPanel(p, coverBoard, '#2b3446', { maxBands: 20 });
  waxPanel(p, [bt(-9, -143), bt(9, -143), bt(9, 150), bt(-9, 150)], '#1c2230', { vertical: true });
  p.outline(coverBoard, { ink: C.night, w: 1.8, p: 0.88 });

  // 2. 3D stacked paper block along left, right, and bottom fore-edges
  const pageStack: Pt[] = [bt(-215, -138), bt(215, -138), bt(216, 145), bt(-216, 145)];
  waxPanel(p, pageStack, mix(C.ivory, C.wheat, 0.45), { maxBands: 20 });
  for (const s of [-1, 1]) {
    for (let k = 1; k <= 3; k++) {
      const yOff = 137 + k * 2.2;
      p.pen(smooth([bt(s * 3, yOff), bt(s * 105, yOff - 3.5), bt(s * 213, yOff - 0.5)], false, 1), {
        ink: 'sepia',
        w: 0.9,
        p: 0.55,
        dots: false,
      });
    }
  }
  p.outline(pageStack, { ink: 'sepia', w: 1.3, p: 0.78 });

  // 3. double-arched open notebook pages with 3D central spine gutter shadow, blue ruling, and red margin line
  for (const s of [-1, 1]) {
    const pg: Pt[] = smooth(
      [
        bt(0, -134),
        bt(s * 104, -141),
        bt(s * 208, -138),
        bt(s * 209, 138),
        bt(s * 104, 134),
        bt(0, 139),
      ],
      true,
      1
    );
    p.clip(pg, () => {
      p.fill(pg, C.ivory, { w: 5, p: 1, angle: 4, under: 0.92 });
      const g0 = s < 0 ? -24 : 0;
      p.glaze([bt(g0, -142), bt(g0 + 24, -142), bt(g0 + 24, 142), bt(g0, 142)], C.umber, 0.2);
      p.glaze([bt(s < 0 ? -9 : 0, -142), bt(s < 0 ? 0 : 9, -142), bt(s < 0 ? 0 : 9, 142), bt(s < 0 ? -9 : 0, 142)], C.umber, 0.16);
      for (let k = 0; k < 11; k++) {
        const vy = -96 + k * 20;
        p.pen(smooth([bt(s * 6, vy + 2), bt(s * 104, vy - 1.5), bt(s * 200, vy + 0.5)], false, 1), {
          ink: mix(C.sky, C.ivory, 0.34),
          w: 1,
          p: 0.62,
          dots: false,
        });
      }
      const mx = s < 0 ? -182 : 24;
      p.pen([bt(mx, -140), bt(mx, 140)], { ink: mix(C.red, C.ivory, 0.45), w: 1.05, p: 0.62, dots: false });
    });
    p.outline(pg, { ink: 'sepia', w: 1.5, p: 0.82 });
  }
  p.pen([bt(0, -135), bt(0, 140)], { ink: 'sepia', w: 1.7, p: 0.84, dots: false });

  // right page: Gödel's famous 1931 title & unprovable formula 17 Gen r
  p.text('Über formal', ...bt(112, -104), { size: 21, ink: 'dark', rot: br });
  p.text('unentscheidbare', ...bt(112, -80), { size: 21, ink: 'dark', rot: br });
  p.text('Sätze', ...bt(112, -56), { size: 21, ink: 'dark', rot: br });
  p.text('17 Gen r', ...bt(112, -14), { size: 26, ink: C.red, rot: br });
  p.text('~Bew(x)', ...bt(134, 86), { size: 19, ink: 'sepia', rot: br });

  // left page: formal logic proof lines (Principia Mathematica notation) leading down to the active pencil line
  p.text('(x) ~Dem(x, z)', ...bt(-102, -102), { size: 17, ink: 'dark', rot: br });
  for (let k = 0; k < 5; k++) {
    p.pen([bt(-174, -68 + k * 21), bt(-34 - (k % 3) * 24, -70 + k * 21)], {
      ink: 'dark',
      w: 2.2,
      p: 0.84,
      dots: false,
      wobble: 0.28,
    });
  }

  // 4. Gödel's iconic round dark-rimmed spectacles, folded neatly on the lower-left page corner
  const spX = -114;
  const spY = 95;
  p.glaze(ellipse(...bt(spX + 2, spY + 6), 52, 22, 18, br), C.umber, 0.18);
  // folded overlapping temple arms & curved ear-hooks resting behind the lenses
  p.pen(smooth([bt(spX - 42, spY - 4), bt(spX + 8, spY - 19), bt(spX + 36, spY - 12), bt(spX + 44, spY - 3)], false, 1), {
    ink: '#231c24',
    w: 2.1,
    p: 0.88,
    dots: false,
  });
  p.pen(smooth([bt(spX + 42, spY - 4), bt(spX - 6, spY - 16), bt(spX - 34, spY - 9), bt(spX - 42, spY)], false, 1), {
    ink: '#35282e',
    w: 2.0,
    p: 0.86,
    dots: false,
  });
  for (const s of [-1, 1]) {
    const lc = bt(spX + s * 23, spY);
    const lensPoly = circle(lc[0], lc[1], 18.5, 22);
    p.scribble(lensPoly, { color: '#cbe6e4', w: 3, p: 0.26, alpha: 0.22, angle: -35, maxRows: 5 });
    p.gel([bt(spX + s * 23 - 8, spY - 5), bt(spX + s * 23 - 2, spY - 11)], C.white, {
      w: 2.0,
      p: 0.92,
      alpha: 0.86,
      hand: 0.08,
    });
    p.outline(lensPoly, { ink: '#1f1922', w: 2.5, p: 0.94, dots: false });
    // tiny brass outer hinge lug
    p.wax([bt(spX + s * 41.5, spY - 2), bt(spX + s * 44.5, spY - 3)], C.brass, { w: 3.0, p: 0.95, hand: 0.04 });
  }
  // arched saddle nose bridge connecting the two round rims
  p.pen(smooth([bt(spX - 4.5, spY - 2), bt(spX, spY - 7), bt(spX + 4.5, spY - 2)], false, 1), {
    ink: '#1f1922',
    w: 2.3,
    p: 0.92,
    dots: false,
  });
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
    const nailCol = mix(skin, C.ivory, 0.48);

    // soft cast shadow of the writing hand & pencil onto the open notebook page
    p.scribble(
      smooth(
        [
          [-392, 366],
          [-328, 326],
          [-264, 251],
          [-294, 356],
          [-356, 382],
        ],
        true,
        1
      ),
      { color: C.umber, w: 7, p: 0.3, alpha: 0.22, angle: 18, maxRows: 8 }
    );

    // 1. ulnar curled pinky, ring, and middle tripod-support fingers resting beneath the right side of the hand
    const pinkyFinger = smooth(
      thicken(
        [
          [-342, 354],
          [-314, 348],
          [-326, 363],
        ],
        [15, 13.5, 11.5]
      ),
      true,
      1
    );
    crayonSkin(p, pinkyFinger, shade(skin, -0.12), 1.02, { edge: 1.4, maxRows: 6, shadow: false, seed: 'gdlpk' });

    const ringFinger = smooth(
      thicken(
        [
          [-336, 336],
          [-300, 325],
          [-312, 344],
        ],
        [17, 15, 12.5]
      ),
      true,
      1
    );
    crayonSkin(p, ringFinger, shade(skin, -0.09), 1.05, { edge: 1.45, maxRows: 7, shadow: false, seed: 'gdlrf' });

    const midFinger = smooth(
      thicken(
        [
          [-332, 316],
          [-292, 296],
          [-281, 275],
        ],
        [18.5, 16.5, 13.5]
      ),
      true,
      1
    );
    crayonSkin(p, midFinger, shade(skin, -0.05), 1.05, { edge: 1.5, maxRows: 8, seed: 'gdlmf' });

    // 2. unified right-hand silhouette (radial thumb + thumb-index web + dorsum + extended index finger, zero crossing seams!)
    const fullHand = smooth(
      [
        [-410, 333],
        [-394, 300],
        [-366, 276],
        [-326, 260],
        [-296, 258],
        [-298, 269],
        [-348, 286],
        [-334, 281],
        [-306, 269],
        [-282, 261],
        [-279, 271],
        [-308, 289],
        [-330, 303],
        [-322, 322],
        [-326, 342],
        [-336, 358],
        [-364, 372],
        [-396, 360],
      ],
      true,
      1
    );
    crayonSkin(p, fullHand, skin, 1.15, { edge: 1.65, maxRows: 13, seed: 'gdldor' });
    // subtle metacarpal tendon lines, knuckle blush, and index fingernail
    p.pencil([[-384, 338], [-344, 304]], sInk, { w: 1.15, p: 0.38, hand: 0.18 });
    p.pencil([[-372, 350], [-334, 322]], sInk, { w: 1.1, p: 0.34, hand: 0.18 });
    p.scribble(ellipse(-344, 296, 7.5, 4.8, 10), { color: C.coral, w: 2, p: 0.36, alpha: 0.34, maxRows: 4 });
    p.scribble(ellipse(-311, 278, 5.8, 3.8, 10), { color: C.coral, w: 1.8, p: 0.34, alpha: 0.32, maxRows: 4 });
    p.pen([[-291, 260], [-282, 261], [-282, 268]], { ink: nailCol, w: 1.4, p: 0.76, dots: false });

    // 3. hexagonal yellow drafting pencil resting in the thumb-index saddle web [-354, 285] out to [-418, 318]
    const cone: Pt[] = [
      [-288, 256],
      [-266, 248],
      [-283, 265],
    ];
    p.scribble(cone, { color: '#dfc092', w: 2.6, p: 0.95, maxRows: 5 });
    p.outline(cone, { ink: '#705132', w: 1.2, p: 0.8 });
    p.wax([[-273, 252], [-266, 248]], C.charcoal, { w: 3.6, p: 0.98, hand: 0.04 });

    p.wax([[-416, 318], [-284, 259]], shade(C.marigold, -0.14), { w: 9.0, p: 0.96, hand: 0.05 });
    p.wax([[-417, 316], [-285, 257]], C.marigold, { w: 6.0, p: 0.96, hand: 0.05 });
    p.pencil([[-415, 314], [-286, 257]], C.butter, { w: 2.0, p: 0.8, hand: 0.06 });
    p.liner([[-418, 313], [-287, 255]], '#6b4718', { w: 1.2, p: 0.78, hand: 0.06 });
    p.liner([[-414, 322], [-283, 264]], '#6b4718', { w: 1.2, p: 0.78, hand: 0.06 });

    // ribbed brass ferrule & coral rubber eraser extending cleanly past the thumb-index web
    p.wax([[-415, 317], [-427, 323]], C.brass, { w: 9.2, p: 0.96, hand: 0.04 });
    p.liner([[-420, 316], [-417, 323]], C.umber, { w: 1.1, p: 0.8 });
    p.wax([[-427, 323], [-438, 328]], C.coral, { w: 8.8, p: 0.95, hand: 0.06 });
    p.outline(thicken([[-426, 323], [-438, 328]], [9.0, 8.4]), { ink: shade(C.coral, -0.48), w: 1.15, p: 0.8 });

    // 4. distal thumb tip pinching down onto the upper-left facet of the pencil shaft
    const thumbPinch = smooth(
      thicken(
        [
          [-336, 266],
          [-312, 261],
          [-295, 260],
        ],
        [15.5, 14, 11.5]
      ),
      true,
      1
    );
    crayonSkin(p, thumbPinch, skin, 1.05, { edge: 0, maxRows: 6, shadow: false, seed: 'gdlthm' });
    p.pen(smooth([[-338, 259], [-308, 255], [-291, 259], [-295, 267], [-324, 270]], false, 1), {
      ink: sInk,
      w: 1.65,
      p: 0.82,
      dots: false,
    });
    p.pen([[-304, 257], [-295, 258], [-296, 263]], { ink: nailCol, w: 1.3, p: 0.74, dots: false });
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
