import { workshop } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, arc, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import { crayonCloth, crayonHair, crayonSkin, hairInkOf, skinInkOf } from '../kit/craft';
import { floor, groundShadow, house, skirting, wainscot, woodGrain } from '../kit/build';
import { cloud, sky, tree } from '../kit/nature';
import { book, miteredFrame } from '../kit/props';
import { motes } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'noether';
const P = portalOf(ID);
const HALF = 154;

/** A square chalked on the blackboard, turned a little: the way through. */
const SQUARE: Pt[] = (() => {
  const a = -0.05;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return ([[-1, 1], [-1, -1], [1, -1], [1, 1]] as const).map(([u, v]) => [P.x + (u * c - v * s) * HALF, P.y + (u * s + v * c) * HALF] as Pt);
})();
const BOARD = { x0: -600, x1: 540, y0: -470, y1: 110 };
const WIN = { x0: 600, x1: 820, y0: -520, y1: 40 };
const CHALK = '#f4f1e6';

function gottingen(p: Painter): void {
  sky(p, [{ t: 0, color: C.sky }, { t: 0.6, color: C.mist }, { t: 1, color: C.butter }], 200);
  cloud(p, 720, -420, 200, 60, { under: C.blush });
  // St. Johannis with its two towers
  for (const x of [660, 780]) {
    const t = rect(x - 40, -300, 80, 420);
    p.fill(t, C.stone, { w: 8, angle: 88, p: 1 });
    p.outline(t, { w: 1.8, p: 0.8 });
    const roof: Pt[] = [[x - 46, -300], [x, -430], [x + 46, -300]];
    p.fill(roof, C.teal, { w: 6, p: 1, passes: 1 });
    p.outline(roof, { w: 1.8, p: 0.8 });
    for (const yy of [-250, -160, -70]) {
      const w = archWin(x, yy);
      p.fill(w, C.charcoal, { w: 4, p: 1, passes: 1 });
    }
    p.fill(circle(x, -330, 14, 16), C.ivory, { w: 3, p: 1, passes: 1 });
    p.outline(circle(x, -330, 14, 16), { w: 1.4, p: 0.8 });
  }
  for (let i = 0; i < 4; i++) house(p, 560 + i * 100, 130, 96, 140, { wall: [C.cream, C.peach, C.butter][i % 3], roof: C.brick, windows: 2, floors: 2, timber: true, seed: `g${i}` });
  tree(p, 600, 150, 200, { kind: 'round', colors: [C.leaf, C.grass], seed: 'gt' });
}

function archWin(x: number, y: number): Pt[] {
  return [[x - 12, y + 30], [x - 12, y], ...arc(x, y, 12, 12, Math.PI, Math.PI * 2, 8), [x + 12, y + 30]] as Pt[];
}

