import { workshop } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, arc, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, rng } from '../engine/rng';
import { curtain, floor, rug, table } from '../kit/build';
import { sky } from '../kit/nature';
import { cat } from '../kit/people';
import { candle, candleHalo, gear } from '../kit/props';
import { motes } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'lovelace';
const P = portalOf(ID);
const GEAR_R = 184;
const TEETH = 22;

/** The great brass wheel: its toothed outline is the way through. */
const GEAR: Pt[] = (() => {
  const pts: Pt[] = [];
  const n = TEETH * 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = i % 4;
    const rr = k === 1 || k === 2 ? GEAR_R : GEAR_R * 0.86;
    pts.push([P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr]);
  }
  return pts;
})();
const WIN = { x: -600, top: -560, bottom: 60, w: 300 };

function wallpaper(p: Painter, shape: Pt[]): void {
  p.fill(shape, C.mint, { w: 22, angle: 80, p: 0.95, len: 260, lit: 0 });
  const R = rng('paper');
  p.clip(shape, () => {
    for (let x = -820; x < 820; x += 90) {
      p.pen([[x, -820], [x, 200]], { ink: C.forest, w: 2, p: 0.25, dots: false });
      for (let y = -790; y < 200; y += 110) {
        const cx = x + 45;
        const cy = y + ((x / 90) % 2 ? 55 : 0);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU + 0.4;
          p.spot(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, 7, C.rose, 0.8);
        }
        p.spot(cx, cy, 5, C.marigold);
        if (R() < 0.5) p.pen([[cx, cy + 14], [cx - 8, cy + 34]], { ink: C.forest, w: 2, p: 0.5, dots: false });
      }
    }
  });
}

/**
 * London in 1843 through the rain: St Paul's dome far off in the smoke, terraces
 * of stock brick with their chimney pots, sash windows lit, a gas lamp.
 */
