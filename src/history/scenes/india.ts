import { courtyard } from '../kit/scenery';
import { draw_actor } from '../kit/actors';
import { Pt, arc, blob, circle, ellipse, rect, smooth, spline } from '../engine/geom';
import { liveFlame } from '../kit/paint';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { bricks, floor } from '../kit/build';
import { birds, cloud, flowers, sky, tree } from '../kit/nature';
import { miteredFrame } from '../kit/props';
import { butterfly } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { offset } from './shapes';
import { snail, tally } from '../kit/motif';

const ID = 'india';
const P = portalOf(ID);
const DOOR = { x0: P.x - 174, x1: P.x + 174, y0: P.y - 166, y1: 120 };

/** The doorway of the shrine. */
const DOORWAY: Pt[] = [[DOOR.x0, DOOR.y1], [DOOR.x0, DOOR.y0], [DOOR.x1, DOOR.y0], [DOOR.x1, DOOR.y1]];

function peacock(p: Painter, x: number, y: number, s: number): void {
  const base: Pt = [x - s * 0.1, y - s * 0.42];
  // soft cast courtyard shadow beneath the bird & its fanned train
  p.glaze(ellipse(x - s * 0.06, y + s * 0.015, s * 0.44, s * 0.075, 18), C.indigo, 0.2);

  // 1. scalloped emerald train with radial bronze feather rachises and jewel-like teardrop ocelli
  const outerCount = 17;
  const fanPts: Pt[] = [[base[0] - s * 0.95, base[1] + s * 0.16]];
  for (let i = 0; i <= outerCount * 2; i++) {
    const t = i / (outerCount * 2);
    const a = Math.PI + 0.16 + t * (Math.PI - 0.32);
    const scallop = i % 2 === 0 ? 1.26 : 1.21;
    fanPts.push([base[0] + Math.cos(a) * s * scallop, base[1] + Math.sin(a) * s * (scallop * 0.9)]);
  }
  fanPts.push([base[0] + s * 0.95, base[1] + s * 0.16]);
  const fan = smooth(fanPts, true, 1);
  p.fill(fan, C.forest, { w: 6, p: 1, angle: 72, under: 0.92 });
  p.clip(fan, () => {
    p.fill(ellipse(base[0], base[1] - s * 0.34, s * 0.86, s * 0.62, 20), C.teal, {
      w: 5,
      p: 0.55,
      passes: 1,
      angle: 20,
    });
    p.fill(ellipse(base[0], base[1] - s * 0.12, s * 0.48, s * 0.34, 16), shade(C.forest, -0.25), {
      w: 4,
      p: 0.65,
      passes: 1,
    });
  });
  p.outline(fan, { ink: shade(C.forest, -0.5), w: 1.5, p: 0.78 });

  const rings: Array<[number, number]> = [
    [1.06, 15],
    [0.72, 10],
  ];
  for (const [ring, cnt] of rings) {
    for (let i = 0; i < cnt; i++) {
      const a = Math.PI + 0.22 + ((i + (ring < 1 ? 0.5 : 0)) / Math.max(1, cnt - (ring < 1 ? 0 : 1))) * (Math.PI - 0.44);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tip: Pt = [base[0] + ca * s * 1.12 * ring, base[1] + sa * s * 1.0 * ring];
      // golden-olive feather quill & delicate V-barbs along upper shaft
      p.pen([base, tip], { ink: mix(C.olive, C.gold, 0.38), w: 1.1, p: 0.68, dots: false });
      for (const frac of [0.58, 0.76]) {
        const qx = lerp(base[0], tip[0], frac);
        const qy = lerp(base[1], tip[1], frac);
        p.pen(
          [
            [qx + Math.cos(a - 0.85) * s * 0.055, qy + Math.sin(a - 0.85) * s * 0.055],
            [qx, qy],
            [qx + Math.cos(a + 0.85) * s * 0.055, qy + Math.sin(a + 0.85) * s * 0.055],
          ],
          { ink: C.leaf, w: 0.95, p: 0.62, dots: false }
        );
      }
      // multi-ringed teardrop ocellus: golden-bronze aura, vivid turquoise-emerald ring, notched royal-lapis heart & glint
      const rot = a + Math.PI * 0.5;
      const sc = ring < 1 ? 0.86 : 1;
      p.fill(ellipse(tip[0], tip[1], s * 0.056 * sc, s * 0.072 * sc, 12, rot), C.marigold, { w: 2, p: 0.96, passes: 1 });
      p.fill(ellipse(tip[0], tip[1], s * 0.04 * sc, s * 0.053 * sc, 10, rot), '#18a382', { w: 1.8, p: 0.98, passes: 1 });
      p.fill(
        ellipse(tip[0] - ca * s * 0.008, tip[1] - sa * s * 0.008, s * 0.025 * sc, s * 0.032 * sc, 10, rot),
        C.lapis,
        { w: 1.5, p: 1, passes: 1 }
      );
      p.dot(tip[0] + ca * s * 0.012, tip[1] + sa * s * 0.012, Math.max(0.8, s * 0.009 * sc), C.sky, 0.9);
    }
  }

  // 2. jointed avian legs & spread talons grounded cleanly under the body
  for (const k of [-1, 1]) {
    const hipX = x + k * s * 0.045 - s * 0.02;
    const ankleX = hipX - s * 0.02;
    const ankleY = y - s * 0.1;
    const footX = hipX + s * (k === 1 ? 0.02 : -0.01);
    const legCol = k === -1 ? shade(C.umber, -0.1) : '#7c5d41';
    // feathered cobalt-teal drumstick cuff
    p.fill(ellipse(hipX, y - s * 0.18, s * 0.036, s * 0.055, 10), shade(C.cobalt, -0.15), { w: 2, p: 0.95, passes: 1 });
    p.pen([[hipX, y - s * 0.15], [ankleX, ankleY], [footX, y]], {
      ink: legCol,
      w: Math.max(2, s * 0.018),
      p: 0.92,
      dots: false,
      wobble: 0.03,
    });
    p.dot(ankleX, ankleY, Math.max(1.3, s * 0.011), legCol, 0.95);
    p.pen([[footX - s * 0.045, y + s * 0.003], [footX, y], [footX + s * 0.075, y + s * 0.004]], {
      ink: legCol,
      w: Math.max(1.4, s * 0.012),
      p: 0.88,
      dots: false,
      wobble: 0,
    });
    p.pen([[footX, y], [footX + s * 0.06, y - s * 0.014]], {
      ink: legCol,
      w: Math.max(1.2, s * 0.01),
      p: 0.82,
      dots: false,
      wobble: 0,
    });
  }

  // 3. sculpted iridescent royal-cobalt body, proud breast, and graceful S-curved neck
  const body = smooth(
    [
      [x - s * 0.25, y - s * 0.2],
      [x - s * 0.19, y - s * 0.5],
      [x - s * 0.02, y - s * 0.71],
      [x + s * 0.02, y - s * 0.95],
      [x + s * 0.11, y - s * 1.06],
      [x + s * 0.2, y - s * 1.0],
      [x + s * 0.18, y - s * 0.92],
      [x + s * 0.11, y - s * 0.78],
      [x + s * 0.2, y - s * 0.5],
      [x + s * 0.15, y - s * 0.22],
      [x - s * 0.03, y - s * 0.12],
    ],
    true,
    2
  );
  p.fill(body, C.cobalt, { w: 4.2, p: 1, angle: 78, under: 0.94 });
  p.clip(body, () => {
    p.fill(ellipse(x + s * 0.11, y - s * 0.68, s * 0.085, s * 0.28, 14), C.cerulean, { w: 3, p: 0.72, passes: 1 });
    p.fill(ellipse(x + s * 0.14, y - s * 0.44, s * 0.075, s * 0.16, 12), '#1ba698', { w: 2.5, p: 0.6, passes: 1 });
    p.fill(ellipse(x - s * 0.08, y - s * 0.18, s * 0.22, s * 0.1, 14), shade(C.lapis, -0.22), { w: 3, p: 0.75, passes: 1 });
    // subtle iridescent breast feather scale arcs
    for (let k = 0; k < 3; k++) {
      p.pen(arc(x + s * 0.09, y - s * (0.58 - k * 0.09), s * 0.055, s * 0.03, 0.2, Math.PI - 0.2, 8), {
        ink: C.sky,
        w: 0.95,
        p: 0.55,
        dots: false,
      });
    }
  });
  p.outline(body, { ink: C.midnight, w: 1.65, p: 0.85 });

  // 4. folded barred buff-and-cocoa secondary wing shield with cinnamon-rust primaries peeking out behind
  const primaries = smooth(
    [
      [x - s * 0.2, y - s * 0.3],
      [x - s * 0.38, y - s * 0.16],
      [x - s * 0.28, y - s * 0.13],
      [x - s * 0.12, y - s * 0.2],
    ],
    true,
    1
  );
  p.fill(primaries, C.rust, { w: 2.5, p: 0.96, passes: 1 });
  p.outline(primaries, { ink: C.cocoa, w: 1.2, p: 0.78 });

  const wing = smooth(
    [
      [x - s * 0.17, y - s * 0.48],
      [x - s * 0.32, y - s * 0.34],
      [x - s * 0.26, y - s * 0.18],
      [x - s * 0.04, y - s * 0.22],
      [x - s * 0.03, y - s * 0.38],
    ],
    true,
    2
  );
  p.fill(wing, '#e0c08d', { w: 3, p: 0.96, passes: 1, angle: 25 });
  p.clip(wing, () => {
    for (let k = 0; k < 5; k++) {
      const wy = y - s * (0.43 - k * 0.055);
      p.pen(
        smooth(
          [
            [x - s * 0.33, wy + s * 0.03],
            [x - s * 0.18, wy - s * 0.015],
            [x - s * 0.03, wy + s * 0.02],
          ],
          false,
          1
        ),
        { ink: C.cocoa, w: 1.35, p: 0.84, dots: false }
      );
    }
  });
  p.outline(wing, { ink: shade(C.cocoa, -0.3), w: 1.35, p: 0.82 });

  // 5. authentic white facial patches around dark eye, hooked horn beak, and 6-plume royal aigrette crest
  p.fill(ellipse(x + s * 0.145, y - s * 0.975, s * 0.042, s * 0.024, 10, -0.15), C.ivory, { w: 1.6, p: 0.98, passes: 1 });
  p.pen([[x + s * 0.11, y - s * 1.008], [x + s * 0.17, y - s * 1.006]], { ink: C.ivory, w: 1.5, p: 0.92, dots: false });
  p.dot(x + s * 0.148, y - s * 0.986, Math.max(1.6, s * 0.018), C.night, 0.98);
  p.dot(x + s * 0.153, y - s * 0.992, Math.max(0.7, s * 0.007), C.ivory, 0.95);

  const beakPoly = smooth(
    [
      [x + s * 0.195, y - s * 1.005],
      [x + s * 0.275, y - s * 0.982],
      [x + s * 0.295, y - s * 0.962],
      [x + s * 0.255, y - s * 0.958],
      [x + s * 0.192, y - s * 0.958],
    ],
    true,
    1
  );
  p.fill(beakPoly, '#d8c39e', { w: 2, p: 0.96, passes: 1 });
  p.outline(beakPoly, { ink: '#5a4a38', w: 1.1, p: 0.85 });
  p.pen([[x + s * 0.196, y - s * 0.978], [x + s * 0.275, y - s * 0.968]], { ink: '#5a4a38', w: 0.9, p: 0.78, dots: false });

  for (let k = 0; k < 6; k++) {
    const u = k / 5;
    const tip: Pt = [x + s * lerp(0.02, 0.18, u), y - s * (1.21 - Math.pow(u - 0.45, 2) * 0.12)];
    const root: Pt = [x + s * lerp(0.09, 0.13, u), y - s * 1.05];
    p.pen([root, tip], { ink: C.midnight, w: 1.05, p: 0.82, dots: false, wobble: 0.04 });
    p.fill(ellipse(tip[0], tip[1], s * 0.014, s * 0.02, 8, (u - 0.45) * 0.6), k % 2 ? C.teal : C.cobalt, {
      w: 1.4,
      p: 0.98,
      passes: 1,
    });
  }
}

