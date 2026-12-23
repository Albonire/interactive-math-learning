import { Pt, arc, blob, circle, ellipse, rect, smooth, spline, thicken } from '../engine/geom';
import { liveFlame, liveWaterRipples } from '../kit/paint';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { rng } from '../engine/rng';
import {
  birds,
  flowers,
  grassTufts,
  land,
  pebbles,
  ridge,
  sky,
  stars,
  streak,
  water,
  glitter,
} from '../kit/nature';
import { person } from '../kit/people';
import { birdRig, fireflies, steam } from '../kit/life';
import { SceneDef, portalOf } from './types';
import { lakeside_figure } from '../kit/lakeside';
import { snail, tally } from '../kit/motif';

const ID = 'ishango';
const P = portalOf(ID);

const MOUTH = circle(P.x, P.y, 151, 84);

function hut(p: Painter, x: number, y: number, s: number): void {
  p.glaze(ellipse(x + s * 0.08, y + 4, s * 1.04, s * 0.16, 20), C.cocoa, 0.22);
  const dome = smooth(
    [
      [x - s, y],
      [x - s * 0.95, y - s * 0.5],
      [x - s * 0.5, y - s * 0.92],
      [x, y - s * 1.02],
      [x + s * 0.5, y - s * 0.92],
      [x + s * 0.95, y - s * 0.5],
      [x + s, y],
    ],
    true,
    2
  );
  p.fill(dome, C.wheat, { w: 9, angle: 80, p: 1, cross: true });
  p.clip(dome, () => {
    p.glaze(rect(x + s * 0.12, y - s * 1.05, s, s * 1.1), C.umber, 0.22);
    p.glaze(ellipse(x - s * 0.32, y - s * 0.62, s * 0.42, s * 0.34, 16), C.ivory, 0.28);
  });
  const R = rng('hut', x);
  for (let i = 0; i < 26; i++) {
    const a = Math.PI + (i / 25) * Math.PI;
    p.pen(
      [
        [x + Math.cos(a) * s * 0.2, y - s * 0.95 - Math.sin(a) * -s * 0.02],
        [x + Math.cos(a) * s * (0.92 + R() * 0.08), y + Math.sin(a) * s * 0.95 * (0.9 + R() * 0.1) + s * 0.02],
      ],
      { ink: 'sepia', w: 1.6, p: 0.55, dots: false }
    );
  }
  const door = smooth(
    [
      [x - s * 0.22, y],
      [x - s * 0.2, y - s * 0.42],
      [x + s * 0.2, y - s * 0.42],
      [x + s * 0.22, y],
    ],
    false,
    2
  );
  p.fill(
    door.concat([
      [x + s * 0.22, y],
      [x - s * 0.22, y],
    ]),
    C.cocoa,
    { w: 6, p: 1 }
  );
  p.outline(dome, { w: 2.2, p: 0.8 });
}

function hippo(p: Painter, x: number, y: number, s: number, f = 1): void {
  // only the top shows: back, head, eye bumps, ears and nostrils above the waterline
  const wl = y + s * 0.1;
  const hump = ellipse(x - f * s * 0.62, y + s * 0.08, s * 0.5, s * 0.2, 20);
  const head = blob(x + f * s * 0.1, y, s * 0.48, s * 0.22, rng('hippo', x), 0.05, 24);
  const muzzle = ellipse(x + f * s * 0.55, y + s * 0.02, s * 0.26, s * 0.19, 18);
  const eye = ellipse(x + f * s * 0.02, y - s * 0.22, s * 0.11, s * 0.1, 12);
  const ears = [-1, 1].map((k) =>
    ellipse(x - f * s * 0.2 + k * s * 0.07, y - s * 0.26, s * 0.05, s * 0.08, 10, k * 0.3)
  );
  const nostrils = [0, 1].map((k) =>
    ellipse(x + f * s * (0.56 + k * 0.12), y - s * 0.14, s * 0.06, s * 0.045, 10)
  );
  p.clip(rect(x - s * 1.4, y - s, s * 2.8, wl - (y - s)), () => {
    const piece = (sh: Pt[], color: string) => {
      p.fill(sh, color, { w: 5, p: 1 });
      p.outline(sh, { w: 1.6, p: 0.75 });
    };
    for (const e of ears) piece(e, shade(C.slate, -0.1));
    piece(hump, shade(C.slate, -0.06));
    piece(head, C.slate);
    piece(eye, C.slate);
    piece(muzzle, shade(C.slate, 0.06));
    p.fill(ellipse(x + f * s * 0.62, y + s * 0.08, s * 0.16, s * 0.08, 12), C.blush, { w: 3, p: 0.7, passes: 1 });
    for (const n of nostrils) p.fill(n, shade(C.slate, 0.1), { w: 2, p: 1, passes: 1 });
    for (const n of nostrils) p.dot(n[0][0] - f * s * 0.05, y - s * 0.14, 1.6, 'dark');
    p.dot(x + f * s * 0.05, y - s * 0.23, 2.4, 'dark');
    p.dot(x + f * s * 0.065, y - s * 0.245, 0.9, 'white');
  });
  // the waterline and its ripples
  for (let k = 0; k < 3; k++) {
    const rx = s * (0.75 + k * 0.28);
    p.pen(arc(x - f * s * 0.1, wl, rx, s * (0.07 + k * 0.03), 0, Math.PI, 18), {
      ink: 'light',
      w: 1.8 - k * 0.4,
      p: 0.7 - k * 0.15,
      dots: false,
    });
  }
  p.pen(
    [
      [x - f * s * 1.1, wl],
      [x + f * s * 0.85, wl],
    ],
    { ink: 'white', w: 2, p: 0.6, dots: false }
  );
}

