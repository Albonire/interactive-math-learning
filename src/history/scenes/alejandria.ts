import { courtyard } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, circle, ellipse, rect, spline } from '../engine/geom';
import { birdRig } from '../kit/life';
import { liveFlame, liveWaterRipples } from '../kit/paint';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { lerp, rng } from '../engine/rng';
import { birds, cloud, sky, water } from '../kit/nature';
import { column, shelf } from '../kit/build';
import { miteredFrame, potPlant, ship } from '../kit/props';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'alejandria';
const P = portalOf(ID);

/** Elements I.1 on the board: AB, the two circles, and the triangle ABΓ. */
const SIDE = 532;
const INR = SIDE / (2 * Math.sqrt(3));
const A: Pt = [P.x - SIDE / 2, P.y + INR];
const B: Pt = [P.x + SIDE / 2, P.y + INR];
const G: Pt = [P.x, P.y + INR - (SIDE * Math.sqrt(3)) / 2];
const TRI: Pt[] = [A, G, B];
const BOARD = { x0: P.x - 390, x1: P.x + 390, y0: G[1] - 50, y1: A[1] + 44 };

/**
 * The Pharos while it was being built (c. 300 to 280 BC): the square lower tier done,
 * the octagonal one rising in courses, wrapped in scaffolding, with a crane lifting a block.
 */
function pharos(p: Painter, x: number, y: number, h: number): void {
  const R = rng('pharos-works');
  p.glaze(ellipse(x, y + 4, h * 0.26, 10, 18), C.umber, 0.22);
  const tier = (yy: number, w: number, th: number, c: string, ragged: boolean): void => {
    const top: Pt[] = [];
    const steps = 6;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const lift = ragged ? (k % 2 ? 0 : th * 0.08) + R() * th * 0.04 : 0;
      top.push([x - w * 0.44 + w * 0.88 * t, yy - th + lift]);
    }
    const block: Pt[] = [[x - w / 2, yy], ...top, [x + w / 2, yy]];
    p.fill(block, c, { w: 8, angle: 85, p: 1 });
    p.clip(block, () => {
      p.fill([[x + w * 0.08, yy], [x + w * 0.06, yy - th], [x + w * 0.48, yy - th], [x + w * 0.52, yy]], shade(c, -0.14), { w: 6, angle: 85, p: 0.72, passes: 1, under: 0.2 });
      for (let row = 1; row < 6; row++) {
        const ry = yy - (th * row) / 6;
        p.pen([[x - w * 0.5, ry], [x + w * 0.5, ry]], { ink: 'sepia', w: 1.1, p: 0.32, dots: false });
        const off = (row % 2) * 0.5;
        for (let k = 0; k < 5; k++) {
          const bx = x - w * 0.5 + w * ((k + off) / 5);
          p.pen([[bx, ry], [bx, ry + th / 6]], { ink: 'sepia', w: 0.9, p: 0.25, dots: false });
        }
      }
    });
    p.outline(block, { w: 1.8, p: 0.78, ink: 'sepia' });
  };
  const w0 = h * 0.34;
  const t0 = h * 0.5;
  tier(y, w0, t0, C.ivory, false);
  // finished cornice and three small windows on the lower tier
  const cornice = rect(x - w0 * 0.5, y - t0 - 6, w0, 7);
  p.fill(cornice, shade(C.ivory, -0.06), { w: 4, p: 0.95, passes: 1 });
  p.outline(cornice, { w: 1.4, p: 0.65, ink: 'sepia' });
  for (let k = 1; k < 4; k++) p.fill(rect(x - 4, y - (t0 * k) / 4 - 7, 8, 12), C.indigo, { w: 3, p: 0.9, passes: 1 });
  const w1 = h * 0.24;
  const t1 = h * 0.16;
  tier(y - t0 - 6, w1, t1, C.cream, true);
  // scaffolding: poles lashed with cross ties around the rising tier
  const top = y - t0 - 6 - t1;
  for (const sx of [-0.62, -0.2, 0.2, 0.62]) p.wax([[x + sx * w1, y - t0 + 4], [x + sx * w1, top - 40]], C.bark, { w: 3.2, p: 1, hand: 0.4 });
  for (let k = 0; k < 3; k++) {
    const ly = y - t0 - 2 - k * 22;
    p.wax([[x - 0.66 * w1, ly], [x + 0.66 * w1, ly]], C.umber, { w: 2.6, p: 1, hand: 0.3 });
  }
  p.pen([[x - 0.62 * w1, y - t0], [x - 0.2 * w1, top - 30]], { ink: 'sepia', w: 1.2, p: 0.55, dots: false });
  p.pen([[x + 0.62 * w1, y - t0], [x + 0.2 * w1, top - 30]], { ink: 'sepia', w: 1.2, p: 0.55, dots: false });
  // a jib crane leaning out from the top, a stone block on its rope
  const foot: Pt = [x - 0.2 * w1, top - 4];
  const tip: Pt = [x - w1 * 1.2, top - 80];
  p.wax([foot, tip], C.bark, { w: 4, p: 1, hand: 0.2 });
  p.pen([[x + 0.2 * w1, top - 30], tip], { ink: 'sepia', w: 1, p: 0.6, dots: false });
  p.pen([tip, [tip[0], top - 22]], { ink: 'dark', w: 1, p: 0.7, dots: false });
  const stone = rect(tip[0] - 8, top - 22, 16, 11);
  p.fill(stone, C.cream, { w: 3, p: 1, passes: 1 });
  p.outline(stone, { ink: 'sepia', w: 1, p: 0.7 });
  // a pile of dressed blocks waiting on the quay
  for (let k = 0; k < 4; k++) {
    const b = rect(x - w0 * 0.9 + k * 13 - (k > 2 ? 26 : 0), y - 10 - (k > 2 ? 10 : 0), 12, 10);
    p.fill(b, C.cream, { w: 3, p: 1, passes: 1 });
    p.outline(b, { ink: 'sepia', w: 0.9, p: 0.6 });
  }
}