function diya(p: Painter, x: number, y: number, s: number, halo = true): void {
  if (halo) p.with({ glow: 0.6 }, () => p.light(x, y - s, s * 5, C.marigold, 0.35));
  const bowl = smooth([[x - s, y - s * 0.3], [x - s * 0.6, y], [x + s * 0.6, y], [x + s, y - s * 0.3]], false, 2);
  p.fill(bowl.concat([[x, y - s * 0.4]]), C.terracotta, { w: 4, p: 1, passes: 1 });
  p.outline(bowl.concat([[x, y - s * 0.4]]), { w: 1.6, p: 0.8 });
  const flame = smooth([[x, y - s * 1.6], [x + s * 0.25, y - s * 0.8], [x, y - s * 0.45], [x - s * 0.25, y - s * 0.8]], true, 2);
  p.with({ glow: 1 }, () => p.fill(flame, C.marigold, { w: 3, p: 1, passes: 1 }));
}

function banyan(p: Painter, x: number, y: number, h: number): void {
  const R = rng('banyan');
  // aerial roots
  for (let i = 0; i < 16; i++) {
    const rx = x - h * 0.55 + R() * h * 1.1;
    p.wax([[rx, y - h * 0.62], [rx + (R() - 0.5) * 20, y - h * 0.3], [rx + (R() - 0.5) * 30, y]], C.umber, { w: 5 + R() * 6, p: 0.95, hand: 0.4 });
  }
  const trunk: Pt[] = [[x - h * 0.14, y], [x - h * 0.08, y - h * 0.6], [x + h * 0.1, y - h * 0.6], [x + h * 0.18, y]];
  p.fill(trunk, C.bark, { w: 10, angle: 88, p: 1 });
  p.outline(trunk, { w: 2, p: 0.8 });
  tree(p, x, y - h * 0.02, h, { kind: 'oak', colors: [C.forest, C.leaf, C.moss, C.pine], trunk: C.bark, seed: 'banyan' });
}