/** A hand-chalked line that overshoots its ends a little. */
function chalkLine(p: Painter, a: Pt, b: Pt, w = 7): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const pts: Pt[] = Array.from({ length: 9 }, (_, i) => [a[0] - dx * 0.04 + dx * 1.08 * (i / 8), a[1] - dy * 0.04 + dy * 1.08 * (i / 8)] as Pt);
  p.wax(pts, CHALK, { w, p: 0.75, hand: 0.4 });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- Göttingen through the tall window
  p.layer('town', { rho: 0.72 });
  gottingen(p);

  // ---------------------------------------------------------------- the lecture room
  p.layer('main');
  for (const piece of [rect(-820, -820, 1640, WIN.y0 + 820), rect(-820, WIN.y1, 1640, 180 - WIN.y1), rect(-820, WIN.y0, WIN.x0 + 820, WIN.y1 - WIN.y0)]) p.fill(piece, C.cream, { w: 22, angle: 80, p: 0.95, len: 260 });
  // a painted board dado, scuffed by a generation of chairs, under a rail
  const DADO = mix(C.forest, C.teal, 0.2);
  wainscot(p, 60, 180, DADO, { kind: 'boards', seed: 'noether' });
  floor(p, 180, 820, C.ochre, { kind: 'planks', vx: 0, ink: shade(C.ochre, -0.5) });
  skirting(p, 180, DADO, C.ochre);
  for (const fr of [rect(WIN.x0 - 22, WIN.y0 - 22, WIN.x1 - WIN.x0 + 60, 22), rect(WIN.x0 - 22, WIN.y0, 22, WIN.y1 - WIN.y0), rect(WIN.x0 - 40, WIN.y1, 300, 26)]) {
    p.clip(fr, () => p.fill(fr, C.ivory, { w: 6, p: 1, passes: 1 }));
    p.outline(fr, { w: 1.8, p: 0.8 });
  }
  for (const yy of [WIN.y0 + 180, WIN.y0 + 370]) p.wax([[WIN.x0, yy], [820, yy]], C.ivory, { w: 10, p: 1, hand: 0 });

  // the great Göttingen blackboard: clipped slate surface, 4-rail mitered oak frame, 3D chalk tray, chalk sticks & felt eraser
  const bw = BOARD.x1 - BOARD.x0;
  const bh = BOARD.y1 - BOARD.y0;
  const board = rect(BOARD.x0, BOARD.y0, bw, bh);
  p.clip(board, () => {
    p.fill(board, '#253f34', { w: 16, p: 1, angle: 20, cross: true, under: 0.94 });
    for (let i = 0; i < 12; i++) {
      const cx = BOARD.x0 + 60 + R() * (bw - 120);
      const cy = BOARD.y0 + 40 + R() * (bh - 80);
      p.wax([[cx - 50, cy], [cx + 50, cy + (R() - 0.5) * 10]], '#648375', { w: 18, p: 0.36, alpha: 0.42 });
    }
    // inner oak frame bevel shadow along top and left edges of the slate
    p.glaze(rect(BOARD.x0, BOARD.y0, bw, 12), C.night, 0.26);
    p.glaze(rect(BOARD.x0, BOARD.y0, 12, bh), C.night, 0.22);
  });
  miteredFrame(p, BOARD.x0, BOARD.y0, bw, bh, 17, C.umber);

  // symmetries on one side, what they conserve on the other
  const left = ['simetría', '⟷ conservación', '', 'tiempo', 'traslación', 'rotación'];
  const right = ['', '', '', '→ energía', '→ momento', '→ momento angular'];
  left.forEach((t, i) => t && p.text(t, BOARD.x0 + 36, BOARD.y0 + 56 + i * 52, { size: 34, ink: CHALK, align: 'left' }));
  right.forEach((t, i) => t && p.text(t, P.x + HALF + 36, BOARD.y0 + 56 + i * 52, { size: 30, ink: CHALK, align: 'left' }));
  p.text('dQ / dt = 0', BOARD.x0 + 60, BOARD.y0 + 56 + 7 * 52, { size: 40, ink: CHALK, align: 'left' });
  p.wax([[BOARD.x0 + 50, BOARD.y0 + 56 + 7 * 52 + 30], [BOARD.x0 + 270, BOARD.y0 + 56 + 7 * 52 + 26]], CHALK, { w: 4, p: 0.7, hand: 0.4 });
  p.text('Invariante Variationsprobleme, 1918', BOARD.x0 + 36, BOARD.y1 - 30, { size: 22, ink: CHALK, align: 'left' });

  // 3D grooved oak chalk ledge with under-brackets, colored/white chalk sticks, and wood-and-felt blackboard eraser
  const ledgeTop = BOARD.y1 + 16;
  const ledge = rect(BOARD.x0 - 22, ledgeTop, bw + 44, 15);
  p.glaze(rect(BOARD.x0 - 18, ledgeTop + 15, bw + 36, 9), C.night, 0.24);
  p.clip(ledge, () => {
    p.fill(ledge, shade(C.umber, -0.06), { w: 4, p: 1, passes: 1 });
    p.pencil([[BOARD.x0 - 20, ledgeTop + 2.5], [BOARD.x1 + 20, ledgeTop + 2.5]], mix(C.umber, C.ivory, 0.3), {
      w: 1.8,
      p: 0.75,
      hand: 0.05,
    });
  });
  p.outline(ledge, { ink: shade(C.umber, -0.55), w: 1.8, p: 0.88 });
  for (const bx of [BOARD.x0 + 90, (BOARD.x0 + BOARD.x1) / 2, BOARD.x1 - 90]) {
    const brk: Pt[] = [[bx - 10, ledgeTop + 15], [bx + 10, ledgeTop + 15], [bx + 5, ledgeTop + 28], [bx - 5, ledgeTop + 28]];
    p.clip(brk, () => p.fill(brk, shade(C.umber, -0.22), { w: 3, p: 1, passes: 1 }));
    p.outline(brk, { ink: C.night, w: 1.2, p: 0.8 });
  }
  const chalkCols = [C.ivory, C.ivory, '#f4d98c', '#e6a49a'];
  for (let i = 0; i < 4; i++) {
    const cx0 = -295 + i * 44;
    p.wax([[cx0, ledgeTop - 2.5], [cx0 + 23, ledgeTop - 2.5]], chalkCols[i], { w: 5.5, p: 0.98, hand: 0.04 });
    p.outline(rect(cx0 - 1, ledgeTop - 5.2, 25, 5.4), { ink: '#7d7569', w: 0.95, p: 0.65 });
  }
  // layered felt-and-beechwood chalkboard eraser resting on the right side of the ledge
  const erX = 52;
  const erFelt = rect(erX, ledgeTop - 10, 56, 10);
  const erWood = rect(erX + 2, ledgeTop - 18, 52, 8);
  p.clip(erFelt, () => p.fill(erFelt, '#4d535c', { w: 3, p: 1, passes: 1 }));
  for (const fy of [ledgeTop - 7, ledgeTop - 4]) {
    p.pen([[erX + 1, fy], [erX + 55, fy]], { ink: C.ivory, w: 0.9, p: 0.55, dots: false });
  }
  p.outline(erFelt, { ink: C.night, w: 1.2, p: 0.82 });
  p.clip(erWood, () => p.fill(erWood, C.bark, { w: 3, p: 1, passes: 1 }));
  p.outline(erWood, { ink: 'sepia', w: 1.2, p: 0.85 });

  // 12fps live rotating symmetry sphere chalked on the Gottingen blackboard
  p.live('noether-sym-live', { rho: 1 }, (lp, t) => {
    const cx = -340;
    const cy = -120;
    const r = 46;
    lp.compass(cx, cy, r, { ink: 'white', w: 1.8, tool: 'liner', boil: 0.3 });
    for (let k = 0; k < 3; k++) {
      const a = (t * 0.55 + (k * Math.PI) / 3) % Math.PI;
      const rx = Math.max(4, Math.abs(Math.cos(a)) * r);
      const mer = ellipse(cx, cy, rx, r, 18);
      lp.gel(mer, C.ivory, { w: 1.3, p: 0.65, closed: true, hand: 0.15, boil: 0.3 });
    }
  });

  // ---------------------------------------------------------------- the way in: a sphere chalked in the square
  p.portal();
  p.layer('veil', { veil: true });
  p.fill(offset(SQUARE, 8), '#2f4a3e', { w: 16, p: 1, angle: 20, cross: true, under: 0.9 });
  p.pen(ellipse(P.x, P.y, 112, 112, 56), { ink: CHALK, w: 4, p: 0.9, dots: false, closed: true });
  p.pen(ellipse(P.x, P.y, 112, 34, 48), { ink: CHALK, w: 3, p: 0.8, dots: false, closed: true });
  p.pen(ellipse(P.x, P.y, 40, 112, 48), { ink: CHALK, w: 2.4, p: 0.7, dots: false, closed: true });
  p.pen(arc(P.x, P.y - 132, 60, 16, Math.PI * 0.1, Math.PI * 0.95, 16), { ink: CHALK, w: 3, p: 0.85, dots: false });
  p.pen([[P.x - 54, P.y - 128], [P.x - 66, P.y - 136], [P.x - 52, P.y - 142]], { ink: CHALK, w: 3, p: 0.85, dots: false });
  p.pen([[P.x, P.y - 150], [P.x, P.y + 150]], { ink: CHALK, w: 2, p: 0.6, dots: false });
  for (let i = 0; i < 10; i++) {
    const a = R() * Math.PI * 2;
    p.glaze(ellipse(P.x + Math.cos(a) * 60, P.y + Math.sin(a) * 60, 20, 8, 10, a), CHALK, 0.12);
  }

  // the square itself, in thick chalk
  p.layer('rim');
  for (let i = 0; i < 4; i++) chalkLine(p, SQUARE[i], SQUARE[(i + 1) % 4], 10);

  // ---------------------------------------------------------------- Emmy Noether at the board
  workshop(p, ID);
  p.layer('near', { rho: 1.2 });
  const lectern: Pt[] = [[220, 500], [250, 250], [410, 250], [440, 500]];
  const lecternTop: Pt[] = [[236, 238], [424, 238], [416, 254], [244, 254]];
  groundShadow(p, 330, 504, 140, 12);
  p.clip(lectern, () => {
    p.fill(lectern, C.umber, { w: 10, angle: 88, p: 1 });
    p.glaze(rect(360, 250, 84, 250), C.night, 0.22);
    for (const [x0, y0] of [[262, 280], [262, 390]]) {
      const panel: Pt[] = [[x0, y0], [x0 + 136, y0], [x0 + 142, y0 + 88], [x0 - 6, y0 + 88]];
      p.glaze(panel, shade(C.umber, -0.35), 0.16);
      p.outline(panel, { ink: shade(C.umber, -0.45), w: 1.5, p: 0.72 });
    }
  });
  p.outline(lectern, { ink: shade(C.umber, -0.55), w: 2, p: 0.86 });
  p.clip(lecternTop, () => p.fill(lecternTop, shade(C.umber, 0.12), { w: 4, p: 1, passes: 1 }));
  p.outline(lecternTop, { ink: shade(C.umber, -0.55), w: 1.7, p: 0.86 });
  book(p, 330, 220, 200, 90, { cover: C.brick, left: ['Invariante', 'Variations-'], right: ['probleme', '1918'], size: 20 });
  p.glaze(ellipse(151, 500, 86, 15, 22), C.indigo, 0.16);
  p.glaze(ellipse(151, 498, 56, 9, 18), C.umber, 0.18);
  draw_actor(p, 'noether', 151, 502, 455);

  // ---------------------------------------------------------------- students, seen from behind
  motes(p, 'chalk', { x0: -520, x1: 480, y0: 120, y1: 300 }, 28, { rho: 1.15, color: C.ivory, size: 2 });
  p.layer('fore', { rho: 1.35 });
  // the back row is raised into the frame, so the lecture is watched over the
  // students' heads and shoulders, not over the tops of five domes of hair
  p.at({ y: -84 }, () => {
  // a long desk of oak, its top worn pale where elbows rest, an inkwell at each place
  const desk = rect(-820, 620, 1640, 200);
  p.fill(desk, C.cocoa, { w: 14, p: 1, angle: 2 });
  p.fill(rect(-820, 620, 1640, 26), shade(C.cocoa, 0.18), { w: 6, p: 1, passes: 1, angle: 1 });
  woodGrain(p, rect(-820, 650, 1640, 170), C.cocoa, { vertical: false, n: 6, seed: 'desk' });
  p.pen([[-820, 646], [820, 646]], { w: 1.4, p: 0.7, dots: false });
  p.outline(desk, { w: 2, p: 0.8 });
  const students: Array<[number, string, string, 'short' | 'bob' | 'bun', string]> = [
    [-660, C.charcoal, C.umber, 'short', C.skin1],
    [-390, C.forest, C.cocoa, 'bob', C.skin2],
    [-110, C.brick, C.ochre, 'short', C.skin1],
    [440, C.slate, C.charcoal, 'bun', C.skin2],
    [710, C.plum, C.umber, 'short', C.skin1],
  ];
  for (const [x, coat, hair, style, skin] of students) {
    // subtle inward lean toward Noether's blackboard
    const lean = x < -100 ? 6 : x > 250 ? -6 : 2;
    const back = smooth(
      [
        [x - 108, 620],
        [x - 96, 542],
        [x - 44 + lean * 0.4, 514],
        [x + 44 + lean * 0.4, 514],
        [x + 96, 542],
        [x + 108, 620],
      ],
      false,
      2
    );
    crayonCloth(p, back, coat, 1.25, { edge: 1.75, angle: 78, maxRows: 14, seed: `stbk${x}` });
    p.pen([[x + lean * 0.3, 528], [x + 1, 620]], { ink: shade(coat, -0.45), w: 1.4, p: 0.65, dots: false });

    const collar: Pt[] = smooth(
      [
        [x - 38 + lean * 0.5, 518],
        [x + lean * 0.5, 532],
        [x + 38 + lean * 0.5, 518],
        [x + 32 + lean * 0.6, 503],
        [x - 32 + lean * 0.6, 503],
      ],
      true,
      1
    );
    crayonCloth(p, collar, style === 'bun' || style === 'bob' ? C.ivory : shade(coat, -0.16), 1.0, {
      edge: 1.4,
      maxRows: 6,
      hatch: false,
      seed: `stcl${x}`,
    });

    const hx = x + lean;
    if (style !== 'bob') {
      for (const s of [-1, 1]) {
        const ear = ellipse(hx + s * 56, 480, 9, 14, 12);
        crayonSkin(p, ear, shade(skin, -0.06), 0.95, { edge: 1.4, maxRows: 6, shadow: false, seed: `ster${x}${s}` });
        p.pen([[hx + s * 55, 475], [hx + s * 58, 480], [hx + s * 55, 486]], {
          ink: skinInkOf(skin),
          w: 1.0,
          p: 0.55,
          dots: false,
        });
      }
    }

    // nape & lower head
    const head = ellipse(hx, 464, 55, 60, 24);
    crayonSkin(p, head, skin, 1.1, { edge: 1.65, maxRows: 11, seed: `sthd${x}` });

    // sculpted back-of-head hair crown with combed directional strands
    const hairShape =
      style === 'bob'
        ? smooth(
            [
              [hx - 61, 502],
              [hx - 62, 444],
              [hx - 36, 402],
              [hx + 36, 402],
              [hx + 62, 444],
              [hx + 61, 502],
              [hx + 24, 508],
              [hx - 24, 508],
            ],
            true,
            2
          )
        : smooth(
            [
              [hx - 57, 486],
              [hx - 59, 440],
              [hx - 34, 401],
              [hx + 34, 401],
              [hx + 59, 440],
              [hx + 57, 486],
              [hx + 30, 505],
              [hx, 510],
              [hx - 30, 505],
            ],
            true,
            2
          );
    crayonHair(p, hairShape, hair, 1.15, { edge: 1.75, angle: 86, maxRows: 14, seed: `sthr${x}` });
    // combed strands falling from the crown, and the window's sheen on the lit side
    for (let k = -2; k <= 2; k++) {
      const top = style === 'bun' ? 428 : 414;
      p.pen(spline([[hx + k * 7, top], [hx + k * 17, 452], [hx + k * 21, style === 'bob' ? 500 : 492]], 6), { ink: hairInkOf(hair), w: 1.1, p: 0.5, dots: false });
    }
    p.pen(arc(hx, 450, 44, 42, -1.3, -0.4, 8), { ink: shade(hair, 0.4), w: 2.6, p: 0.6, dots: false });

    if (style === 'bun') {
      const bun = circle(hx, 406, 24, 16);
      crayonHair(p, bun, hair, 1.0, { edge: 1.6, maxRows: 9, seed: `stbn${x}` });
      p.wax([[hx - 29, 412], [hx + 29, 402]], C.brass, { w: 3.2, p: 0.92, hand: 0.1 });
      p.pen(arc(hx, 406, 15, 15, 0.3, 2.7, 8), { ink: hairInkOf(hair), w: 1.2, p: 0.65, dots: false });
    }
    // open stitched student exercise notebook, fountain pen with gold nib, and faceted glass inkwell
    const nbCover: Pt[] = [[x + 6, 650], [x + 134, 646], [x + 138, 725], [x + 8, 729]];
    p.glaze([[x + 10, 654], [x + 138, 650], [x + 142, 729], [x + 12, 733]], C.night, 0.22);
    p.clip(nbCover, () => p.fill(nbCover, '#27384c', { w: 3.5, p: 1, passes: 1 }));
    p.outline(nbCover, { ink: C.night, w: 1.3, p: 0.8 });

    for (const s of [-1, 1]) {
      const xMid = x + 72;
      const pg: Pt[] = smooth(
        s < 0
          ? [[xMid, 652], [x + 40, 648], [x + 10, 651], [x + 12, 722], [x + 42, 719], [xMid, 723]]
          : [[xMid, 652], [x + 102, 646], [x + 131, 648], [x + 134, 719], [x + 104, 716], [xMid, 723]],
        true,
        1
      );
      p.clip(pg, () => {
        p.fill(pg, C.ivory, { w: 3.8, p: 1, passes: 1 });
        p.glaze(rect(s < 0 ? xMid - 11 : xMid, 646, 11, 80), C.umber, 0.2);
      });
      p.outline(pg, { ink: 'sepia', w: 1.2, p: 0.75 });
    }
    p.pen([[x + 71, 651], [x + 73, 723]], { ink: 'sepia', w: 1.35, p: 0.8, dots: false });
    for (let k = 0; k < 4; k++) {
      p.pen([[x + 18, 662 + k * 14], [x + 63 - (k % 2) * 8, 661 + k * 14]], { ink: mix(C.lapis, C.night, 0.35), w: 1.2, p: 0.68, dots: false, wobble: 0.16 });
      p.pen([[x + 80, 660 + k * 14], [x + 124 - ((k + 1) % 2) * 10, 659 + k * 14]], { ink: mix(C.lapis, C.night, 0.35), w: 1.2, p: 0.68, dots: false, wobble: 0.16 });
    }

    // ebonite fountain pen with gold barrel ring & pointed nib resting across the lower corner
    p.wax([[x + 102, 699], [x + 150, 677]], '#1e222b', { w: 4.8, p: 0.98, hand: 0.05 });
    p.liner([[x + 102, 698], [x + 150, 676]], '#4a5568', { w: 1.1, p: 0.72 });
    p.wax([[x + 118, 692], [x + 122, 690]], C.gold, { w: 5.0, p: 0.96, hand: 0 });
    p.fill([[x + 102, 697], [x + 92, 703], [x + 104, 701]], C.gold, { w: 1.6, p: 1, passes: 1 });
    p.pen([[x + 92, 703], [x + 102, 699]], { ink: C.umber, w: 0.9, p: 0.8, dots: false });

    // faceted glass academic inkwell with dark blue-black ink reservoir & brass collar
    const iwX = x - 70;
    const iwY = 656;
    p.glaze(ellipse(iwX + 2, iwY + 12, 22, 7, 14), C.night, 0.24);
    const glassBody: Pt[] = [
      [iwX - 16, iwY - 12],
      [iwX + 16, iwY - 12],
      [iwX + 20, iwY - 4],
      [iwX + 19, iwY + 11],
      [iwX - 19, iwY + 11],
      [iwX - 20, iwY - 4],
    ];
    p.clip(glassBody, () => {
      p.fill(glassBody, '#c9d7dc', { w: 3, p: 0.92, passes: 1 });
      p.fill(rect(iwX - 16, iwY - 1, 32, 11), '#18243a', { w: 2.8, p: 0.95, passes: 1 });
      p.gel([[iwX - 13, iwY - 9], [iwX - 13, iwY + 8]], C.white, { w: 2.0, p: 0.9, alpha: 0.82, hand: 0.05 });
      p.pen([[iwX + 8, iwY - 11], [iwX + 9, iwY + 10]], { ink: '#7e909a', w: 1.0, p: 0.6, dots: false });
    });
    p.outline(glassBody, { ink: '#47545e', w: 1.3, p: 0.82 });
    const neck = ellipse(iwX, iwY - 13, 10, 4, 12);
    p.scribble(neck, { color: C.brass, w: 2, p: 0.95, maxRows: 4 });
    p.outline(neck, { ink: C.umber, w: 1.1, p: 0.84 });
    p.dot(iwX, iwY - 13.5, 4.2, C.night, 0.96);
  }
  });
  void shade;

  // the snail and the five notches that turn up in every drawing
  snail(p, -200, 112, 14, { f: 1 });
  tally(p, 330, 40, 30, { ink: C.ivory });
}

export const noether: SceneDef = {
  id: ID,
  hole: SQUARE,
  draw,
  paper: '#efe7d5',
  atmos: { haze: '#e2dfd2', light: [0.76, -0.65], grade: { tint: '#a69878', amount: 0.08, sat: 1.02 } },
};