/**
 * An African fish eagle gliding toward us, seen from below: dark wings held a little
 * up, fingered at the tips, white head and tail, chestnut body. (x, y) is its body,
 * s half its wingspan.
 */
function fishEagle(p: Painter, x: number, y: number, s: number): void {
  const dark = shade(C.cocoa, -0.25);
  const ink = { ink: 'sepia' as const, w: 1.8, p: 0.85 };
  for (const k of [-1, 1]) {
    const X = (u: number) => x + k * u * s;
    const Y = (v: number) => y + v * s;
    // leading edge up and out, primaries spread like fingers, trailing edge back in
    const wing: Pt[] = [
      [X(0.06), Y(-0.1)],
      [X(0.36), Y(-0.24)],
      [X(0.66), Y(-0.28)],
    ];
    // five primaries spread like fingers, from the leading edge round to the trailing one
    for (let i = 0; i < 5; i++) {
      const a = -0.55 + i * 0.27;
      wing.push(
        [X(0.7 + Math.cos(a) * 0.3), Y(-0.12 + Math.sin(a) * 0.3)],
        [X(0.7 + Math.cos(a + 0.12) * 0.17), Y(-0.12 + Math.sin(a + 0.12) * 0.17)]
      );
    }
    wing.push([X(0.6), Y(0.12)], [X(0.36), Y(0.17)], [X(0.08), Y(0.2)]);
    const w = smooth(wing, true, 1);
    p.glaze(w, dark, 0.9);
    p.fill(w, dark, { w: 6, p: 1, angle: k > 0 ? 160 : 20 });
    // the paler band of the flight feathers underneath
    p.wax(
      spline(
        [
          [X(0.12), Y(0.12)],
          [X(0.38), Y(0.08)],
          [X(0.6), Y(0.04)],
        ],
        5
      ),
      shade(C.slate, 0.05),
      { w: s * 0.06, p: 0.55, hand: 0.3 }
    );
    p.outline(w, ink);
  }
  const tail = smooth(
    [
      [x - s * 0.08, y + s * 0.18],
      [x - s * 0.13, y + s * 0.4],
      [x + s * 0.13, y + s * 0.4],
      [x + s * 0.08, y + s * 0.18],
    ],
    true,
    2
  );
  p.fill(tail, C.ivory, { w: 4, p: 1, passes: 1 });
  p.outline(tail, ink);
  const body = ellipse(x, y + s * 0.06, s * 0.1, s * 0.19, 20);
  p.glaze(body, C.rust, 0.9);
  p.fill(body, C.rust, { w: 4, p: 1, angle: 90 });
  // yellow feet tucked under the tail
  for (const k of [-1, 1])
    p.wax(
      [
        [x + k * s * 0.04, y + s * 0.2],
        [x + k * s * 0.05, y + s * 0.26],
      ],
      C.marigold,
      { w: s * 0.03, p: 1, hand: 0.1 }
    );
  const head = ellipse(x, y - s * 0.13, s * 0.085, s * 0.12, 18);
  p.fill(head, C.ivory, { w: 4, p: 1, passes: 1 });
  p.fill(
    [
      [x - s * 0.03, y - s * 0.23],
      [x + s * 0.03, y - s * 0.23],
      [x, y - s * 0.29],
    ],
    C.marigold,
    { w: 2, p: 1, passes: 1 }
  );
  p.dot(x - s * 0.035, y - s * 0.17, s * 0.012, 'dark');
  p.dot(x + s * 0.035, y - s * 0.17, s * 0.012, 'dark');
  p.outline(body, ink);
  p.outline(head, ink);
}

