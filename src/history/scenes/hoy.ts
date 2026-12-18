import { workshop } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, arc, blob, circle, ellipse, rect, spline } from '../engine/geom';
import { catRig } from '../kit/life';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { groundShadow, mug, stool, table } from '../kit/build';
import { cloud, sky, stars } from '../kit/nature';
import { cat } from '../kit/people';
import { blackboard, fairyLights, laptop, potPlant } from '../kit/props';
import { fireflies, steam } from '../kit/life';
import { SceneDef, clearRadius, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'hoy';
const P = portalOf(ID);
const MOON_R = Math.ceil(clearRadius(P.k)) + 12;
/** The full moon. Behind it, the journey starts over at Ishango. */
const MOON: Pt[] = circle(P.x, P.y, MOON_R, 96);
const ROOF = 160;

function skyline(p: Painter, base: number): void {
  const R = rng('skyline');
  let x = -840;
  while (x < 840) {
    const w = 60 + R() * 110;
    const h = 120 + R() * 300;
    const b = rect(x, base - h, w, h + 200);
    const body = R.pick([C.indigo, C.night, C.dusk, C.plum]);
    p.fill(b, body, { w: 10, angle: 88, p: 0.95, passes: 1, under: 0.8, lit: 0 });
    windows(p, x, base - h, w, h, body);
    p.outline(b, { ink: 'light', w: 1.4, p: 0.6 });
    // what stands on the roofs: water tanks on legs, a setback, the boxes of the machines
    const roll = R();
    if (roll < 0.3 && w > 70) {
      const tx = x + 14 + R() * (w - 50);
      for (const lx of [tx + 4, tx + 26]) p.pen([[lx, base - h], [lx, base - h - 18]], { ink: C.night, w: 2.4, p: 1, dots: false, wobble: 0 });
      const tank: Pt[] = [[tx, base - h - 18], [tx + 30, base - h - 18], [tx + 30, base - h - 50], [tx + 15, base - h - 62], [tx, base - h - 50]];
      p.fill(tank, C.dusk, { w: 3, p: 1, passes: 1 });
      p.outline(tank, { ink: 'light', w: 1.2, p: 0.6 });
    } else if (roll < 0.55 && w > 90) {
      const sb = rect(x + w * 0.25, base - h - 50, w * 0.5, 52);
      p.fill(sb, shade(C.indigo, -0.1), { w: 4, p: 0.95, passes: 1 });
      for (let wx = x + w * 0.25 + 8; wx < x + w * 0.75 - 10; wx += 20) if (R() < 0.5) p.glaze(rect(wx, base - h - 38, 10, 12), C.butter, 0.85);
      p.outline(sb, { ink: 'light', w: 1.2, p: 0.6 });
    } else if (roll < 0.8) {
      for (let k = 0; k < 2; k++) {
        const bx = rect(x + 10 + k * (w * 0.45), base - h - 14, 24, 14);
        p.fill(bx, C.dusk, { w: 3, p: 1, passes: 1 });
        p.outline(bx, { ink: 'light', w: 1, p: 0.5 });
      }
    }
    if (R() < 0.2) {
      p.wax([[x + w / 2, base - h], [x + w / 2, base - h - 60]], C.slate, { w: 4, p: 1, hand: 0 });
      p.with({ glow: 1 }, () => p.spot(x + w / 2, base - h - 62, 5, C.red));
    }
    x += w + 6;
  }
}

/**
 * The windows of one tower, floor by floor: a block of flats with its rooms lit
 * here and there, or an office whose ribbon windows burn along a whole floor.
 * The side that faces the moon catches its light.
 */
function windows(p: Painter, x: number, top: number, w: number, h: number, body: string): void {
  const R = rng('windows', Math.round(x));
  const base = top + h;
  const toMoon = x + w / 2 < P.x ? 1 : -1;
  p.glaze(rect(toMoon > 0 ? x : x + w * 0.62, top, w * 0.38, h), C.midnight, 0.3);
  const edge = toMoon > 0 ? x + w - 3 : x + 3;
  p.wax([[edge, top + 2], [edge, base]], shade(body, 0.32), { w: 4, p: 0.8, hand: 0.05 });
  p.wax([[x + 2, top + 3], [x + w - 2, top + 3]], shade(body, 0.28), { w: 4, p: 0.8, hand: 0.05 });
  const dark = shade(body, -0.32);
  const warm = () => (R() < 0.8 ? mix(C.butter, C.marigold, R() * 0.45) : mix(C.aqua, C.ivory, 0.35));
  if (R() < 0.62 || w < 80) {
    // flats: a regular grid, a few rooms lit, now and then a whole floor awake
    for (let wy = top + 16; wy < base - 10; wy += 26) {
      const awake = R() < 0.18;
      for (let wx = x + 11; wx < x + w - 14; wx += 22) {
        const on = awake ? R() < 0.85 : R() < 0.3;
        if (on) {
          const c = warm();
          p.with({ glow: 0.6 }, () => p.wax([[wx + 5, wy + 1], [wx + 5, wy + 12]], c, { w: 10, p: 1.1, hand: 0.05 }));
          if (R() < 0.35) p.wax([[wx + 1, wy + 2], [wx + 9, wy + 2]], shade(c, -0.25), { w: 4, p: 0.9, hand: 0.05 });
        } else {
          p.wax([[wx + 5, wy + 1], [wx + 5, wy + 12]], dark, { w: 9, p: 0.85, hand: 0.05 });
        }
      }
    }
  } else {
    // an office: ribbon windows, lit in long stretches where people work late
    for (let wy = top + 18; wy < base - 10; wy += 24) {
      p.wax([[x + 9, wy + 6], [x + w - 9, wy + 6]], dark, { w: 10, p: 0.85, hand: 0.04 });
      let u = x + 9;
      while (u < x + w - 18) {
        const l = 16 + R() * 44;
        const e = Math.min(x + w - 9, u + l);
        if (R() < 0.38) {
          const c = mix(C.butter, C.ivory, 0.25);
          p.with({ glow: 0.6 }, () => p.wax([[u, wy + 6], [e, wy + 6]], c, { w: 9, p: 1.1, hand: 0.04 }));
        }
        u = e + 4;
      }
      for (let mx = x + 30; mx < x + w - 12; mx += 22) p.pen([[mx, wy + 1], [mx, wy + 11]], { ink: shade(body, -0.45), w: 1, p: 0.6, dots: false, wobble: 0 });
    }
  }
}

function telescope(p: Painter, x: number, y: number, aim: Pt): Pt {
  const top = y - 320;
  p.glaze(ellipse(x, y + 4, 102, 17, 20), C.indigo, 0.24);

  // braced astronomical tripod with spreader tray, leg clamps & rubber feet
  p.wax([[x - 42, y - 145], [x + 42, y - 145]], '#2c3240', { w: 4.5, p: 0.95, hand: 0 });
  const tray = ellipse(x, y - 145, 22, 6, 12);
  p.scribble(tray, { color: '#3b4354', w: 2, p: 0.95, maxRows: 4 });
  p.outline(tray, { ink: C.night, w: 1.1, p: 0.8 });
  for (const dx of [-82, 2, 82]) {
    p.wax([[x, top + 18], [x + dx, y]], '#252a36', { w: dx === 2 ? 6.5 : 8, p: 1, hand: 0 });
    p.liner([[x - 1, top + 18], [x + dx - 1, y]], '#576278', { w: 1.3, p: 0.72 });
    p.dot(x + dx, y, 4.2, '#141720', 0.95);
  }

  const dx = aim[0] - x;
  const dy = aim[1] - top;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  // perpendicular downward normal relative to upward-right aim
  const nx = -uy;
  const ny = ux;
  const P2 = (along: number, perp: number): Pt => [x + ux * along + nx * perp, top + uy * along + ny * perp];

  // equatorial mount head & counterweight shaft
  p.wax([P2(0, 6), P2(-22, 54)], '#3b4354', { w: 4.2, p: 0.96, hand: 0 });
  const cw = [P2(-15, 36), P2(-21, 50), P2(-11, 54), P2(-5, 40)];
  p.clip(cw, () => p.fill(cw, C.charcoal, { w: 3, p: 1, passes: 1 }));
  p.outline(cw, { ink: C.night, w: 1.2, p: 0.85 });
  const mountHead = circle(x, top + 8, 13, 14);
  p.scribble(mountHead, { color: '#2e3544', w: 2.5, p: 0.96, maxRows: 5 });
  p.outline(mountHead, { ink: C.night, w: 1.4, p: 0.88 });

  const back: Pt = [x - ux * 60, top - uy * 60];
  const front: Pt = [x + ux * 170, top + uy * 170];

  // brass focuser drawtube, 90-degree star diagonal & eyepiece at back
  p.wax([P2(-82, 0), back], '#9da8b8', { w: 13, p: 0.98, hand: 0 });
  p.outline([P2(-82, -6.5), P2(-60, -6.5), P2(-60, 6.5), P2(-82, 6.5)], { ink: C.night, w: 1.2, p: 0.84 });
  p.wax([P2(-82, 0), P2(-90, -17)], '#222733', { w: 10, p: 0.98, hand: 0 });
  p.wax([P2(-88, -14), P2(-92, -22)], C.brass, { w: 11, p: 0.96, hand: 0 });
  // focuser pinion knob
  p.dot(...P2(-64, 12), 4.6, C.brass, 0.96);

  // main clipped ivory optical tube assembly (OTA) with cylindrical shading
  const tubePoly: Pt[] = [P2(-60, -17), P2(154, -20), P2(154, 20), P2(-60, 17)];
  p.clip(tubePoly, () => {
    p.fill(tubePoly, C.ivory, { w: 5.5, p: 1, passes: 1, angle: (Math.atan2(uy, ux) * 180) / Math.PI });
    p.glaze([P2(-62, 3), P2(156, 4), P2(156, 22), P2(-62, 19)], C.dusk, 0.24);
    p.pencil([P2(-56, -11), P2(150, -13)], C.white, { w: 2.4, p: 0.8, hand: 0.05 });
  });
  p.outline(tubePoly, { ink: '#252b38', w: 1.6, p: 0.86 });

  // two dark tube-mounting rings clamping the OTA to the mount saddle
  for (const rPos of [-14, 20]) {
    const ring: Pt[] = [P2(rPos - 4, -19.5), P2(rPos + 4, -19.5), P2(rPos + 4, 19.5), P2(rPos - 4, 19.5)];
    p.clip(ring, () => p.fill(ring, '#252b38', { w: 2.5, p: 1, passes: 1 }));
    p.outline(ring, { ink: C.night, w: 1.1, p: 0.85 });
  }

  // parallel optical finder scope on twin stalk brackets above the tube
  for (const sPos of [-36, 4]) {
    p.pen([P2(sPos, -18), P2(sPos, -29)], { ink: '#252b38', w: 2.0, p: 0.9, dots: false });
  }
  p.wax([P2(-52, -30), P2(18, -30)], C.ivory, { w: 7.5, p: 0.98, hand: 0 });
  p.wax([P2(10, -30), P2(22, -30)], C.cerulean, { w: 9, p: 0.98, hand: 0 });
  p.outline([P2(-52, -33.8), P2(22, -33.8), P2(22, -26.2), P2(-52, -26.2)], { ink: '#252b38', w: 1.1, p: 0.82 });

  // cerulean anodized dew shield & objective lens glint at front
  const shield: Pt[] = [P2(150, -24), P2(194, -25), P2(194, 25), P2(150, 24)];
  p.clip(shield, () => {
    p.fill(shield, C.cerulean, { w: 5, p: 1, passes: 1, angle: (Math.atan2(uy, ux) * 180) / Math.PI });
    p.glaze([P2(150, 4), P2(194, 4), P2(194, 25), P2(150, 24)], C.night, 0.25);
    p.pencil([P2(154, -16), P2(190, -17)], C.sky, { w: 2.2, p: 0.78, hand: 0.05 });
  });
  p.outline(shield, { ink: C.midnight, w: 1.65, p: 0.88 });
  const lensRim = ellipse(...P2(194, 0), 6.5, 24.5, 16, Math.atan2(uy, ux));
  p.scribble(lensRim, { color: '#16283f', w: 2.2, p: 0.95, maxRows: 5 });
  p.gel([P2(193, -14), P2(195, -3)], C.aqua, { w: 2.2, p: 0.9, alpha: 0.82, hand: 0.06 });
  p.outline(lensRim, { ink: C.night, w: 1.3, p: 0.88 });
  void front;
  return back;
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- the night sky and the city
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.midnight },
    { t: 0.3, color: C.night },
    { t: 0.55, color: C.indigo },
    { t: 0.75, color: C.dusk },
    { t: 0.85, color: C.lilac },
  ], 300);
  stars(p, { x0: -820, y0: -820, x1: 820, y1: -150 }, 110, 'hoy-stars');
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -420], move: [120, 0, 46, 0] } });
  cloud(p, -540, -360, 240, 50, { under: C.dusk, body: C.lilac, seed: 'hoy-c1' });
  cloud(p, 560, -600, 200, 40, { under: C.dusk, body: C.lilac, seed: 'hoy-c2' });
  p.layer('plane', { rho: 0.62, anim: { pivot: [0, -660], move: [700, 0, 60, 0] } });
  p.wax([[-30, -660], [30, -664]], C.ash, { w: 6, p: 1, hand: 0 });
  p.with({ glow: 1 }, () => {
    p.spot(-34, -660, 4, C.red);
    p.spot(34, -664, 4, C.lime);
  });
  p.layer('city', { rho: 0.78 });
  skyline(p, ROOF);

  // the moon's glow over everything: silky multi-layer atmospheric moonbeams
  p.layer('halo');
  p.light(P.x, P.y, MOON_R * 3.1, C.lilac, 0.2);
  p.light(P.x, P.y, MOON_R * 2.1, C.mist, 0.26);
  p.light(P.x, P.y, MOON_R * 1.4, C.ivory, 0.34);

  // ---------------------------------------------------------------- the roof terrace
  p.layer('main');
  const roof = rect(-840, ROOF, 1680, 820 - ROOF);
  p.fill(roof, C.terracotta, { w: 20, angle: 4, p: 0.95, len: 160, under: 0.7 });
  p.clip(roof, () => {
    const RT = rng(ID, 'tiles');
    const yh = -60;
    const rows: number[] = [ROOF];
    while (rows[rows.length - 1] < 830) rows.push(yh + (rows[rows.length - 1] - yh) * 1.17);
    const colX = (i: number, y: number) => i * 92 * ((y - yh) / (ROOF - yh));
    // pale cement between the tiles, a hairline of shadow on its far side
    const grout = mix(C.terracotta, C.stone, 0.55);
    const seam = shade(C.terracotta, -0.45);
    for (let r = 0; r < rows.length - 1; r++) {
      const y0 = rows[r];
      const y1 = rows[r + 1];
      for (let i = -16; i < 16; i++) {
        const cell: Pt[] = [[colX(i, y0), y0], [colX(i + 1, y0), y0], [colX(i + 1, y1), y1], [colX(i, y1), y1]];
        if (cell[1][0] < -860 || cell[0][0] > 860) continue;
        const tone = RT();
        if (tone < 0.3 || tone > 0.72) p.glaze(cell, shade(C.terracotta, tone < 0.3 ? -0.14 : 0.12), 0.46);
        // the fired clay is lighter where the glaze wore off at the middle of the tile
        if (RT() < 0.2) p.glaze(cell.map(([x, y]) => [lerp(x, (cell[0][0] + cell[2][0]) / 2, 0.4), lerp(y, (y0 + y1) / 2, 0.4)] as Pt), C.peach, 0.22);
        if (RT() < 0.06) p.pen([[lerp(cell[0][0], cell[1][0], 0.3), y0 + 2], [lerp(cell[0][0], cell[1][0], 0.45), lerp(y0, y1, 0.5)], [lerp(cell[3][0], cell[2][0], 0.38), y1 - 2]], { ink: seam, w: 1, p: 0.5, dots: false });
        if (RT() < 0.08) p.spot(cell[0][0] + 3, y0 + 2, 2.4 + RT() * 2, mix(C.moss, C.night, 0.3), 0.8);
      }
      p.wax([[-860, y0], [860, y0]], grout, { w: 1.6 + r * 0.5, p: 0.85, hand: 0.05 });
      p.pen([[-860, y0 - 1 - r * 0.2], [860, y0 - 1 - r * 0.2]], { ink: seam, w: 0.9, p: 0.4, dots: false });
    }
    for (let i = -16; i <= 16; i++) p.wax([[colX(i, ROOF), ROOF], [colX(i, 500), 500], [colX(i, 830), 830]], grout, { w: 2.8, p: 1, hand: 0.05 });
    // the near tiles sink into the night
    p.glaze(rect(-840, 560, 1680, 260), C.night, 0.22);
  });
  // the parapet: rendered block with a coping of flat stones along the top
  // laid in long strokes along its length so that its top stays a straight, hard edge
  const WALL = mix(C.stone, C.dusk, 0.35);
  for (let y = ROOF - 38; y <= ROOF; y += 8) p.wax([[-850, y], [850, y]], shade(WALL, (y - ROOF) * 0.003), { w: 12, p: 1.05, hand: 0.03 });
  for (let x = -840, k = 0; x < 840; x += 120, k++) p.pen([[x + (k % 2) * 60, ROOF - 40], [x + (k % 2) * 60, ROOF + 4]], { ink: shade(WALL, -0.4), w: 1.1, p: 0.5, dots: false });
  p.pen([[-850, ROOF - 18], [850, ROOF - 18]], { ink: shade(WALL, -0.35), w: 1, p: 0.4, dots: false });
  const COPE = mix(C.stone, C.lilac, 0.25);
  p.wax([[-850, ROOF - 50], [850, ROOF - 50]], COPE, { w: 16, p: 1.1, hand: 0.03 });
  p.wax([[-850, ROOF - 56], [850, ROOF - 56]], mix(COPE, C.ivory, 0.45), { w: 4, p: 0.9, hand: 0.03 });
  for (let x = -850; x < 850; x += 70) p.pen([[x, ROOF - 58], [x, ROOF - 42]], { ink: shade(COPE, -0.45), w: 1, p: 0.55, dots: false });
  p.wax([[-850, ROOF - 40], [850, ROOF - 40]], shade(WALL, -0.4), { w: 5, p: 0.8, hand: 0.03 });
  p.pen([[-850, ROOF - 58], [850, ROOF - 58]], { w: 1.8, p: 0.8, dots: false });
  p.pen([[-850, ROOF + 4], [850, ROOF + 4]], { w: 1.8, p: 0.8, dots: false });
  p.wax([[-850, ROOF + 12], [850, ROOF + 12]], shade(C.terracotta, -0.5), { w: 16, p: 0.7, hand: 0.03, alpha: 0.6 });
  // posts for the lights
  for (const x of [-780, 780]) {
    p.wax([[x, ROOF - 40], [x, -560]], C.charcoal, { w: 10, p: 1, hand: 0 });
    p.spot(x, -560, 8, C.charcoal);
  }
  // the rooftop dry-erase whiteboard on an anodized A-frame easel: Ishango meets Euclid
  p.glaze(ellipse(-560, 332, 204, 16, 20), C.indigo, 0.22);
  // rear stabilizing easel strut + lower locking crossbar + twin front tubular legs with rubber feet
  p.wax([[-560, 96], [-542, 314]], shade(C.slate, -0.24), { w: 6.5, p: 0.96, hand: 0 });
  p.dot(-542, 314, 4, C.night, 0.92);
  p.wax([[-716, 250], [-404, 250]], shade(C.slate, -0.16), { w: 6.5, p: 0.96, hand: 0.04 });
  p.liner([[-716, 248], [-404, 248]], mix(C.slate, C.ivory, 0.35), { w: 1.2, p: 0.7 });
  for (const dx of [-140, 140]) {
    const xTop = -560 + dx;
    const xBot = -560 + dx * 1.2;
    p.wax([[xTop, 94], [xBot, 330]], C.slate, { w: 8.5, p: 1, hand: 0 });
    p.liner([[xTop - 2, 94], [xBot - 2, 330]], mix(C.slate, C.ivory, 0.4), { w: 1.3, p: 0.75 });
    p.liner([[xTop + 3, 94], [xBot + 3, 330]], C.night, { w: 1.2, p: 0.8 });
    p.dot(xBot, 330, 5.2, '#171b24', 0.96);
  }
  blackboard(p, -560, -40, 380, 250, [], { color: C.ivory, frame: C.slate });

  // clipped aluminum marker ledge with capped blue & red dry-erase markers + magnetic felt eraser
  const tray = rect(-706, 97, 292, 11);
  p.glaze(rect(-702, 108, 284, 6), C.night, 0.22);
  p.clip(tray, () => p.fill(tray, '#b7c0cc', { w: 3.5, p: 1, passes: 1 }));
  p.outline(tray, { ink: '#394150', w: 1.4, p: 0.84 });
  // blue marker (white barrel + cobalt cap) & red marker (white barrel + red cap)
  for (const [mx, col] of [
    [-668, C.cobalt],
    [-604, C.red],
  ] as const) {
    p.wax([[mx, 93.5], [mx + 34, 93.5]], C.ivory, { w: 5.8, p: 0.98, hand: 0 });
    p.wax([[mx + 30, 93.5], [mx + 44, 93.5]], col, { w: 6.4, p: 0.98, hand: 0 });
    p.outline(rect(mx - 1, 90.5, 46, 6), { ink: '#394150', w: 0.95, p: 0.76 });
  }
  const wbEraser = rect(-486, 86, 44, 11);
  p.clip(wbEraser, () => p.fill(wbEraser, '#323a48', { w: 3, p: 1, passes: 1 }));
  p.wax([[-485, 95.5], [-443, 95.5]], C.ash, { w: 2.4, p: 0.95, hand: 0 });
  p.outline(wbEraser, { ink: C.night, w: 1.15, p: 0.85 });

  p.text('11  13  17  19 ...', -560, -120, { size: 40, ink: 'blue' });
  p.text('¿infinitos?', -560, -60, { size: 40, ink: 'red' });
  p.text('Euclides: sí', -560, 0, { size: 40, ink: 'blue' });
  p.text('N = p₁ · p₂ ··· + 1', -560, 48, { size: 22, ink: shade(C.slate, -0.25) });
  p.pen(ellipse(-560, -60, 110, 30, 30), { ink: 'red', w: 2, p: 0.75, dots: false, closed: true });

  // string lights, swaying
  p.layer('lights', { anim: { pivot: [0, -560], rot: [0.012, 4, 0] } });
  p.with({ glow: 1 }, () => {
    fairyLights(p, spline([[-780, -560], [-400, -450], [0, -520], [400, -440], [780, -560]], 9), [C.butter, C.coral, C.aqua, C.lime]);
  });

  // 12fps blinking night airplane + Lean 4 verification pulse + 60fps rooftop cat Rig
  p.live('rooftop-live', { rho: 0.72 }, (lp, t) => {
    const ax = -680 + ((t * 36) % 1360);
    const ay = -340 + Math.sin(t * 0.4) * 14;
    lp.pencil([[ax - 12, ay], [ax + 12, ay]], C.ivory, { w: 1.6, p: 0.7, hand: 0.1, boil: 0.25 });
    if (Math.floor(t * 2.4) % 2 === 0) {
      lp.dot(ax + 12, ay, 2.4, C.red, 0.95);
      lp.dot(ax - 12, ay, 2.0, C.lime, 0.9);
    }
  });
  catRig(p, 'roof-cat', 445, 250, 32, { color: C.charcoal, rho: 1, f: -1 });

  // ---------------------------------------------------------------- the way in: the moon
  p.portal();
  p.layer('veil', { veil: true });
  const face = offset(MOON, 8);
  p.fill(face, '#f3ecd6', { w: 14, angle: 30, p: 0.96, under: 0.78, lit: 0 });
  p.clip(face, () => {
    const at = (u: number, v: number): Pt => [P.x + u * MOON_R, P.y + v * MOON_R];
    // the seas as we see them from the north: Procellarum down the left, Imbrium above it,
    // Serenitatis and Tranquillitas in the middle, Crisium alone at the right edge
    const SEA = mix(C.slate, '#f3ecd6', 0.38);
    const maria: Array<[number, number, number, number, number]> = [
      [-0.56, 0.02, 0.26, 0.46, 0.1],
      [-0.3, -0.42, 0.3, 0.24, -0.2],
      [0.1, -0.42, 0.17, 0.16, 0],
      [0.26, -0.12, 0.23, 0.17, 0.3],
      [0.64, -0.3, 0.11, 0.08, 0],
      [0.5, 0.14, 0.13, 0.17, 0.4],
      [-0.2, 0.36, 0.2, 0.14, -0.1],
      [-0.46, 0.42, 0.1, 0.1, 0],
      [0.06, 0.08, 0.14, 0.1, 0.2],
    ];
    for (const [u, v, a, b, rot] of maria) {
      const [cx, cy] = at(u, v);
      // a wide pale shore that runs into the neighbouring seas, then the dark floor of the sea
      const sea = blob(cx, cy, a * MOON_R * 1.3, b * MOON_R * 1.3, R, 0.2, 22).map(([x, y]) => [cx + (x - cx) * Math.cos(rot) - (y - cy) * Math.sin(rot), cy + (x - cx) * Math.sin(rot) + (y - cy) * Math.cos(rot)] as Pt);
      p.fill(sea, mix(SEA, '#f3ecd6', 0.55), { w: 12, p: 0.7, passes: 1, angle: 20 + R() * 50, lit: 0 });
      p.fill(blob(cx + (R() - 0.5) * a * MOON_R * 0.3, cy + (R() - 0.5) * b * MOON_R * 0.3, a * MOON_R * 0.9, b * MOON_R * 0.88, R, 0.24, 18), SEA, { w: 10, p: 0.72, passes: 1, angle: 60 + R() * 50, lit: 0 });
    }
    // craters: a bright floor, a shadowed wall on the side away from the sun
    const crater = (u: number, v: number, r: number) => {
      const [cx, cy] = at(u, v);
      const rr = r * MOON_R;
      p.spot(cx, cy, rr, '#fbf6e6', 0.9);
      p.pen(arc(cx, cy, rr, rr * 0.92, Math.PI * 0.85, Math.PI * 1.75, 10), { ink: shade(SEA, -0.2), w: 1.3, p: 0.5, dots: false });
    };
    // Tycho, low on the face, and the long bright rays it threw out
    {
      const [tx, ty] = at(-0.12, 0.7);
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * TAU + R() * 0.3;
        const l = MOON_R * (0.28 + R() * 0.5);
        p.pencil([[tx + Math.cos(a) * MOON_R * 0.06, ty + Math.sin(a) * MOON_R * 0.06], [tx + Math.cos(a) * l, ty + Math.sin(a) * l]], '#fffaf0', { w: 2.4, p: 0.5 });
      }
      crater(-0.12, 0.7, 0.055);
    }
    crater(-0.3, -0.1, 0.045);
    crater(-0.62, -0.18, 0.03);
    crater(0.38, 0.5, 0.035);
    crater(0.18, 0.66, 0.028);
    crater(-0.72, 0.36, 0.026);
    for (let i = 0; i < 14; i++) {
      const a = R() * TAU;
      const d = Math.sqrt(R()) * 0.86;
      p.spot(...at(Math.cos(a) * d, Math.sin(a) * d), MOON_R * (0.008 + R() * 0.012), R() < 0.5 ? '#fbf6e6' : shade(SEA, -0.1), 0.7);
    }
    // the limb darkens a little all round, more on the lower right, and the upper left is bright
    p.glaze(ellipse(P.x + MOON_R * 0.3, P.y + MOON_R * 0.24, MOON_R * 0.95, MOON_R * 0.95, 40), C.lilac, 0.16);
    p.wax([...offset(MOON, -6), offset(MOON, -6)[0]], mix(C.lilac, '#f3ecd6', 0.4), { w: 12, p: 0.4, hand: 0.2, alpha: 0.5 });
    p.glaze(ellipse(P.x - MOON_R * 0.34, P.y - MOON_R * 0.36, MOON_R * 0.5, MOON_R * 0.4, 32), C.white, 0.22);
  });

  p.layer('rim');
  p.wax([...offset(MOON, 4), offset(MOON, 4)[0]], C.ivory, { w: 12, p: 1, hand: 0.3 });
  p.pen([...offset(MOON, 9), offset(MOON, 9)[0]], { ink: 'dark', w: 2.4, p: 0.8, dots: false });

  // ---------------------------------------------------------------- the maths club
  workshop(p, ID);
  p.layer('near', { rho: 1.2 });
  telescope(p, -170, 470, [P.x, P.y]);
  p.glaze(ellipse(-275, 518, 72, 13, 20), C.indigo, 0.22);
  p.glaze(ellipse(-275, 516, 46, 8, 16), C.umber, 0.16);
  draw_actor(p, 'astro', -275, 520, 365);
  p.layer('near');
  table(p, 360, 520, 460, 180, C.ivory);
  laptop(p, 388, 350, 300, ['theorem infinitos_primos (n : ℕ) :', '    ∃ p, n ≤ p ∧ p.Prime :=', '  Nat.exists_infinite_primes n', '-- sin errores']);
  // a steaming red mug on the left of the desk, clear of the coder's arm
  mug(p, 178, 340, 40, 38, C.red, C.cocoa);
  steam(p, 'coffee', 178, 296, 54, { rho: 1.2 });
  stool(p, 640, 530, 88, 128, C.charcoal);
  p.glaze(ellipse(630, 532, 82, 14, 20), C.indigo, 0.18);
  draw_actor(p, 'coder', 646, 534, 368);
  p.layer('near');
  p.glaze(ellipse(60, 528, 84, 15, 22), C.indigo, 0.22);
  p.glaze(ellipse(60, 526, 54, 9, 18), C.umber, 0.16);
  draw_actor(p, 'friend', 31, 530, 445);
  p.layer('cat', { rho: 1.2, anim: { pivot: [-40, 600], rot: [0.03, 3.4, 0] } });
  cat(p, -40, 600, 70, C.charcoal, 1);

  // ---------------------------------------------------------------- foreground: plants, a blanket, a notebook of tallies
  fireflies(p, 'fireflies', { x0: -780, x1: -470, y0: 260, y1: 560 }, 7, { rho: 1.3, groups: 2 });
  fireflies(p, 'fireflies-r', { x0: 480, x1: 780, y0: 240, y1: 540 }, 7, { rho: 1.3, groups: 2 });
  p.layer('fore', { rho: 1.4 });
  const blanket: Pt[] = [[-420, 650], [300, 630], [380, 830], [-500, 830]];
  p.fill(blanket, C.rose, { w: 12, p: 1, angle: 10 });
  p.clip(blanket, () => {
    for (let x = -500; x < 400; x += 60) p.wax([[x, 620], [x + 40, 840]], C.coral, { w: 14, p: 0.6, hand: 0 });
  });
  p.outline(blanket, { w: 1.8, p: 0.8 });
  // spiral-bound rooftop prime-tally notebook (echoing Ishango's 11, 13, 17, 19) + resting blue gel pen
  const nbBack: Pt[] = [[-263, 683], [-18, 669], [-3, 787], [-253, 801]];
  p.glaze([[-259, 688], [-13, 674], [2, 792], [-248, 806]], C.night, 0.22);
  p.clip(nbBack, () => p.fill(nbBack, '#46546a', { w: 4, p: 1, passes: 1 }));
  p.outline(nbBack, { ink: C.night, w: 1.5, p: 0.84 });

  const nbStack: Pt[] = [[-250, 794], [-6, 780], [-4, 785], [-252, 799]];
  p.clip(nbStack, () => p.fill(nbStack, mix(C.ivory, C.wheat, 0.45), { w: 3, p: 1, passes: 1 }));
  p.outline(nbStack, { ink: 'sepia', w: 1.1, p: 0.75 });

  const nb: Pt[] = [[-260, 680], [-20, 666], [-6, 780], [-250, 794]];
  p.clip(nb, () => {
    p.fill(nb, C.ivory, { w: 4.5, p: 1, passes: 1, angle: -3 });
    for (let r = 0; r < 4; r++) {
      p.pen([[-254 + r * 2.5, 712 + r * 24], [-12 + r * 2.5, 698 + r * 24]], {
        ink: mix(C.sky, C.ivory, 0.35),
        w: 1,
        p: 0.6,
        dots: false,
      });
    }
    p.pen([[-246, 680], [-236, 793]], { ink: mix(C.red, C.ivory, 0.42), w: 1, p: 0.62, dots: false });
  });
  p.outline(nb, { ink: 'sepia', w: 1.55, p: 0.82 });

  // metallic twin-loop wire spiral binding along the top edge
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11;
    const rx = lerp(-248, -30, t);
    const ry = lerp(679, 666.5, t);
    p.dot(rx, ry + 4.5, 1.7, C.charcoal, 0.85);
    p.pen([[rx - 2, ry + 4], [rx - 1, ry - 5], [rx + 2, ry - 5], [rx + 2.5, ry + 4]], {
      ink: '#6a7484',
      w: 1.45,
      p: 0.9,
      dots: false,
      wobble: 0.04,
    });
  }

  const groups = [11, 13, 17, 19];
  groups.forEach((n, g) => {
    for (let i = 0; i < n; i++) {
      p.pen([[-235 + g * 2.2 + i * 5.4, 694 + g * 24 - i * 0.3], [-233 + g * 2.2 + i * 5.4, 710 + g * 24 - i * 0.3]], {
        ink: 'blue',
        w: 1.6,
        p: 0.82,
        dots: false,
      });
    }
    p.text(String(n), -38 + g * 2, 701 + g * 24, { size: 18, ink: 'blue', rot: -0.058 });
  });

  // resting cobalt gel pen beside the notebook
  p.glaze([[6, 694], [24, 782], [18, 784], [0, 696]], C.night, 0.18);
  p.wax([[4, 690], [20, 770]], C.cobalt, { w: 5.2, p: 0.98, hand: 0.05 });
  p.liner([[4, 690], [20, 770]], C.midnight, { w: 1.1, p: 0.78 });
  p.wax([[5, 695], [10, 720]], '#98a6b8', { w: 1.8, p: 0.92, hand: 0 });
  p.fill([[18, 769], [23, 783], [22, 768]], '#c8d0dc', { w: 1.6, p: 1, passes: 1 });
  p.dot(23, 783, 1.3, C.cobalt, 0.95);
  // the pizza box: corrugated card, the lid stamped with π, one slice left out on a napkin
  const lid: Pt[] = [[96, 664], [276, 656], [300, 700], [74, 710]];
  const front: Pt[] = [[74, 710], [300, 700], [300, 726], [74, 738]];
  groundShadow(p, 190, 738, 130, 10);
  p.fill(front, shade(C.wheat, -0.12), { w: 5, p: 1, passes: 1, angle: 0 });
  p.clip(front, () => {
    for (let x = 78; x < 300; x += 6) p.pen([[x, 704], [x, 740]], { ink: shade(C.wheat, -0.35), w: 1, p: 0.5, dots: false, wobble: 0 });
  });
  p.outline(front, { w: 1.5, p: 0.8 });
  p.fill(lid, C.wheat, { w: 6, p: 1, passes: 1, angle: 0 });
  p.glaze(ellipse(130, 690, 18, 8, 12), C.ochre, 0.35);
  p.outline(lid, { w: 1.6, p: 0.8 });
  p.pen(ellipse(187, 682, 34, 16, 24), { ink: 'red', w: 2, p: 0.85, dots: false, closed: true });
  p.text('π', 187, 684, { size: 30, ink: 'red' });
  const napkin: Pt[] = [[150, 750], [262, 742], [272, 798], [144, 806]];
  p.fill(napkin, C.white, { w: 4, p: 1, passes: 1 });
  p.outline(napkin, { w: 1.2, p: 0.6 });
  const slice: Pt[] = [[170, 760], [250, 754], [214, 796]];
  p.fill(slice, C.marigold, { w: 4, p: 1, passes: 1 });
  p.wax([[168, 758], [252, 752]], C.ochre, { w: 9, p: 1, hand: 0.3 });
  for (const [sx, sy] of [[200, 770], [224, 768], [214, 784]]) p.spot(sx, sy, 5, C.vermilion);
  p.outline(slice, { w: 1.3, p: 0.8 });
  p.layer('plants', { rho: 1.45 });
  p.with({ wind: 0.4 }, () => {
    potPlant(p, -700, 800, 200, C.leaf);
    potPlant(p, 720, 790, 180, C.moss);
  });
  void shade;

  // the snail and the five notches that turn up in every drawing
  snail(p, 230, 140, 15, { f: -1 });
  tally(p, -300, 140, 22, { ink: 'dark' });
}

export const hoy: SceneDef = {
  id: ID,
  hole: MOON,
  draw,
  paper: '#e4e2e8',
  atmos: { haze: '#4b537a', light: [0.48, -0.88], grade: { tint: '#7078a8', amount: 0.09, sat: 1.02 } },
};