/** A garland of marigolds hanging in a curve from a to b. */
function garland(p: Painter, a: Pt, b: Pt, sag: number): void {
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * sag;
    p.spot(x, y, 9, i % 3 ? C.marigold : C.saffron);
    p.spot(x - 2, y - 2, 3, C.lemon);
  }
}

/** A kolam: dots on a grid, and one line looping round them. */
function kolam(p: Painter, x: number, y: number, s: number): void {
  const n = 5;
  const g = s / (n - 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) p.spot(x - s / 2 + i * g, y - s / 4 + j * g * 0.5, 6, C.white);
  for (let k = 1; k < n; k++) {
    const r = (k * g) / 2;
    p.pen(ellipse(x, y, r, r * 0.5, 36, 0), { ink: C.white, w: 4, p: 0.95, dots: false, closed: true });
  }
  const petals = 8;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    p.pen(ellipse(x + Math.cos(a) * s * 0.45, y + Math.sin(a) * s * 0.22, g * 0.5, g * 0.25, 16, a), { ink: C.marigold, w: 4, p: 0.9, dots: false, closed: true });
  }
}

function draw(p: Painter): void {
  const R = rng(ID);

  // ---------------------------------------------------------------- sky
  p.layer('sky', { rho: 0.55 });
  sky(p, [
    { t: 0, color: C.sky },
    { t: 0.4, color: C.mist },
    { t: 0.55, color: C.butter },
    { t: 0.65, color: C.peach },
  ], 140);
  p.layer('clouds', { rho: 0.6, anim: { pivot: [0, -600], move: [40, 0, 48, 0.3] } });
  cloud(p, -460, -620, 280, 70, { under: C.peach });
  cloud(p, 560, -660, 220, 60, { under: C.blush });
  cloud(p, 640, -380, 160, 46, { under: C.peach });
  p.layer('birds', { rho: 0.65, anim: { pivot: [480, -480], move: [70, 20, 21, 0.1] } });
  birds(p, 480, -480, 6, 220);

  // ---------------------------------------------------------------- far shrines
  p.layer('far', { rho: 0.8 });
  for (let i = 0; i < 9; i++) tree(p, -780 + i * 200 + R() * 60, 30, 120 + R() * 60, { kind: R() < 0.5 ? 'oak' : 'cypress', colors: [C.pine, C.forest], trunk: C.cocoa, seed: `ft${i}` });
  for (const [fx, fy, fs] of [[620, 20, 0.8], [-680, 25, 0.6]] as const) {
    const sh: Pt[] = smooth([[fx - 100 * fs, fy], [fx - 90 * fs, fy - 180 * fs], [fx - 50 * fs, fy - 280 * fs], [fx, fy - 310 * fs], [fx + 50 * fs, fy - 280 * fs], [fx + 90 * fs, fy - 180 * fs], [fx + 100 * fs, fy]], false, 2);
    p.fill(sh, C.coral, { w: 10, angle: 80, p: 0.9, under: 0.8 });
    for (let i = 1; i < 8; i++) p.pen([[fx - (95 - i * 6) * fs, fy - i * 36 * fs], [fx + (95 - i * 6) * fs, fy - i * 36 * fs]], { ink: 'sepia', w: 1.4, p: 0.45, dots: false });
    p.outline(sh, { ink: 'light', w: 1.8, p: 0.7 });
    p.spot(fx, fy - 322 * fs, 10, C.marigold);
  }
  const outer = rect(-820, 20, 1640, 100);
  bricks(p, outer, C.clay, { bw: 70, bh: 30, tint: [C.terracotta, C.coral], seed: 'outer' });
  p.outline(outer, { ink: 'light', w: 1.8, p: 0.7 });

  // ---------------------------------------------------------------- the courtyard and the shrine
  p.layer('main');
  floor(p, 110, 820, C.sand, { kind: 'tiles', second: C.clay, vx: 0 });
  // the shrine: a tower over a sandstone front
  // a rekha shikhara: convex sides drawing in towards a ribbed amalaka and a finial
  const T0 = -440;
  const T1 = -770;
  const hw = (t: number) => 196 * (1 - 0.6 * Math.pow(t, 1.5));
  const side: Pt[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    side.push([hw(t), lerp(T0, T1, t)]);
  }
  const tower: Pt[] = [...side.map(([x, y]) => [-x, y] as Pt), ...[...side].reverse()];
  p.fill(tower, C.terracotta, { w: 12, angle: 80, p: 0.95 });
  p.clip(tower, () => {
    // the sunlit and shaded halves, so the tower reads as round
    p.fill([[0, T0], [0, T1 - 20], [-260, T1 - 20], [-260, T0]], shade(C.terracotta, -0.12), { w: 8, p: 0.6, passes: 1, angle: 85 });
    // stacked storeys (bhumi), each with a little rounded cornice
    for (let i = 1; i < 10; i++) {
      const t = i / 10;
      const y = lerp(T0, T1, t);
      const half = hw(t);
      p.pen([[-half, y], [half, y]], { ink: 'sepia', w: 1.6, p: 0.55, dots: false });
      if (i % 3 === 0) for (const sx of [-1, 1]) p.spot(sx * half * 0.55, y + 8, 7, C.marigold, 0.9);
    }
    // the central projecting band and its ribs
    for (const k of [-0.62, -0.25, 0.25, 0.62]) p.pen(side.map(([x, y]) => [x * k, y] as Pt), { ink: 'sepia', w: 1.6, p: 0.5, dots: false });
  });
  p.outline(tower, { ink: 'sepia', w: 2, p: 0.8 });
  const amalaka = ellipse(0, T1 - 12, 92, 22, 28);
  p.fill(amalaka, C.terracotta, { w: 5, p: 1, passes: 1 });
  for (let k = -4; k <= 4; k++) p.pen([[k * 18, T1 - 32], [k * 20, T1 + 8]], { ink: 'sepia', w: 1.4, p: 0.6, dots: false });
  p.outline(amalaka, { ink: 'sepia', w: 1.8, p: 0.8 });
  const kalasha = smooth([[-16, T1 - 32], [-22, T1 - 44], [0, T1 - 58], [22, T1 - 44], [16, T1 - 32]], true, 2);
  p.fill(kalasha, C.marigold, { w: 3, p: 1, passes: 1 });
  p.outline(kalasha, { ink: 'sepia', w: 1.4, p: 0.8 });
  const front: Pt[] = rect(-420, -420, 840, 540);
  bricks(p, front, C.terracotta, { bw: 96, bh: 46, tint: [C.brick, C.clay, C.coral], seed: 'india-wall' });
  p.outline(front, { w: 2, p: 0.8 });
  const cornice = rect(-450, -450, 900, 46);
  p.fill(cornice, C.brick, { w: 8, p: 1, passes: 1 });
  for (let i = 0; i < 16; i++) p.spot(-424 + i * 56, -427, 11, C.marigold);
  p.outline(cornice, { w: 2, p: 0.8 });
  // a horseshoe window motif (gavaksha) over the door
  const gav = smooth([[-70, DOOR.y0 - 30], [-80, DOOR.y0 - 120], [-40, DOOR.y0 - 170], [40, DOOR.y0 - 170], [80, DOOR.y0 - 120], [70, DOOR.y0 - 30]], false, 2);
  p.fill([...gav, [70, DOOR.y0 - 20] as Pt, [-70, DOOR.y0 - 20] as Pt], C.brick, { w: 6, p: 1, passes: 1 });
  p.outline(gav, { ink: 'sepia', w: 2, p: 0.8 });
  p.fill(circle(0, DOOR.y0 - 90, 26, 20), C.sand, { w: 4, p: 1, passes: 1 });
  // jali windows either side
  for (const jx of [-370, 250]) {
    const jali = rect(jx, -330, 120, 200);
    p.fill(jali, C.sand, { w: 6, p: 1 });
    p.clip(jali, () => {
      for (let gx = 0; gx < 4; gx++) for (let gy = 0; gy < 6; gy++) p.outline(circle(jx + 15 + gx * 32, -315 + gy * 34, 12, 12), { ink: 'sepia', w: 2, p: 0.7 });
    });
    p.outline(jali, { w: 2, p: 0.85 });
  }
  // the plinth and steps
  for (let k = 0; k < 3; k++) {
    const st = rect(-260 - k * 30, 120 + k * 22, 520 + k * 60, 22);
    p.fill(st, k % 2 ? C.stone : C.ash, { w: 6, p: 1, passes: 1, angle: 2 });
    p.outline(st, { w: 1.6, p: 0.7 });
  }
  p.layer('banyan', { rho: 0.97 });
  p.with({ wind: 0.35 }, () => banyan(p, -660, 140, 760));
  p.layer('main');

  // 12fps live flames on the sanctuary oil lamps framing zero (sunya)
  p.live('lamps-live', { rho: 1 }, (lp, t) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lx = P.x + Math.cos(a) * 195;
      const ly = P.y + Math.sin(a) * 170;
      liveFlame(lp, t, lx, ly, 12, { tongues: 2, sparks: 1, seed: i * 17 + 3 });
    }
  });

  // ---------------------------------------------------------------- the way in: the sanctum
  p.portal();
  p.layer('veil', { veil: true });
  p.bands(offset(DOORWAY, 8), [{ t: 0, color: C.night }, { t: 0.6, color: C.plum }, { t: 1, color: C.cocoa }], { axis: 90, w: 14, angle: 30, p: 1, cross: true, under: 0.85 });
  // a ring of lamps: śūnya, the empty circle
  p.with({ glow: 0.5 }, () => {
    p.light(P.x, P.y + 10, 220, C.marigold, 0.2);
    p.wax(ellipse(P.x, P.y + 10, 112, 136, 64).concat([[P.x + 112, P.y + 10]]), C.saffron, { w: 18, p: 0.55, hand: 0.4 });
  });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    diya(p, P.x + Math.cos(a) * 112, P.y + 22 + Math.sin(a) * 136, 17, i % 3 === 0);
  }

  // the carved frame, with garlands that sway across the door
  p.layer('rim');
  for (const sx of [-1, 1]) {
    const x = sx < 0 ? DOOR.x0 : DOOR.x1;
    for (let band = 0; band < 3; band++) {
      const bx = x + sx * (6 + band * 16);
      p.wax([[bx, DOOR.y1], [bx, DOOR.y0 - 10 - band * 16]], [C.sand, C.clay, C.wheat][band], { w: 15, p: 1, hand: 0.2 });
      for (let y = DOOR.y0 + 10; y < DOOR.y1; y += 34) p.dot(bx, y + band * 11, 3, 'sepia', 0.7);
    }
    // a carved Gupta sandstone river goddess (Ganga / Yamuna) in tribhanga S-curve at the foot of each jamb
    const gx = x + sx * 24;
    const gy = DOOR.y1;
    // recessed arched shrine niche behind the relief figure
    const niche: Pt[] = smooth(
      [
        [gx - 18, gy - 6],
        [gx - 18, gy - 96],
        [gx, gy - 122],
        [gx + 18, gy - 96],
        [gx + 18, gy - 6],
      ],
      false,
      1
    );
    p.scribble(niche, { color: shade(C.clay, -0.28), w: 4.5, p: 0.72, alpha: 0.65, maxRows: 10 });
    p.pen(niche, { ink: 'sepia', w: 1.3, p: 0.72, dots: false });
    // tribhanga S-sway carved sandstone silhouette: lotus pedestal, swayed hips, narrow waist, shoulders
    const sway = -sx * 3.5;
    const statue: Pt[] = smooth(
      [
        [gx - 11, gy - 12],
        [gx - 13 - sway, gy - 46],
        [gx - 6 + sway * 0.5, gy - 66],
        [gx - 12, gy - 84],
        [gx + 12, gy - 84],
        [gx + 6 + sway * 0.5, gy - 66],
        [gx + 13 - sway, gy - 46],
        [gx + 11, gy - 12],
      ],
      true,
      2
    );
    p.scribble(statue, { color: C.ochre, w: 3.6, p: 0.94, angle: 68, maxRows: 10 });
    p.outline(statue, { ink: 'sepia', w: 1.25, p: 0.8, dots: false });
    // carved head, tiered mukuta crown, necklace, and sacred kalasha water pot
    const gHead = circle(gx + sway * 0.4, gy - 96, 9.5, 14);
    p.scribble(gHead, { color: C.ochre, w: 3, p: 0.94, maxRows: 6 });
    p.outline(gHead, { ink: 'sepia', w: 1.15, p: 0.8, dots: false });
    const crown: Pt[] = [
      [gx - 7 + sway * 0.4, gy - 103],
      [gx + sway * 0.4, gy - 116],
      [gx + 7 + sway * 0.4, gy - 103],
    ];
    p.scribble(crown, { color: C.wheat, w: 2.5, p: 0.92, maxRows: 4 });
    p.outline(crown, { ink: 'sepia', w: 1.0, p: 0.75, dots: false });
    p.pen([[gx - 8, gy - 80], [gx, gy - 73], [gx + 8, gy - 80]], { ink: 'sepia', w: 1.05, p: 0.72, dots: false });
    p.pen([[gx - 11 - sway, gy - 50], [gx + 11 - sway, gy - 48]], { ink: 'sepia', w: 1.1, p: 0.72, dots: false });
    // lotus pedestal & held water vessel
    p.wax([[gx - 14, gy - 9], [gx + 14, gy - 9]], C.wheat, { w: 4.2, p: 0.92, hand: 0.12 });
    const pot = circle(gx - sx * 11, gy - 68, 5.2, 10);
    p.scribble(pot, { color: C.wheat, w: 2.2, p: 0.94, maxRows: 4 });
    p.outline(pot, { ink: 'sepia', w: 1.0, p: 0.78, dots: false });
  }
  for (let band = 0; band < 3; band++) {
    const y = DOOR.y0 - 6 - band * 16;
    p.wax([[DOOR.x0 - 6 - band * 16, y], [DOOR.x1 + 6 + band * 16, y]], [C.sand, C.clay, C.wheat][band], { w: 15, p: 1, hand: 0.2 });
  }
  p.pen([...DOORWAY, DOORWAY[0]], { ink: 'sepia', w: 2.4, p: 0.85, dots: false });
  p.with({ wind: 0.8 }, () => {
    garland(p, [DOOR.x0 + 6, DOOR.y0 + 4], [P.x, DOOR.y0 + 4], 30);
    garland(p, [P.x, DOOR.y0 + 4], [DOOR.x1 - 6, DOOR.y0 + 4], 30);
    for (const gx of [DOOR.x0 + 8, P.x, DOOR.x1 - 8]) for (let k = 0; k < 4; k++) p.spot(gx, DOOR.y0 + 12 + k * 15, 8, k % 2 ? C.marigold : C.vermilion);
  });

  // ---------------------------------------------------------------- Brahmagupta and his students
  courtyard(p, ID);
  p.layer('near', { rho: 1.2 });
  // Brahmagupta's carved teakwood dust-slate (dhuli-karma patti) with mitered rails, brass corners & saffron sand bed
  const board = rect(-250, 204, 340, 160);
  p.clip(board, () => {
    p.fill(board, C.wheat, { w: 10, p: 0.94, angle: 20, cross: true });
    p.glaze(rect(-250, 204, 340, 10), C.umber, 0.22);
    p.glaze(rect(-250, 204, 10, 160), C.umber, 0.18);
    // subtle finger-smoothed reckoning-sand ripples
    for (let k = 0; k < 4; k++) {
      p.pencil([[-236, 224 + k * 38], [76, 222 + k * 38]], shade(C.wheat, -0.18), { w: 1.2, p: 0.35, hand: 0.2 });
    }
  });
  miteredFrame(p, -250, 204, 340, 160, 15, C.umber, { brassCorners: true });
  p.text('a + 0 = a', -80, 227, { size: 32, ink: 'sepia' });
  p.text('a − 0 = a', -80, 265, { size: 32, ink: 'sepia' });
  p.text('a · 0 = 0', -80, 303, { size: 32, ink: 'sepia' });
  p.text('0 ÷ 0 = ?', -80, 341, { size: 30, ink: 'red' });
  // wooden dust-board stylus resting along the lower teak frame
  p.wax([[18, 371], [86, 368]], C.bark, { w: 4.4, p: 0.96, hand: 0.05 });
  p.liner([[18, 371], [86, 368]], 'sepia', { w: 1.1, p: 0.8 });
  const rug: Pt[] = [[-470, 430], [-230, 425], [-210, 505], [-500, 510]];
  p.fill(rug, C.vermilion, { w: 8, p: 1 });
  p.outline(rug, { w: 2, p: 0.8 });
  p.glaze(ellipse(-375, 492, 110, 20, 22), C.cocoa, 0.22);
  draw_actor(p, 'brahmagupta', -375, 495, 335);
  p.layer('near');
  // student with a palm-leaf manuscript: debts and fortunes
  draw_actor(p, 'student', 370, 500, 400);
  p.layer('manuscript', { rho: 1.2 });
  const leaf: Pt[] = [[158, 254], [352, 244], [356, 276], [160, 289]];
  p.glaze([[161, 258], [355, 248], [359, 280], [163, 293]], C.cocoa, 0.2);
  p.clip(leaf, () => {
    p.fill(leaf, '#ead099', { w: 4.5, p: 1, passes: 1, angle: -3 });
    p.glaze([[158, 280], [356, 268], [357, 278], [160, 290]], C.umber, 0.18);
    for (const dy of [8, 23]) {
      p.pencil([[164, 254 + dy], [348, 244 + dy]], '#b89458', { w: 0.9, p: 0.45, hand: 0.1 });
    }
  });
  p.outline(leaf, { ink: 'sepia', w: 1.6, p: 0.85 });
  // traditional pierced palm-leaf cord eyelets on left and right margins
  for (const [hx, hy] of [
    [174, 271],
    [340, 260],
  ] as const) {
    p.outline(circle(hx, hy, 3.6, 10), { ink: C.vermilion, w: 1.15, p: 0.85 });
    p.dot(hx, hy, 1.8, C.cocoa, 0.9);
  }
  p.text('−3 + 5 = 2', 256, 266, { size: 24, ink: 'sepia', rot: -0.04 });
  draw_actor(p, 'learner', 600, 510, 300);
  p.layer('near');
  p.layer('peacock', { rho: 1.2, anim: { pivot: [-640, 420], rot: [0.03, 3.6, 0] } });
  peacock(p, -660, 430, 170);

  // ---------------------------------------------------------------- foreground
  butterfly(p, 'butterfly', 520, 10, 22, { rho: 1.3, color: C.tangerine, range: [140, 90] });
  butterfly(p, 'butterfly2', -470, 120, 17, { rho: 1.25, color: C.rose, spot: C.violet, range: [110, 70] });
  p.layer('fore', { rho: 1.45 });
  p.fill(ellipse(0, 670, 230, 110, 40), C.terracotta, { w: 12, p: 0.95, angle: 10 });
  kolam(p, 0, 670, 300);
  for (let i = 0; i < 6; i++) diya(p, -640 + i * 256, 600 + (i % 2) * 30, 32);
  flowers(p, { x0: -820, x1: 820, y0: 720, y1: 820 }, 40, [C.marigold, C.saffron, C.coral], 'marigolds');
  void shade;
  void blob;
  void spline;
  void R;

  // the snail and the five notches that turn up in every drawing
  snail(p, 130, 165, 15, { f: 1 });
  tally(p, 330, 60, 24, { ink: 'dark' });
}

export const india: SceneDef = {
  id: ID,
  hole: DOORWAY,
  draw,
  paper: '#f4e4c4',
  atmos: { haze: '#ebdcb8', light: [-0.65, -0.76], grade: { tint: '#d6974c', amount: 0.07, sat: 1.04 } },
};