function canoe(p: Painter, x: number, y: number, s: number): void {
  const hull = smooth(
    [
      [x - s, y - s * 0.12],
      [x - s * 0.7, y + s * 0.1],
      [x + s * 0.7, y + s * 0.1],
      [x + s, y - s * 0.12],
      [x + s * 0.6, y - s * 0.02],
      [x - s * 0.6, y - s * 0.02],
    ],
    true,
    2
  );
  person(p, {
    x: x - s * 0.35,
    y: y + s * 0.02,
    h: s * 0.75,
    facing: 1,
    skin: C.skin4,
    outfit: 'wrap',
    color: C.ochre,
    hair: 'crop',
    hairColor: C.cocoa,
    hands: { l: [x - s * 0.1, y - s * 0.35], r: [x + s * 0.05, y - s * 0.4] },
    seed: 'c1',
  });
  p.pen(
    [
      [x - s * 0.1, y - s * 0.6],
      [x + s * 0.35, y + s * 0.35],
    ],
    { ink: 'sepia', w: 3, p: 0.9 }
  );
  person(p, {
    x: x + s * 0.45,
    y: y + s * 0.02,
    h: s * 0.7,
    facing: -1,
    skin: C.skin5,
    outfit: 'wrap',
    color: C.terracotta,
    hair: 'short',
    hairColor: C.cocoa,
    hands: { l: [x + s * 0.2, y - s * 0.2], r: [x + s * 0.65, y - s * 0.32] },
    seed: 'c2',
  });
  p.fill(hull, C.umber, { w: 6, p: 1, angle: 5 });
  p.outline(hull, { w: 2, p: 0.85 });
}

function fire(p: Painter, x: number, y: number, s: number): void {
  p.glaze(ellipse(x, y + s * 0.14, s * 1.15, s * 0.26, 20), C.cocoa, 0.26);
  p.light(x, y - s * 0.4, s * 2.6, C.marigold, 0.34);
  p.light(x, y + s * 0.05, s * 2.2, C.tangerine, 0.28);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const l = s * 0.92;
    p.wax(
      [
        [x - Math.cos(a) * l, y + s * 0.15 - Math.sin(a) * s * 0.1],
        [x + Math.cos(a) * l * 0.4, y - s * 0.1],
      ],
      C.bark,
      { w: s * 0.18, p: 1, hand: 0.2 }
    );
  }
  p.glaze(ellipse(x, y + s * 0.04, s * 0.56, s * 0.16, 16), C.red, 0.42);
  const R = rng('fire', x);
  const flame = (sc: number, color: string) => {
    const pts: Pt[] = [
      [x - s * 0.6 * sc, y],
      [x - s * 0.5 * sc, y - s * 0.6 * sc],
      [x - s * 0.2 * sc, y - s * 1.2 * sc],
      [x + (R() - 0.5) * s * 0.2, y - s * 1.75 * sc],
      [x + s * 0.25 * sc, y - s * 1.05 * sc],
      [x + s * 0.55 * sc, y - s * 0.5 * sc],
      [x + s * 0.6 * sc, y],
    ];
    const sh = smooth(pts, true, 2);
    p.fill(sh, color, { w: 6, p: 1, angle: 80, under: 0.9 });
    return sh;
  };
  const outer = flame(1.04, C.tangerine);
  flame(0.74, C.marigold);
  flame(0.46, C.lemon);
  p.fill(ellipse(x, y - s * 0.28, s * 0.18, s * 0.26, 14), C.ivory, { w: 3, p: 1, passes: 1 });
  p.outline(outer, { ink: 'red', w: 1.8, p: 0.65 });
  for (let i = 0; i < 8; i++)
    p.spot(x + (R() - 0.5) * s * 1.5, y - s * (1.75 + R() * 1.35), 2.8, i % 2 ? C.marigold : C.lemon);
}