function londonRain(p: Painter): void {
  const R = rng('london');
  sky(p, [{ t: 0, color: C.slate }, { t: 0.6, color: C.ash }, { t: 1, color: C.mist }], 200);
  // the dome, pale in the smog
  const dx = -520;
  const dy = -250;
  const ghost = mix(C.slate, C.charcoal, 0.25);
  const k = 1.7;
  p.fill(rect(dx - 70 * k, dy - 60 * k, 140 * k, 90 * k), ghost, { w: 8, p: 0.7, passes: 1 });
  for (let i = 0; i < 9; i++) p.pen([[dx - 62 * k + i * 15.5 * k, dy - 54 * k], [dx - 62 * k + i * 15.5 * k, dy]], { ink: shade(ghost, -0.2), w: 1.2, p: 0.35, dots: false, wobble: 0 });
  p.fill(arc(dx, dy - 60 * k, 74 * k, 80 * k, Math.PI, Math.PI * 2, 24), ghost, { w: 8, p: 0.75, passes: 1, angle: 70 });
  for (const t of [-0.5, 0, 0.5]) p.pen(arc(dx, dy - 60 * k, 74 * k * Math.abs(t) + 2, 80 * k, Math.PI * (t < 0 ? 1 : 1.5), Math.PI * (t > 0 ? 2 : 1.5), 8), { ink: shade(ghost, -0.2), w: 1.2, p: 0.3, dots: false });
  p.fill(rect(dx - 10 * k, dy - 172 * k, 20 * k, 34 * k), ghost, { w: 4, p: 0.8, passes: 1 });
  p.pen([[dx, dy - 172 * k], [dx, dy - 198 * k]], { ink: shade(ghost, -0.25), w: 2, p: 0.6, dots: false, wobble: 0 });
  p.pen([[dx - 8 * k, dy - 188 * k], [dx + 8 * k, dy - 188 * k]], { ink: shade(ghost, -0.25), w: 2, p: 0.6, dots: false, wobble: 0 });
  p.glaze(rect(-900, -620, 700, 500), C.ash, 0.26);
  // two rows of terraces, the far one paler
  for (const [row, base, brick, roofC] of [[0, -60, mix(C.ash, C.wheat, 0.3), C.slate], [1, 120, mix(C.wheat, C.ash, 0.5), C.charcoal]] as Array<[number, number, string, string]>) {
    let x = -900;
    while (x < -240) {
      const w = 90 + R() * 40;
      const h = row === 0 ? 120 + R() * 40 : 190 + R() * 40;
      const top = base - h;
      const front = rect(x, top, w, h + 300);
      p.fill(front, brick, { w: 9, p: 0.95, angle: 80 });
      p.glaze(rect(x + w * 0.7, top, w * 0.3, h + 300), C.night, 0.12);
      p.fill(rect(x - 4, top - 10, w + 8, 12), roofC, { w: 4, p: 1, passes: 1 });
      // chimney stack with its pots, and smoke drifting off toward the left
      const cx = x + w * (0.2 + R() * 0.6);
      const stack = rect(cx - 16, top - 46, 32, 38);
      p.fill(stack, shade(brick, -0.15), { w: 4, p: 1, passes: 1 });
      for (const k of [-8, 0, 8]) p.fill(rect(cx + k - 3, top - 56, 6, 11), C.terracotta, { w: 2, p: 1, passes: 1 });
      if (R() < 0.7) p.wax(spline([[cx, top - 58], [cx - 20, top - 100], [cx - 70, top - 130], [cx - 140, top - 150]], 6), C.ash, { w: 22, p: 0.32, hand: 0.6 });
      // sash windows in rows: six panes each, some lit
      for (let fl = 0; fl < (row === 0 ? 2 : 4); fl++) {
        for (let k = 0; k < 2; k++) {
          const wx = x + w * (0.22 + k * 0.42);
          const wy = top + 34 + fl * 62;
          const lit = R() < 0.35;
          const win = rect(wx, wy, w * 0.2, 40);
          p.fill(win, lit ? C.butter : shade(C.slate, -0.25), { w: 3, p: 1, passes: 1 });
          p.pen([[wx + w * 0.1, wy], [wx + w * 0.1, wy + 40]], { ink: C.ivory, w: 1.5, p: 0.8, dots: false, wobble: 0 });
          p.pen([[wx, wy + 20], [wx + w * 0.2, wy + 20]], { ink: C.ivory, w: 1.5, p: 0.8, dots: false, wobble: 0 });
          p.wax([[wx - 3, wy - 3], [wx + w * 0.2 + 3, wy - 3]], C.ivory, { w: 4, p: 1, hand: 0 });
        }
      }
      p.pen([[x, top], [x, base + 300]], { ink: 'dark', w: 1.2, p: 0.45, dots: false });
      x += w;
    }
    // the far row sinks into the smoke
    if (row === 0) p.glaze(rect(-900, -320, 700, 400), C.ash, 0.3);
  }
  // a gas lamp on the pavement, its flame haloed by the wet air
  p.wax([[-640, 260], [-640, 110]], C.charcoal, { w: 7, p: 1, hand: 0 });
  const lamp: Pt[] = [[-656, 90], [-624, 90], [-630, 116], [-650, 116]];
  p.fill(lamp, C.butter, { w: 3, p: 1, passes: 1 });
  p.outline(lamp, { w: 1.5, p: 0.85 });
  p.with({ glow: 1 }, () => p.light(-640, 102, 70, C.marigold, 0.4));
}

function rain(p: Painter): void {
  const R = rng('rain');
  for (let i = 0; i < 90; i++) {
    const x = WIN.x - WIN.w / 2 + R() * WIN.w;
    const y = WIN.top - 60 + R() * (WIN.bottom - WIN.top + 60);
    p.pen([[x, y], [x - 6, y + 26]], { ink: 'light', w: 1.4, p: 0.6, dots: false, wobble: 0 });
  }
}