/** Points of a straight segment, so it can be resampled and wobble like a hand line. */
function seg(a: Pt, b: Pt, n = 12): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Pt);
}

/** Elements I.47 in a corner of the board: a right triangle with a square on each side. */
function windmill(p: Painter, x: number, y: number, s: number): void {
  const a = s * 0.6;
  const b = s * 0.8;
  const C0: Pt = [x, y];
  const A0: Pt = [x + b, y];
  const B0: Pt = [x, y - a];
  const sq = (u: Pt, v: Pt): Pt[] => {
    const dx = v[0] - u[0];
    const dy = v[1] - u[1];
    return [u, v, [v[0] - dy, v[1] + dx], [u[0] - dy, u[1] + dx]];
  };
  const ink = { ink: 'sepia', w: 1.8, p: 0.8, dots: false, closed: true } as const;
  p.pen([C0, A0, B0], ink);
  p.pen(sq(C0, A0).reverse(), ink);
  p.pen(sq(B0, C0), ink);
  p.pen(sq(A0, B0), ink);
}

/**
 * The portico's pavement: slabs of cream and rose marble laid chequerwise, running
 * back to a border of little squares along the wall, as in the Hellenistic houses
 * of Alexandria and Delos.
 */
function pavement(p: Painter): void {
  const y0 = 110;
  const yh = -150;
  const MARBLE = mix(C.cream, C.sand, 0.35);
  const ROSE = mix(C.terracotta, C.sand, 0.42);
  const BLUE = mix(C.slate, C.cream, 0.4);
  const R = rng(ID, 'pavement');
  const area = rect(-820, y0, 1640, 710);
  p.fill(area, MARBLE, { w: 16, angle: 4, p: 0.95, len: 160, under: 0.8, lit: 0 });
  p.clip(area, () => {
    // the border: two fillets with a row of rose and blue squares between them
    const b0 = y0 + 8;
    const b1 = y0 + 34;
    p.wax([[-830, b0], [830, b0]], shade(MARBLE, -0.4), { w: 2.4, p: 0.8, hand: 0.05 });
    p.wax([[-830, b1], [830, b1]], shade(MARBLE, -0.4), { w: 2.4, p: 0.8, hand: 0.05 });
    for (let x = -820, k = 0; x < 820; x += 30, k++) {
      const sq = rect(x + 6, b0 + 6, 16, b1 - b0 - 12);
      p.fill(sq, k % 2 ? ROSE : BLUE, { w: 4, p: 1, passes: 1, lit: 0 });
    }
    // the slabs, in perspective toward the sea
    const top = b1 + 4;
    const colX = (i: number, y: number) => (i * 120 + 60) * ((y - yh) / (top - yh));
    const rows: number[] = [top];
    while (rows[rows.length - 1] < 830) rows.push(yh + (rows[rows.length - 1] - yh) * 1.24);
    const joint = shade(MARBLE, -0.38);
    for (let r = 0; r < rows.length - 1; r++) {
      const ya = rows[r];
      const yb = rows[r + 1];
      for (let i = -12; i < 12; i++) {
        const cell: Pt[] = [[colX(i, ya), ya], [colX(i + 1, ya), ya], [colX(i + 1, yb), yb], [colX(i, yb), yb]];
        if (cell[1][0] < -860 || cell[0][0] > 860) continue;
        if ((i + r) % 2 === 0) {
          p.fill(cell, shade(ROSE, (R() - 0.5) * 0.08), { w: 8 + r * 2, p: 1, passes: 1, angle: 6, lit: 0 });
        } else if (R() < 0.35) {
          p.glaze(cell, shade(MARBLE, R() < 0.5 ? -0.06 : 0.06), 0.4);
        }
        // a vein or two wandering across the stone
        if (R() < 0.4) {
          const u = R();
          const a = cell[0];
          const c = cell[2];
          const vein: Pt[] = [];
          for (let k = 0; k <= 5; k++) {
            const t = k / 5;
            vein.push([lerp(lerp(a[0], cell[1][0], u), lerp(cell[3][0], c[0], 1 - u), t) + Math.sin(k * 2.1 + u * 9) * (4 + r * 2), lerp(ya, yb, t)]);
          }
          p.pen(vein, { ink: (i + r) % 2 === 0 ? shade(ROSE, -0.3) : mix(C.stone, MARBLE, 0.4), w: 0.9 + r * 0.15, p: 0.45, dots: false, smooth: 1 });
        }
      }
      p.wax([[-860, ya], [860, ya]], joint, { w: 1.4 + r * 0.4, p: 0.75, hand: 0.05 });
    }
    for (let i = -12; i <= 12; i++) p.wax([[colX(i, top), top], [colX(i, 830), 830]], joint, { w: 2, p: 0.75, hand: 0.05 });
    // the shade of the colonnade at the back, the sun's warmth lying across the near slabs
    p.glaze(rect(-820, y0, 1640, 40), C.stone, 0.3);
    p.glaze(rect(-820, 420, 1640, 400), C.marigold, 0.08);
  });
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky and sea
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.cerulean },
    { t: 0.35, color: C.sky },
    { t: 0.6, color: C.mist },
    { t: 0.7, color: C.butter },
  ], 60);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -500], move: [44, 0, 50, 0.1] } });
  cloud(p, -520, -600, 300, 80, { under: C.blush });
  cloud(p, 360, -650, 260, 70, { under: C.peach });
  cloud(p, 680, -380, 180, 50, { under: C.peach });
  p.layer('birds', { rho: 0.65, anim: { pivot: [560, -300], move: [70, 20, 18, 0.6] } });
  birds(p, 560, -300, 7, 220);

  p.layer('sea', { rho: 0.8 });
  water(p, rect(-820, -60, 1640, 130), [{ t: 0, color: C.aqua }, { t: 0.5, color: C.teal }, { t: 1, color: C.cobalt }], { region: { x0: -800, x1: 800, y0: -50, y1: 60 }, ripples: 40, seed: 'aegean' });
  const island: Pt[] = spline([[480, -40], [560, -70], [700, -72], [800, -40]], 6);
  p.fill([...island, [800, -30], [480, -30]], C.sand, { w: 10, p: 1 });
  pharos(p, 640, -66, 380);
  p.layer('ship1', { rho: 0.8, anim: { pivot: [-560, 10], move: [40, 2, 22, 0], rot: [0.03, 4, 0] } });
  ship(p, -560, 10, 110, { sail: C.ivory, hull: C.umber, f: 1 });
  p.layer('ship2', { rho: 0.8, anim: { pivot: [470, 30], move: [-34, 2, 26, 0.4], rot: [0.03, 4.4, 0.3] } });
  ship(p, 470, 30, 80, { sail: C.peach, hull: C.bark, f: -1 });

  // ---------------------------------------------------------------- portico of the Mouseion
  p.layer('main');
  pavement(p);
  const roof: Pt[] = rect(-820, -620, 1640, 90);
  p.fill(roof, C.ivory, { w: 14, angle: 2, p: 1 });
  const frieze = rect(-820, -560, 1640, 40);
  p.fill(frieze, C.cerulean, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 26; i++) {
    const fx = -810 + i * 64;
    p.fill(rect(fx, -552, 24, 26), C.ivory, { w: 4, p: 1, passes: 1 });
    for (const dx of [4, 12, 20]) p.pen([[fx + dx, -552], [fx + dx, -526]], { w: 1.2, p: 0.6, dots: false, wobble: 0 });
  }
  p.outline(roof, { w: 2, p: 0.8 });
  p.outline(frieze, { w: 2, p: 0.8 });
  for (const x of [-740, 740]) column(p, x, 110, 640, 76, C.ivory, 'ionic');
  shelf(p, -620, 100, 190, 300, 3, 'scrolls', 'alex-shelf');
  // Sculpted terracotta Greek amphora with twin handles, shadow & ochre band
  p.glaze(ellipse(660, 113, 46, 11, 18), C.indigo, 0.2);
  for (const s of [-1, 1]) {
    p.wax(spline([[660 + s * 22, -16], [660 + s * 54, -4], [660 + s * 44, 36]], 5), shade(C.terracotta, -0.1), { w: 7, p: 0.95, hand: 0.2 });
  }
  const amph = spline([[640, 110], [614, 58], [620, 4], [644, -18], [642, -32], [678, -32], [676, -18], [700, 4], [706, 58], [680, 110]], 5);
  p.fill(amph, C.terracotta, { w: 6, p: 1, angle: 80 });
  p.clip(amph, () => {
    p.glaze(rect(666, -34, 44, 146), shade(C.terracotta, -0.22), 0.35);
    p.glaze(rect(624, -20, 20, 120), shade(C.terracotta, 0.2), 0.26);
    p.wax([[612, 34], [708, 34]], C.ochre, { w: 12, p: 0.9, hand: 0.2 });
    p.pen([[612, 28], [708, 28]], { ink: 'sepia', w: 1.4, p: 0.65, dots: false });
    p.pen([[612, 40], [708, 40]], { ink: 'sepia', w: 1.4, p: 0.65, dots: false });
  });
  p.outline(amph, { ink: shade(C.terracotta, -0.48), w: 1.8, p: 0.8 });

  // the sand board on its sturdy braced wooden stand (clipped timber legs & 4-rail mitered frame with bronze corner inlays)
  p.glaze(ellipse(P.x, 466, 350, 26, 24), C.indigo, 0.16);
  for (const sx of [-1, 1]) {
    const leg = rect(P.x + sx * 290 - 16, BOARD.y1, 32, 300 - BOARD.y1 + 160);
    p.clip(leg, () => p.fill(leg, C.umber, { w: 6, angle: 88, p: 1, passes: 1 }));
    p.outline(leg, { w: 1.8, p: 0.82 });
  }
  const brace = rect(P.x - 290, 412, 580, 22);
  p.clip(brace, () => p.fill(brace, shade(C.umber, -0.1), { w: 6, angle: 2, p: 1, passes: 1 }));
  p.outline(brace, { w: 1.6, p: 0.8 });
  const bw = BOARD.x1 - BOARD.x0;
  const bh = BOARD.y1 - BOARD.y0;
  const board = rect(BOARD.x0, BOARD.y0, bw, bh);
  p.clip(board, () => {
    p.fill(board, C.sand, { w: 12, p: 0.95, angle: 15, cross: true });
    p.glaze(rect(BOARD.x0, BOARD.y0, bw, 12), C.umber, 0.2);
    p.glaze(rect(BOARD.x0, BOARD.y0, 12, bh), C.umber, 0.18);
    for (let i = 0; i < 50; i++) p.spot(BOARD.x0 + R() * bw, BOARD.y0 + R() * bh, 3, C.wheat);
  });
  miteredFrame(p, BOARD.x0, BOARD.y0, bw, bh, 22, C.umber, { brassCorners: true });
  windmill(p, BOARD.x1 - 120, BOARD.y0 + 150, 90);

  // 12fps Pharos beacon flame & Mediterranean ripples + 60fps harbour gull
  p.live('sea-live', { rho: 0.64 }, (lp, t) => {
    liveWaterRipples(lp, t, { x0: -780, y0: -120, x1: 780, y1: 20 }, { count: 15, color: C.ivory, glint: C.butter, seed: 19 });
    liveFlame(lp, t, -470, -325, 22, { tongues: 3, sparks: 4, seed: 23 });
  });
  birdRig(p, 'gull', 320, -340, 26, { color: C.ivory, wing: C.slate, rho: 0.68, f: -1, speed: 4.1 });

  // ---------------------------------------------------------------- the way in: the triangle
  p.portal();
  p.layer('veil', { veil: true });
  const tri = offset(TRI, 8);
  p.fill(tri, C.wheat, { w: 12, p: 1, angle: -20, cross: true });
  for (let i = 0; i < 40; i++) {
    const t = R();
    const u = R() * (1 - t);
    p.spot(A[0] + (B[0] - A[0]) * t + (G[0] - A[0]) * u, A[1] + (G[1] - A[1]) * u, 3, C.sand);
  }
  // Elements I.1 in Heiberg's Greek: "on a given finite straight line to construct an equilateral triangle"
  p.text('Ἐπὶ τῆς δοθείσης', P.x, P.y + 20, { size: 24, ink: 'sepia', align: 'center' });
  p.text('εὐθείας πεπερασμένης', P.x, P.y + 56, { size: 24, ink: 'sepia', align: 'center' });
  p.text('τρίγωνον ἰσόπλευρον', P.x, P.y + 92, { size: 24, ink: 'sepia', align: 'center' });
  p.text('συστήσασθαι.', P.x, P.y + 128, { size: 24, ink: 'sepia', align: 'center' });
  p.text('α′', P.x, P.y - 70, { size: 54, ink: 'sepia', align: 'center' });

  // the construction, scratched into the sand over everything inside
  p.layer('rim');
  p.wax([...tri, tri[0]], C.umber, { w: 10, p: 0.7, hand: 0.3 });
  p.clip(board, () => {
    // circle about A through B and Γ, circle about B through A and Γ
    for (const [c, from, to] of [[A, -Math.PI / 3 - 0.55, 0.12], [B, -Math.PI - 0.12, (-2 * Math.PI) / 3 + 0.55]] as const) {
      const arcPts = Array.from({ length: 80 }, (_, i) => {
        const a = from + (i / 79) * (to - from);
        return [c[0] + Math.cos(a) * SIDE, c[1] + Math.sin(a) * SIDE] as Pt;
      });
      p.pen(arcPts, { ink: 'sepia', w: 2, p: 0.7, dots: false });
    }
  });
  for (const [u, v] of [[A, B], [B, G], [G, A]] as const) p.pen(seg(u, v), { ink: 'sepia', w: 3, p: 0.9, dots: false });
  for (const [q, l, dx, dy] of [[A, 'A', -30, 26], [B, 'B', 14, 26], [G, 'Γ', 18, -6]] as Array<[Pt, string, number, number]>) {
    p.dot(q[0], q[1], 5, 'sepia');
    p.text(l, q[0] + dx, q[1] + dy, { size: 30, ink: 'sepia' });
  }

  // ---------------------------------------------------------------- students and Euclid
  courtyard(p, ID);
  p.layer('near', { rho: 1.2 });
  // Ground shadows beneath students and Euclid
  p.glaze(ellipse(-515, 456, 86, 15, 22), C.indigo, 0.15);
  p.glaze(ellipse(-515, 454, 56, 9, 18), C.umber, 0.17);
  p.glaze(ellipse(-295, 476, 68, 13, 20), C.indigo, 0.15);
  p.glaze(ellipse(-295, 474, 44, 8, 16), C.umber, 0.17);
  p.glaze(ellipse(465, 456, 92, 16, 22), C.indigo, 0.16);
  p.glaze(ellipse(465, 454, 62, 10, 18), C.umber, 0.18);

  draw_actor(p, 'st1', -515, 458, 432);

  draw_actor(p, 'st2', -295, 478, 345);
  draw_actor(p, 'euclid', 465, 458, 468);

  // ---------------------------------------------------------------- foreground
  p.layer('fore', { rho: 1.45 });
  // a counting board with pebbles, as Greek reckoners used
  const abax = rect(-250, 600, 500, 150);
  p.fill(abax, C.ivory, { w: 10, p: 1, angle: 2 });
  for (let i = 0; i <= 8; i++) p.pen([[-230 + i * 57, 615], [-230 + i * 57, 735]], { ink: 'sepia', w: 1.6, p: 0.7, dots: false });
  for (let i = 0; i < 8; i++) {
    const n = Math.floor(R() * 5);
    for (let k = 0; k < n; k++) p.spot(-202 + i * 57, 640 + k * 22, 9, k % 2 ? C.slate : C.charcoal);
  }
  p.outline(abax, { ink: 'sepia', w: 2, p: 0.8 });
  p.layer('plants', { rho: 1.5 });
  p.with({ wind: 0.5 }, () => {
    potPlant(p, -700, 820, 300, C.leaf);
    potPlant(p, 700, 820, 280, C.moss);
  });
  void ellipse;
  void circle;

  // the snail and the five notches that turn up in every drawing
  snail(p, 40, 300, 15, { f: 1 });
  tally(p, -330, 150, 22, { ink: 'dark' });
}

export const alejandria: SceneDef = {
  id: ID,
  hole: TRI,
  draw,
  paper: '#f4ebd6',
  atmos: { haze: '#dce8ee', light: [-0.5, -0.86], grade: { tint: '#d4b47c', amount: 0.06, sat: 1.04 } },
};