/** The Ishango bone with notch groups 11, 13, 17, 19 along one side and a quartz tip. */
function ishangoBone(p: Painter, x: number, y: number, len: number, rot: number): void {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const T = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
  const w = len * 0.1;
  const outline = smooth(
    [
      T(-len / 2, -w * 0.6),
      T(-len * 0.3, -w * 0.45),
      T(len * 0.3, -w * 0.4),
      T(len / 2, -w * 0.55),
      T(len / 2 + w * 0.2, 0),
      T(len / 2, w * 0.55),
      T(len * 0.3, w * 0.4),
      T(-len * 0.3, w * 0.45),
      T(-len / 2, w * 0.6),
      T(-len / 2 - w * 0.25, 0),
    ],
    true,
    2
  );
  p.fill(outline, C.cream, { w: 6, p: 1, angle: (rot * 180) / Math.PI });
  p.fill(
    outline.map(([a, b]) => [a, b + w * 0.12] as Pt),
    C.sand,
    { w: 5, p: 0.6, passes: 1, under: 0 }
  );
  // quartz tip
  const q = smooth(
    [
      T(len / 2 + w * 0.1, -w * 0.3),
      T(len / 2 + w * 0.9, -w * 0.15),
      T(len / 2 + w * 1.1, w * 0.1),
      T(len / 2 + w * 0.15, w * 0.3),
    ],
    true,
    1
  );
  p.fill(q, C.mist, { w: 4, p: 1, passes: 1 });
  p.outline(q, { w: 1.8, p: 0.85 });
  p.outline(outline, { w: 2.2, p: 0.9 });
  const groups = [11, 13, 17, 19];
  const total = groups.reduce((a, b) => a + b, 0) + groups.length * 2;
  let k = 0;
  const startU = -len * 0.42;
  const step = (len * 0.82) / total;
  for (const g of groups) {
    for (let i = 0; i < g; i++) {
      const u = startU + (k + i) * step;
      const l = w * (0.35 + ((i * 7) % 5) * 0.03);
      p.pen([T(u, -w * 0.38), T(u + step * 0.15, -w * 0.38 + l)], {
        ink: 'sepia',
        w: 3.5,
        p: 1,
        dots: false,
        wobble: 0,
      });
    }
    const mid = startU + (k + g / 2) * step;
    p.text(String(g), ...T(mid, -w * 1.25), { size: w * 0.81, ink: 'white', rot });
    k += g + 2;
  }
}

/** A hand stencil: ochre blown around a hand held to the wall, or a hand pressed in paint. */
function hand(p: Painter, x: number, y: number, s: number, rot: number, color: string, blown: boolean): void {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  const T = (u: number, v: number): Pt => [x + u * c - v * sn, y + u * sn + v * c];
  const parts: Pt[][] = [ellipse(...T(0, 0), s * 0.34, s * 0.4, 18, rot)];
  // fingers: base offset along the palm top, angle, length
  const fingers: Array<[number, number, number]> = [
    [-0.36, -1.05, 0.42],
    [-0.2, -0.22, 0.62],
    [-0.04, -0.05, 0.7],
    [0.12, 0.1, 0.64],
    [0.27, 0.3, 0.5],
  ];
  for (const [u, a, l] of fingers) {
    const bx = u * s;
    const by = u < -0.3 ? -0.05 * s : -0.3 * s;
    const ex = bx + Math.sin(a) * l * s;
    const ey = by - Math.cos(a) * l * s;
    parts.push(thicken([T(bx, by), T((bx + ex) / 2, (by + ey) / 2), T(ex, ey)], [s * 0.13, s * 0.12, s * 0.09]));
  }
  if (blown) {
    const R = rng('spray', x, y);
    for (let i = 0; i < 140; i++) {
      const a = R() * Math.PI * 2;
      const d = s * (0.45 + Math.pow(R(), 1.6) * 0.8);
      p.spot(...T(Math.cos(a) * d * 0.85, -s * 0.28 + Math.sin(a) * d * 1.1), 2.5 + R() * 3.5, color, 0.75);
    }
    for (const sh of parts) p.fill(sh, C.umber, { w: 4, p: 1, passes: 1 });
  } else {
    for (const sh of parts) p.fill(sh, color, { w: 4, p: 0.9, passes: 1 });
  }
}