/**
 * Babbage's difference engine fragment: columns of figure wheels in a bronze frame.
 * Every wheel is a short brass drum seen a little from above, its top face lit, its
 * rim turning into shade on the right, the figure engraved on the front and the
 * carry teeth standing along its upper edge. Solid metal, not a tint on the wall.
 */
function engine(p: Painter, x: number, y: number, w: number, h: number): void {
  const BR = C.brass;
  const lit = mix(BR, C.ivory, 0.45);
  const dark = shade(BR, -0.35);
  // the mahogany plinth
  const base = rect(x - w / 2 - 34, y, w + 68, 40);
  p.glaze(rect(x - w / 2 - 40, y + 40, w + 80, 14), C.night, 0.28);
  p.bands(base, [{ t: 0, color: shade(C.umber, 0.12) }, { t: 1, color: shade(C.umber, -0.14) }], { axis: 90, w: 6, angle: 1, p: 1, under: 0.9 });
  p.pen([[x - w / 2 - 32, y + 3], [x + w / 2 + 32, y + 3]], { ink: mix(C.umber, C.ivory, 0.4), w: 1.3, p: 0.6, dots: false });
  p.outline(base, { w: 2, p: 0.8 });
  // the bronze uprights at either end, each a square post lit on its left face
  for (const sgn of [-1, 1]) {
    const px = x + sgn * (w / 2 + 30);
    const post = rect(px - 9, y - h - 10, 18, h + 10);
    p.bands(post, [{ t: 0, color: mix(C.bronze, C.ivory, 0.25) }, { t: 0.4, color: C.bronze }, { t: 1, color: shade(C.bronze, -0.3) }], { axis: 0, w: 4, angle: 89, p: 1, under: 0.9 });
    p.outline(post, { w: 1.5, p: 0.8 });
  }
  const cols = 3;
  const rows = 6;
  for (let c = 0; c < cols; c++) {
    const cx = x - w / 2 + (w / (cols - 1)) * c;
    // the steel axle, lit along one side
    p.wax([[cx, y], [cx, y - h]], C.slate, { w: 9, p: 1, hand: 0 });
    p.wax([[cx - 2.5, y], [cx - 2.5, y - h]], mix(C.slate, C.ivory, 0.5), { w: 2, p: 0.8, hand: 0 });
    for (let r = rows - 1; r >= 0; r--) {
      const cy = y - 40 - (r * (h - 60)) / (rows - 1);
      const rx = 44;
      const ry = 11;
      const dh = 14;
      // the drum: its side, then its top face
      const side: Pt[] = [...arc(cx, cy, rx, ry, 0, Math.PI, 14), ...arc(cx, cy + dh, rx, ry, Math.PI, 0, 14)];
      p.bands(side, [{ t: 0, color: lit }, { t: 0.35, color: BR }, { t: 1, color: dark }], { axis: 0, w: 4, angle: 88, p: 1, under: 0.9 });
      const top = ellipse(cx, cy, rx, ry, 28);
      p.fill(top, mix(BR, C.ivory, 0.2), { w: 3, p: 1, passes: 1, under: 0.9, lit: 0 });
      p.pen(arc(cx, cy, rx * 0.86, ry * 0.7, Math.PI * 1.1, Math.PI * 1.6, 8), { ink: lit, w: 1.4, p: 0.7, dots: false });
      // the carry teeth along the near rim, and the axle through the face
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.1 + (k / 8) * 0.8);
        const tx = cx + Math.cos(a) * rx;
        const ty = cy + Math.sin(a) * ry;
        p.pen([[tx, ty], [tx, ty + 3]], { ink: dark, w: 1.6, p: 0.8, dots: false, wobble: 0 });
      }
      p.spot(cx, cy, 4, C.slate);
      p.outline(side, { w: 1.4, p: 0.85 });
      p.outline(top, { w: 1.3, p: 0.8 });
      // the figure on the front of the drum
      p.text(String((r * 3 + c * 7) % 10), cx + 14, cy + dh * 0.72, { size: 12, ink: shade(BR, -0.6) });
    }
  }
  // the cross bars of the frame
  for (const yy of [y - h, y - h * 0.5]) {
    const bar = rect(x - w / 2 - 30, yy - 9, w + 60, 18);
    p.bands(bar, [{ t: 0, color: lit }, { t: 0.45, color: BR }, { t: 1, color: dark }], { axis: 90, w: 4, angle: 1, p: 1, under: 0.9 });
    p.glaze(rect(x - w / 2 - 30, yy + 9, w + 60, 8), C.night, 0.2);
    for (const bx of [x - w / 2 - 22, x + w / 2 + 22]) {
      p.spot(bx, yy, 3.4, dark);
      p.dot(bx - 1, yy - 1, 1.2, C.ivory, 0.8);
    }
    p.outline(bar, { w: 1.6, p: 0.8 });
  }
}