function acacia(p: Painter, x: number, y: number, s: number, f: number) {
  const random = rng('acacia', x);
  const dark = '#202638';
  const point = (u: number, v: number): Pt => [x + u * s * f, y + v * s];
  const branch = (a: Pt, b: Pt, c: Pt, w: number) => {
    const line = spline([a, b, c], 4);
    const shape = thicken(
      line,
      line.map((_, i) => s * w * (1 - i / line.length))
    );
    p.fill(shape, dark, { angle: 75, w: Math.max(4, (s * w) / 6), p: 1.12, gap: 0.47 });
    p.outline(shape, { ink: dark, w: 3, p: 1 });
    p.wax(line, '#723d37', { w: Math.max(2, s * w * 0.15), p: 0.88 });
  };
  branch(point(0, 0), point(-36, -250), point(82, -536), 76);
  for (const [u, v] of [
    [-102, -467],
    [276, -431],
    [188, -488],
    [402, -515],
    [86, -557],
    [272, -572],
    [-42, -534],
  ]) {
    const start = point(-22, -245 - random() * 109);
    const mid = point(u * 0.39, -377 + random() * 72);
    branch(start, mid, point(u, v), 23);
    for (const d of [-76, -28, 43, 99]) {
      const [cx, cy] = point(u + d, v + random() * 25);
      if (d === -28 || d === 43) branch(mid, point(u + d * 0.3, v + 45), [cx, cy], 9);
      const crown = blob(cx, cy, 80 * s, 30 * s, random, 0.28, 22);
      p.fill(crown, '#213b39', { w: 11, p: 1.12, angle: -8, gap: 0.49 });
      for (let j = 0; j < 30; j++) {
        const a = cx + (random() - 0.5) * 162 * s;
        const b = cy + (random() - 0.5) * 61 * s;
        p.wax(
          [
            [a, b],
            [a + random() * 27 * s, b - 7 * s],
          ],
          b < cy - 13 * s ? '#65703a' : j % 2 ? '#172c34' : '#2b5142',
          { w: (4 + random() * 13) * s, p: 1.06 }
        );
      }
    }
  }
}