/** A punched card from the Jacquard loom, as the Analytical Engine was to read them. */
function card(p: Painter, x: number, y: number, w: number, rot: number, seed: string): void {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const h = w * 0.36;
  const T = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
  const sh = [T(-w / 2, -h / 2), T(w / 2, -h / 2), T(w / 2, h / 2), T(-w / 2, h / 2)];
  p.fill(sh, C.cream, { w: 4, p: 1, passes: 1 });
  const R = rng('card', seed);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) if (R() < 0.5) p.dot(...T(-w * 0.42 + i * w * 0.105, -h * 0.28 + j * h * 0.28), Math.max(2, w * 0.02), 'dark');
  p.outline(sh, { ink: 'sepia', w: 1.3, p: 0.7 });
}

function draw(p: Painter): void {
  const R = rng(ID);
  void shade;

  // ---------------------------------------------------------------- London in the rain
  p.layer('street', { rho: 0.7 });
  londonRain(p);
  p.layer('rain', { rho: 0.72, anim: { pivot: [WIN.x, -300], move: [-6, 30, 0.6, 0] } });
  rain(p);

  // ---------------------------------------------------------------- the drawing room
  p.layer('main');
  const wx0 = WIN.x - WIN.w / 2;
  const wx1 = WIN.x + WIN.w / 2;
  for (const piece of [rect(-820, -820, 1640, WIN.top + 820), rect(-820, WIN.bottom, 1640, 200 - WIN.bottom), rect(-820, WIN.top, wx0 + 820, WIN.bottom - WIN.top), rect(wx1, WIN.top, 820 - wx1, WIN.bottom - WIN.top)]) wallpaper(p, piece);
  // the dado: painted plum panels picked out in gilt beading, under a chair rail
  const DADO = mix(C.plum, C.cocoa, 0.22);
  const dado = rect(-820, 80, 1640, 120);
  // laid in long rows, so its edges stay straight under the rail and over the skirting
  p.bands(dado, [{ t: 0, color: shade(DADO, 0.06) }, { t: 1, color: shade(DADO, -0.08) }], { axis: 90, w: 10, angle: 2, p: 1, under: 0.85, len: 300 });
  for (let x = -800; x < 820; x += 200) {
    const pan = rect(x + 14, 98, 172, 72);
    const field = rect(x + 26, 108, 148, 52);
    p.glaze(pan, shade(DADO, 0.12), 0.4);
    p.fill(field, shade(DADO, 0.18), { w: 5, p: 0.9, passes: 1, angle: 88, lit: 0 });
    // bevels: lit on the top and left, in shade on the bottom and right, and a gilt bead round the field
    p.pen([[x + 14, 170], [x + 14, 98], [x + 186, 98]], { ink: shade(DADO, -0.5), w: 1.4, p: 0.75, dots: false, wobble: 0.2 });
    p.pen([[x + 16, 168], [x + 184, 168], [x + 184, 100]], { ink: shade(DADO, 0.45), w: 1.4, p: 0.6, dots: false, wobble: 0.2 });
    p.pen([...field, field[0]], { ink: mix(C.gold, C.ochre, 0.3), w: 1.6, p: 0.75, dots: false, wobble: 0.2 });
    p.pen([[x + 27, 160], [x + 174, 160], [x + 174, 109]], { ink: shade(DADO, -0.55), w: 1.3, p: 0.65, dots: false, wobble: 0.2 });
  }
  // the chair rail, lit along its top, with the shadow it throws on the panels below
  p.wax([[-820, 82], [820, 82]], shade(DADO, -0.25), { w: 12, p: 1, hand: 0 });
  p.wax([[-820, 77], [820, 77]], shade(DADO, 0.4), { w: 3, p: 0.7, hand: 0 });
  p.glaze(rect(-820, 88, 1640, 10), C.night, 0.22);
  // polished oak boards, warm enough to read as a floor and not a brown wash
  const OAK = mix(C.umber, C.ochre, 0.45);
  floor(p, 200, 820, OAK, { kind: 'planks', vx: -100, lines: 12, ink: shade(OAK, -0.5) });
  // the skirting goes on last, over the ragged top of the boards, as a joiner would fit it
  const skirt = rect(-820, 176, 1640, 30);
  p.bands(skirt, [{ t: 0, color: shade(DADO, -0.14) }, { t: 1, color: shade(DADO, -0.26) }], { axis: 90, w: 6, angle: 1, p: 1, under: 0.9, len: 300 });
  p.wax([[-820, 178], [820, 178]], shade(DADO, 0.3), { w: 2.6, p: 0.7, hand: 0 });
  p.pen([[-820, 175], [820, 175]], { ink: shade(DADO, -0.6), w: 1.4, p: 0.75, dots: false });
  p.pen([[-820, 206], [820, 206]], { ink: shade(OAK, -0.6), w: 1.6, p: 0.75, dots: false });
  p.glaze(rect(-820, 206, 1640, 14), C.night, 0.18);
  rug(p, 0, 420, 1300, 240, [C.red, C.marigold, C.forest]);
  // the window frame and drapes
  for (const fr of [rect(wx0 - 24, WIN.top - 24, WIN.w + 48, 24), rect(wx0 - 24, WIN.top, 24, WIN.bottom - WIN.top), rect(wx1, WIN.top, 24, WIN.bottom - WIN.top), rect(wx0 - 40, WIN.bottom, WIN.w + 80, 26)]) {
    p.fill(fr, C.ivory, { w: 6, p: 1, passes: 1 });
    p.outline(fr, { w: 1.8, p: 0.8 });
  }
  p.wax([[WIN.x, WIN.top], [WIN.x, WIN.bottom]], C.ivory, { w: 10, p: 1, hand: 0 });
  for (const yy of [WIN.top + 200, WIN.top + 410]) p.wax([[wx0, yy], [wx1, yy]], C.ivory, { w: 10, p: 1, hand: 0 });
  curtain(p, wx0 - 110, wx0 + 30, WIN.top - 40, WIN.bottom + 60, C.red);
  curtain(p, wx1 - 30, wx1 + 110, WIN.top - 40, WIN.bottom + 60, C.red);
  // the woven silk portrait of Jacquard that Babbage liked to show his guests
  const pf = rect(420, -600, 200, 250);
  p.fill(pf, C.gold, { w: 8, p: 1, passes: 1 });
  p.fill(rect(440, -580, 160, 210), C.ash, { w: 8, p: 1, passes: 1 });
  p.clip(rect(440, -580, 160, 210), () => {
    for (let y = -580; y < -370; y += 6) p.pen([[440, y], [600, y]], { ink: 'light', w: 1, p: 0.3, dots: false, wobble: 0 });
  });
  // woven in greys: Jacquard in three-quarter view, dark coat, white cravat, cap
  const jCoat = smooth(
    [
      [456, -370],
      [468, -438],
      [496, -454],
      [548, -454],
      [574, -436],
      [584, -370],
    ],
    false,
    1
  );
  p.fill(jCoat, C.charcoal, { w: 4.5, p: 0.94, passes: 1, lit: 0 });
  // high 1830s notched lapels & folded white silk cravat
  p.fill([[502, -456], [538, -456], [530, -404], [512, -404]], C.paper, { w: 3, p: 0.96, passes: 1, lit: 0 });
  p.pen([[496, -452], [511, -406], [521, -424], [531, -406], [546, -452]], {
    ink: 'dark',
    w: 1.2,
    p: 0.72,
    dots: false,
  });
  const jh = smooth(
    [
      [494, -514],
      [512, -532],
      [538, -526],
      [549, -504],
      [547, -482],
      [536, -460],
      [516, -456],
      [498, -470],
      [491, -492],
    ],
    true,
    2
  );
  p.fill(jh, mix(C.ivory, C.mist, 0.45), { w: 3.5, p: 0.94, passes: 1, lit: 0 });
  p.scribble(ellipse(503, -486, 9, 20, 12), { color: C.ash, w: 2.5, p: 0.48, alpha: 0.5, maxRows: 6 });
  // silver-grey temple curls & weaver's cap
  p.fill(smooth([[488, -496], [486, -518], [500, -526], [498, -482]], true, 1), C.slate, {
    w: 2.8,
    p: 0.92,
    passes: 1,
    lit: 0,
  });
  const jCap = smooth([[487, -518], [504, -542], [538, -540], [552, -520], [520, -523]], true, 1);
  p.fill(jCap, C.charcoal, { w: 3, p: 0.94, passes: 1, lit: 0 });
  p.outline(jCap, { ink: 'dark', w: 1.1, p: 0.7 });
  // expressive grisaille portrait eyes, brows, nose, and gentle mouth
  for (const [ex, ey] of [
    [514, -495],
    [535, -494],
  ] as const) {
    p.pen([[ex - 4.5, ey - 5.5], [ex, ey - 7], [ex + 4, ey - 5.5]], { ink: 'dark', w: 1.1, p: 0.72, dots: false });
    p.dot(ex, ey, 2.3, 'dark', 0.92);
    p.dot(ex - 0.7, ey - 0.8, 0.75, C.ivory, 0.9);
  }
  p.pen([[526, -494], [531, -480], [525, -477]], { ink: 'dark', w: 1.15, p: 0.75, dots: false });
  p.pen([[516, -469], [525, -467], [534, -469]], { ink: 'dark', w: 1.15, p: 0.7, dots: false });
  p.outline(jh, { ink: 'dark', w: 1.1, p: 0.68 });
  // the weave runs over everything
  p.clip(rect(440, -580, 160, 210), () => {
    for (let y = -580; y < -370; y += 5) p.pen([[440, y], [600, y]], { ink: C.paper, w: 0.8, p: 0.25, dots: false, wobble: 0 });
  });
  p.outline(pf, { w: 2, p: 0.8 });
  // the engine fragment under the wheel, with its columns of figure wheels
  engine(p, P.x, 360, 300, 260);
  p.wax([[P.x - 120, P.y + 150], [P.x - 120, 100]], C.bronze, { w: 14, p: 1, hand: 0 });
  p.wax([[P.x + 120, P.y + 150], [P.x + 120, 100]], C.bronze, { w: 14, p: 1, hand: 0 });

  // a small train of cut brass wheels turning against the panelling, meshed with each other
  const { rig: gearRig } = p.puppet('engine-gears', { rho: 1 });
  const gA = gearRig.bone('gearA', { at: [-352, 118] });
  const gB = gearRig.bone('gearB', { at: [-262, 118] });
  const drawGear = (cx: number, cy: number, r: number, teeth: number, phase: number, color: string) => {
    const pts: Pt[] = [];
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = phase + i * step;
      for (const [k, d] of [[-0.3, -4], [-0.17, 5], [0.17, 5], [0.3, -4]] as const) pts.push([cx + Math.cos(a + k * step) * (r + d), cy + Math.sin(a + k * step) * (r + d)]);
    }
    p.fill(pts, color, { w: 5, p: 1, passes: 1, lit: 0 });
    p.outline(pts, { ink: 'sepia', w: 1.6, p: 0.8 });
    p.pen(circle(cx, cy, r * 0.72, 28), { ink: shade(color, -0.4), w: 1.3, p: 0.6, closed: true, dots: false });
    // four spokes cut between the rim and the hub
    for (let i = 0; i < 4; i++) {
      const a = phase + (i * Math.PI) / 2;
      const slot = [[a + 0.28, 0.64], [a + 1.29, 0.64], [a + 1.02, 0.32], [a + 0.55, 0.32]].map(([t, q]) => [cx + Math.cos(t) * r * q, cy + Math.sin(t) * r * q] as Pt);
      p.fill(slot, mix(C.plum, C.night, 0.35), { w: 3, p: 1, passes: 1, lit: 0 });
    }
    p.spot(cx, cy, r * 0.14, shade(color, -0.35));
  };
  p.bind(gearRig.rigid(gA), () => drawGear(-352, 118, 50, 16, 0, C.brass));
  p.bind(gearRig.rigid(gB), () => drawGear(-262, 118, 37.5, 12, Math.PI / 12, C.bronze));
  p.tick((t) => {
    gearRig.set(gA, { rot: t * 0.36 });
    gearRig.set(gB, { rot: -t * 0.48 });
  });

  // ---------------------------------------------------------------- the way in: the great wheel
  p.portal();
  p.layer('veil', { veil: true });
  const face = GEAR;
  p.fill(face, C.brass, { w: 12, p: 1, angle: 30 });
  // the web between rim and hub is cast thinner: a darker, hammered field with its own lit lip
  const web = circle(P.x, P.y, 138, 48);
  p.fill(web, mix(C.bronze, C.brass, 0.35), { w: 9, p: 1, angle: -34, lit: 0.7 });
  p.pen(arc(P.x, P.y, 132, 132, Math.PI * 0.15, Math.PI * 0.95, 26), { ink: mix(C.brass, C.ivory, 0.5), w: 2, p: 0.6, dots: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const spoke: Pt[] = [
      [P.x + Math.cos(a - 0.12) * 40, P.y + Math.sin(a - 0.12) * 40],
      [P.x + Math.cos(a - 0.05) * 140, P.y + Math.sin(a - 0.05) * 140],
      [P.x + Math.cos(a + 0.05) * 140, P.y + Math.sin(a + 0.05) * 140],
      [P.x + Math.cos(a + 0.12) * 40, P.y + Math.sin(a + 0.12) * 40],
    ];
    p.fill(spoke, C.gold, { w: 5, p: 1, passes: 1 });
    p.outline(spoke, { w: 1.6, p: 0.7 });
  }
  p.outline(circle(P.x, P.y, 140, 48), { w: 2, p: 0.7 });
  const hub = circle(P.x, P.y, 40, 24);
  p.fill(hub, C.bronze, { w: 5, p: 1, passes: 1 });
  p.outline(hub, { w: 2, p: 0.85 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    p.dot(P.x + Math.cos(a) * 150, P.y + Math.sin(a) * 150, 5, C.bronze);
  }

  // the teeth, and two small wheels turning against it
  p.layer('rim');
  p.wax([...GEAR, GEAR[0]], C.bronze, { w: 10, p: 0.9, hand: 0 });
  p.pen([...GEAR, GEAR[0]], { ink: 'dark', w: 2.4, p: 0.9, dots: false });
  const small: Array<[Pt, number, number, string]> = [
    [[P.x + GEAR_R + 64, P.y - 120], 80, -0.55, C.gold],
    [[P.x - GEAR_R - 40, P.y + 110], 60, 0.75, C.brass],
  ];
  small.forEach(([c, r, spin, color], i) => {
    p.layer(`cog${i}`, { anim: { pivot: c, spin } });
    gear(p, c[0], c[1], r, Math.round(r / 7), color, 0, { spokes: 4 });
  });

  // ---------------------------------------------------------------- Ada and Babbage
  p.layer('candle-glow', { rho: 1.2 });
  candleHalo(p, -120, 290, 70);
  workshop(p, ID);
  p.layer('near', { rho: 1.2 });
  table(p, -280, 500, 440, 200, C.cocoa);
  const notes: Pt[] = [[-410, 285], [-200, 275], [-190, 320], [-405, 330]];
  p.fill(notes, C.ivory, { w: 5, p: 1, passes: 1 });
  p.outline(notes, { ink: 'sepia', w: 1.6, p: 0.8 });
  p.text('Nota G:  B₇ = −1/30', -305, 302, { size: 24, ink: 'sepia', rot: -0.04 });
  for (let i = 0; i < 5; i++) card(p, -150 + i * 18, 280 - i * 6, 120, -0.05, `desk${i}`);
  p.layer('candle', { rho: 1.2 });
  candle(p, -120, 290, 70, { halo: false });
  p.layer('near');
  p.glaze(ellipse(-478, 496, 94, 16, 20), C.indigo, 0.2);
  draw_actor(p, 'ada', -478, 498, 375);
  p.layer('near');
  // the crank
  p.wax([[P.x + 160, 200], [P.x + 260, 200]], C.slate, { w: 14, p: 1 });
  const crank = { pivot: [P.x + 260, 200] as Pt, spin: 1.2, grip: [0, -60] as Pt };
  p.layer('crank', { rho: 1.2, anim: crank });
  p.wax([[P.x + 260, 200], [P.x + 260, 140]], C.slate, { w: 12, p: 1, hand: 0 });
  p.spot(P.x + 260, 140, 12, C.charcoal);
  p.layer('near');
  p.glaze(ellipse(424, 498, 86, 15, 22), C.indigo, 0.16);
  p.glaze(ellipse(424, 496, 56, 9, 18), C.umber, 0.18);
  draw_actor(p, 'babbage', 424, 502, 465, 1.2, crank);
  p.layer('near');
  p.layer('cat', { rho: 1.2, anim: { pivot: [120, 540], rot: [0.03, 3, 0.5] } });
  cat(p, 120, 550, 80, C.ivory, -1);

  // ---------------------------------------------------------------- foreground: a chain of cards across the floor
  motes(p, 'dust', { x0: -760, x1: -420, y0: -420, y1: 120 }, 26, { rho: 1.15, color: C.ivory });
  p.layer('fore', { rho: 1.45 });
  for (let i = 0; i < 14; i++) card(p, -620 + i * 92, 700 + Math.sin(i * 0.9) * 40, 110, Math.cos(i * 0.9) * 0.35, `chain${i}`);
  const hat: Pt[] = [[480, 760], [500, 640], [600, 640], [620, 760]];
  p.fill(hat, C.charcoal, { w: 6, p: 1, passes: 1 });
  p.fill(ellipse(550, 764, 110, 20, 20), C.charcoal, { w: 5, p: 1, passes: 1 });
  p.wax([[502, 735], [618, 735]], C.red, { w: 10, p: 1, hand: 0 });
  p.outline(hat, { w: 1.8, p: 0.8 });
  void R;

  // the snail and the five notches that turn up in every drawing
  snail(p, 260, 160, 15, { f: -1 });
  tally(p, 318, 112, 22, { ink: C.cream });
}

export const lovelace: SceneDef = {
  id: ID,
  hole: GEAR,
  draw,
  paper: '#e8dcc4',
  atmos: { haze: '#c9c6be', light: [0.45, -0.89], grade: { tint: '#b89464', amount: 0.1, sat: 1.02 } },
};