function draw(p: Painter): void {
  const R = rng(ID);
  p.layer('sky', { rho: 0.65 });
  sky(
    p,
    [
      { t: 0, color: '#162849' },
      { t: 0.35, color: '#35456e' },
      { t: 0.5, color: '#87647e' },
      { t: 0.62, color: '#db7161' },
      { t: 0.78, color: '#f29951' },
      { t: 0.96, color: '#ffda88' },
    ],
    100,
    { angle: -3, w: 15 }
  );
  stars(p, { x0: -815, y0: -810, x1: 810, y1: -325 }, 160, 'sky');
  p.layer('clouds', { rho: 0.71, anim: { pivot: [0, 0], move: [36, 2, 38, 0] } });
  for (let i = 0; i < 96; i++) {
    const x = R() * 1640 - 820,
      y = -435 + R() * 395;
    const len = 28 + R() * 192;
    p.wax(
      [
        [x, y],
        [x + len * 0.45, y - 6],
        [x + len, y - 4 - R() * 17],
      ],
      i % 3 === 0 ? '#fff0b4' : y < -260 ? '#fa9980' : '#ef6647',
      { w: 3 + R() * 9, alpha: 0.32 + R() * 0.45, p: 0.9 }
    );
  }
  p.layer('halo', { rho: 1 });
  p.light(P.x, P.y, 330, '#ff9c4c', 0.42);
  p.light(P.x, P.y, 236, '#ffbd54', 0.5);
  // the rays: wedges of wax, long and short by turns, thinning away from the disc
  for (let i = 0; i < 48; i++) {
    const a = ((i + (R() - 0.5) * 0.3) * 2 * Math.PI) / 48;
    const r0 = 172 + R() * 5;
    const r1 = (i % 2 ? 206 : 238) + R() * 16;
    const half = i % 2 ? 0.016 : 0.024;
    p.fill(
      [
        [P.x + r0 * Math.cos(a - half), P.y + r0 * Math.sin(a - half)],
        [P.x + r1 * Math.cos(a), P.y + r1 * Math.sin(a)],
        [P.x + r0 * Math.cos(a + half), P.y + r0 * Math.sin(a + half)],
      ],
      i % 2 ? '#ffc766' : '#ffe08a',
      { w: 4, p: 0.86, passes: 1, angle: (a * 180) / Math.PI }
    );
  }
  p.portal();
  p.layer('veil', { veil: true, undraw: [0.14, 0.68] });
  const sun = circle(P.x, P.y, 157, 84);
  p.fill(sun, '#ffe67c', { w: 15, p: 1, angle: 6, gap: 0.48 });
  p.bands(
    sun,
    [
      { t: 0, color: '#fff7c4' },
      { t: 0.6, color: '#ffe677' },
      { t: 1, color: '#ffb535' },
    ],
    { angle: -3, w: 10, p: 1.1 }
  );
  p.layer('rim');
  p.wax(MOUTH, C.cream, { w: 6, closed: true, p: 1 });
  for (let i = 0; i < 14; i++) {
    const a = (2 * Math.PI * i) / 14;
    const r = 158 + 4 * Math.sin(i * 8);
    const points: Pt[] = Array.from({ length: 22 }, (_, j) => {
      const angle = a + j * 0.018;
      return [P.x + Math.cos(angle) * r, P.y + Math.sin(angle) * r];
    });
    p.wax(points, i % 3 ? C.butter : C.ochre, { w: 3.5, p: 0.98 });
  }
  p.layer('cloud-ribbons', { rho: 1.07, anim: { pivot: [0, 0], move: [15, 2, 28, 0] } });
  streak(p, -151, -182, 160, { color: '#ffc260', under: C.coral, n: 3, h: 6 });
  streak(p, 274, -103, 175, { color: '#ffc266', under: C.tangerine, n: 4, h: 7 });
  p.layer('mountains', { rho: 1.045 });
  for (const [i, peaks] of (
    [
      [
        [-835, -125],
        [-495, -155],
        [-250, -94],
        [-188, -87],
        [-113, -54],
        [-29, -35],
        [81, -47],
        [163, -94],
        [275, -144],
        [328, -201],
        [369, -198],
        [475, -117],
        [621, -91],
        [830, -157],
      ],
      [
        [-832, -55],
        [-440, -80],
        [-320, -142],
        [-276, -138],
        [-192, -73],
        [-40, -13],
        [75, -4],
        [259, -86],
        [396, -77],
        [553, -140],
        [830, -40],
      ],
      [
        [-824, -29],
        [-429, -46],
        [-251, -51],
        [-118, -7],
        [40, 18],
        [190, -5],
        [360, -24],
        [547, -88],
        [834, -53],
      ],
    ] as Pt[][]
  ).entries()) {
    const line = spline(peaks, 6);
    const col = ['#af5560', '#654263', '#363658'][i];
    const shape = land(
      p,
      line,
      [
        { t: 0, color: col },
        { t: 1, color: shade(col, -0.32) },
      ],
      { bottom: 80, angle: 4, w: 10, p: 1.05, outline: false }
    );
    p.clip(shape, () => {
      for (const [x, y] of line) {
        if (R() < 0.45) continue;
        p.wax(
          [
            [x, y],
            [x - 34, y + 31],
            [x - 45 - R() * 48, y + 32 + R() * 32],
          ],
          i === 0 ? '#ffa261' : '#d26d59',
          { w: 4 + R() * 10, p: 0.8, alpha: 0.32 }
        );
      }
    });
    p.wax(line, shade(col, 0.13), { w: 5, p: 1 });
  }
  p.layer('distant-shore', { rho: 1.06 });
  for (let i = 0; i < 30; i++) {
    const x = -799 + i * 55;
    const h = 16 + Math.abs(x - 40) * R() * 0.16;
    p.wax(
      [
        [x, 45],
        [x + 4, 45 - h],
      ],
      '#1d3145',
      { w: 6, p: 1 }
    );
    p.fill(blob(x, 45 - h, h * 0.65, h * 0.25, R, 0.2, 16), '#203846', { w: 6, p: 1, angle: 3 });
  }
  land(p, ridge(R, -820, 820, 49, 24, 14), '#182f42', { bottom: 78, w: 10, angle: 0, p: 1 });
  p.layer('lake', { rho: 1.08 });
  water(
    p,
    rect(-825, 42, 1650, 230),
    [
      { t: 0, color: '#f8894b' },
      { t: 0.31, color: '#ba6668' },
      { t: 0.61, color: '#586383' },
      { t: 1, color: '#1b435d' },
    ],
    { region: { x0: -810, x1: 810, y0: 45, y1: 265 }, ripples: 78, glints: '#f5a76d', seed: 'lake' }
  );
  for (let i = 0; i < 108; i++) {
    const y = 45 + R() * 196,
      x = P.x + (R() - 0.5) * (325 - y * 0.65);
    p.wax(
      [
        [x - 12, y],
        [x + 9 + R() * 55, y + 1],
      ],
      i % 3 ? '#ffb342' : '#fff292',
      { w: 3 + R() * 7, p: 1 }
    );
  }
  glitter(p, P.x, 48, 232, 115, [C.ivory, C.butter, C.butter, C.peach]);
  p.live('ripples', { rho: 1.08 }, (lp, t) =>
    liveWaterRipples(lp, t, { x0: -610, y0: 51, x1: 555, y1: 206 }, { count: 26, seed: 3 })
  );
  p.layer('canoe', { rho: 1.09, anim: { pivot: [-98, 83], move: [22, 2, 22, 0.35], rot: [0.014, 6, 0] } });
  canoe(p, -98, 83, 64);
  p.layer('hippos', { rho: 1.09, anim: { pivot: [302, 108], move: [5, 3, 7, 0.4] } });
  hippo(p, 307, 108, 54, -1);
  p.layer('birds', { rho: 1.12, anim: { pivot: [160, -200], move: [38, -10, 17, 0] } });
  birds(p, 143, -217, 7, 157);
  birdRig(p, 'osprey', -132, -268, 31, { color: C.midnight, wing: C.midnight, rho: 1.15, f: 1, speed: 2.8 });
  p.layer('shore', { rho: 1.14 });
  const shore = spline(
    [
      [-830, 102],
      [-492, 135],
      [-190, 201],
      [17, 226],
      [213, 199],
      [381, 140],
      [825, 106],
    ],
    6
  );
  land(
    p,
    shore,
    [
      { t: 0, color: '#c96433' },
      { t: 0.16, color: '#873e34' },
      { t: 0.4, color: '#412337' },
      { t: 1, color: '#212036' },
    ],
    { w: 19, angle: -3, p: 1 }
  );
  p.wax(shore, C.ochre, { w: 7, p: 0.94 });
  for (const f of [-1, 1]) {
    grassTufts(
      p,
      { x0: 335 * f, x1: 820 * f, y0: 133, y1: 340 },
      112,
      ['#253c34', '#4c472b', '#bb7628', C.ochre],
      'shore' + f,
      62
    );
  }
  hut(p, -524, 183, 89);
  hut(p, -666, 165, 133);
  p.layer('acacia', { rho: 1.16, apron: false });
  acacia(p, 665, 214, 1.09, -1);
  p.layer('embers', { rho: 1.17 });
  for (let i = 0; i < 8; i++) {
    p.glaze(ellipse(-34, 303, 355 - 38 * i, 87 - i * 9), i < 5 ? '#ee6530' : '#ffac3c', 0.24);
  }
  pebbles(p, { x0: -660, x1: 660, y0: 254, y1: 432 }, 70, [C.sand, C.stone, C.clay], 'ishango-peb');
  lakeside_figure(p, 'fisher', 471, 286, 1.01);
  lakeside_figure(p, 'child', 176, 318, 0.78);
  lakeside_figure(p, 'carver', -260, 335, 1.07);
  p.layer('fire', { rho: 1.18 });
  for (let i = 0; i < 16; i++) {
    const x = -33 + 94 * Math.cos(i * 0.4),
      y = 297 + 25 * Math.sin(i * 0.4);
    const rock = blob(x, y, 15 + R() * 11, 8 + R() * 8, R, 0.15);
    p.fill(rock, '#54303a', { p: 1.1, w: 6 });
    p.wax(
      [
        [x - 10, y - 5],
        [x, y - 8],
        [x + 9, y - 6],
      ],
      C.ochre,
      { w: 4, p: 1 }
    );
  }
  p.with({ glow: 1 }, () => fire(p, -33, 290, 66));
  p.live('fire-live', { rho: 1.18 }, (lp, t) => {
    for (let i = 0; i < 7; i++) {
      const x = -33 + Math.cos(i * 2.2) * 36;
      const h = 54 + Math.sin(6 * t + i * 4) * 16 + (i % 3) * 22;
      const tip = x + Math.cos(t * 5.3 + i) * 16;
      const flame: Pt[] = [
        [x - 13, 286],
        [x - 19, 258],
        [tip - 6, 283 - h * 0.7],
        [tip + 6, 276 - h],
        [tip + 7, 280 - h * 0.6],
        [x + 20, 267],
        [x + 12, 288],
      ];
      lp.fill(smooth(flame, true, 1), i < 3 ? '#f44f1e' : i < 6 ? '#ff9a1f' : '#ffdd52', {
        w: 6,
        p: 1.1,
        angle: 84,
        gap: 0.5,
      });
    }
    liveFlame(lp, t, -33, 281, 44, { tongues: 3, sparks: 12, seed: 7 });
  });
  p.layer('logs', { rho: 1.18 });
  for (const d of [-1, 1]) {
    p.wax(
      [
        [-33 - d * 67, 283],
        [-33 + d * 59, 308],
      ],
      '#331d28',
      { w: 18, p: 1.1 }
    );
    p.wax(
      [
        [-33 - d * 67, 277],
        [-33 + d * 59, 302],
      ],
      '#e8782f',
      { w: 4, p: 1 }
    );
  }
  steam(p, 'fire-smoke', -36, 176, 96, { rho: 1.18, color: C.sand });
  // the dark banks on either side run on past the sheet, the grass on them does not
  p.layer('banks', { rho: 1.35, apron: true });
  for (const f of [-1, 1]) {
    const base: Pt[] = [
      [f * 832, -790],
      [f * 718, -627],
      [f * 777, -337],
      [f * 728, -103],
      [f * 781, 98],
      [f * 649, 237],
      [f * 456, 322],
      [f * 315, 463],
      [f * 140, 547],
      [f * 120, 820],
      [f * 835, 824],
    ];
    p.fill(base, '#212337', { w: 23, p: 1.1 });
  }
  p.layer('fore', { rho: 1.35 });
  for (const f of [-1, 1]) {
    for (let i = 0; i < 94; i++) {
      const x = f * (345 + R() * 450),
        y = 533 - Math.abs(x) * 0.39 + R() * 155;
      const h = 29 + R() * 107;
      const a = x + f * (R() - 0.69) * 128;
      const blade = thicken(
        [
          [x, y],
          [x + (a - x) * 0.36, y - h * 0.58],
          [a, y - h],
        ],
        [15 + R() * 23, 21, 1]
      );
      p.fill(blade, ['#162d38', '#213f3c', '#2f5349', '#202537'][i % 4], { w: 7, angle: 88, p: 1.12 });
      p.wax(
        [
          [x, y],
          [a, y - h],
        ],
        i % 3 ? '#778038' : C.ochre,
        { w: 3, p: 0.8 }
      );
    }
  }
  grassTufts(p, { x0: -800, x1: 800, y0: 425, y1: 800 }, 138, [C.moss, C.olive, C.ochre, C.pine], 'floor', 60);
  flowers(p, { x0: -760, x1: 760, y0: 395, y1: 540 }, 38, [C.butter, C.coral, C.ivory], 'flowers');
  ishangoBone(p, 0, 594, 465, -0.05);
  hand(p, -268, 695, 62, 0.12, C.terracotta, false);
  hand(p, 272, 676, 83, -0.24, C.ochre, true);
  fireflies(p, 'fireflies', { x0: -572, x1: -312, y0: 145, y1: 343 }, 11, { rho: 1.24 });
  fireflies(p, 'fireflies-r', { x0: 275, x1: 551, y0: 80, y1: 320 }, 12, { rho: 1.24 });
  p.layer('eagle', {
    rho: 1.45,
    enter: [0.08, 0.26],
    anim: { pivot: [-275, -250], move: [26, -12, 7, 0], rot: [0.05, 7, 0.3] },
  });
  fishEagle(p, -275, -250, 95);
  snail(p, 257, 340, 18, { f: -1 });
  tally(p, -141, 345, 32, { ink: 'white' });
}

export const ishango: SceneDef = {
  id: ID,
  hole: MOUTH,
  draw,
  paper: '#f7bf7a',
  atmos: { haze: '#fdad78', light: [-0.62, -0.65], grade: { tint: '#ee8b42', amount: 0.07, sat: 1.06 } },
};
