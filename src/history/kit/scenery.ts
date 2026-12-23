import { arc, ellipse, rect, spline, type Pt } from '../engine/geom';
import type { Painter } from '../engine/painter';
import { shade, mix } from '../engine/palette';
import { rng, TAU } from '../engine/rng';
import { birds, fern, flowers, glitter, grassTufts, reeds } from './nature';
import { fairyLights, gear, ship } from './props';

const ink = '#312337',
  gold = '#f5b343',
  cream = '#fff3cd',
  teal = '#186962',
  night = '#16253f',
  clay = '#aa472c';

function stroke(p: Painter, path: Pt[], color: string, w: number) {
  p.wax(path, color, { w, p: 1.07, hand: 0.26 });
}

function enamel(p: Painter, path: Pt[], color: string, width = 3) {
  p.fill(path, color, { w: 5, angle: 116, p: 1.1, passes: 2, gap: 0.5 });
  p.outline(path, { ink, w: width, p: 1, wobble: 0.26 });
}

function branch(p: Painter, x: number, y: number, reach: number, rise: number, tint: string, fruit?: string) {
  const random = rng('leaves', x, y);
  const point = (u: number): Pt => [x + reach * u, y + rise * u + Math.sin(Math.PI * u) * 42];
  const stem = spline([point(0), point(0.45), point(1)], 8);
  stroke(p, stem, ink, 14);
  stroke(p, stem, '#82503a', 6);
  for (let i = 0; i < 12; i++) {
    const u = (i + random() * 0.6) / 12;
    const [a, b] = point(u);
    const length = (0.5 + random() * 0.6) * (1.16 - u * 0.55);
    const dx = Math.sign(reach) * length * (52 + random() * 90);
    const dy = (i % 2 ? 1 : -1) * length * (50 + random() * 80) + rise * 0.09;
    const position = (v: number, k: number): Pt => [a + dx * v + dy * k, b + dy * v - dx * k];
    const color = shade(tint, random() * 0.28 - 0.17);
    const leaf = [
      position(0, 0),
      position(0.25, -0.12),
      position(0.61, -0.17),
      position(1, 0),
      position(0.6, 0.14),
      position(0.2, 0.11),
    ];
    enamel(p, leaf, color, 2);
    stroke(p, [position(0, 0), position(0.45, -0.03), position(0.92, 0)], mix(color, gold, 0.54), 2.8);
    for (let j = 1; j < 4; j++) stroke(p, [position(j * 0.16, 0), position(j * 0.16 + 0.16, 0.11)], shade(color, 0.23), 1.6);
    if (fruit && i % 3 === 1)
      for (let k = 0; k < 4; k++) {
        const cx = a + Math.cos(k * 2) * 11,
          cy = b + 15 + k * 9;
        enamel(p, ellipse(cx, cy, 9, 12, 12), fruit, 2);
        p.dot(cx - 3, cy - 4, 2.7, cream);
      }
  }
}

function leaves(p: Painter, x: number, y: number, reach: number, rise: number, tint: string, fruit?: string) {
  p.layer('bough' + x + y, { rho: 1.32, anim: { pivot: [x, y], rot: [0.035, 7.4, x * 0.07] } });
  branch(p, x, y, reach, rise, tint, fruit);
}

/** Leaves or petals coming down on the air: they slide from side to side, turn over and tip as they go. */
function breeze(p: Painter, color: string, fall: number, spread = 730) {
  const random = rng('drift', color);
  const seeds = Array.from({ length: 20 }, () => [random() * 2 - 1, random(), random() * TAU, random() * 5 + 5, 0.75 + random() * 0.5]);
  const back = shade(color, -0.22);
  const vein = shade(color, -0.46);
  p.live('breeze', { rho: 1.12 }, (lp, t) => {
    for (const [x, y, a, w, pace] of seeds) {
      const phase = a + t * 0.83 * pace;
      const dy = ((y + t * fall * pace) % 1) * 1420 - 710;
      // it hangs at the end of each swing and drops through the middle of it
      const dx = x * spread + 58 * Math.sin(phase);
      const cy = dy - 11 * Math.cos(2 * phase);
      const lean = 0.75 * Math.cos(phase) + a;
      const face = Math.cos(phase * 1.6 + a);
      const half = w * 0.42 * Math.max(0.2, Math.abs(face));
      const ux = Math.cos(lean);
      const uy = Math.sin(lean);
      const at = (u: number, v: number): Pt => [dx + ux * u * w - uy * v * half, cy + uy * u * w + ux * v * half];
      lp.flat([at(-1, 0), at(-0.45, -0.8), at(0.2, -0.95), at(1, 0), at(0.2, 0.95), at(-0.45, 0.8)], face > 0 ? color : back, 0.95);
      lp.liner([at(-1.35, 0.1), at(0.8, 0)], vein, { w: 1, p: 0.7, hand: 0.1, boil: 0.3 });
    }
  });
}

function pot(p: Painter, x: number, y: number, s: number, color: string) {
  const at = (u: number, v: number): Pt => [x + u * s, y + v * s];
  p.glaze(ellipse(x + 18, y, 102 * s, 16 * s), ink, 0.4);
  for (const k of [-1, 1]) {
    const handle = spline([at(k * 34, -178), at(k * 85, -155), at(k * 58, -108)], 8);
    stroke(p, handle, ink, 18 * s);
    stroke(p, handle, color, 10 * s);
  }
  enamel(
    p,
    [-1, 1].flatMap((k) => {
      const side = [at(k * 34, -196), at(k * 31, -151), at(k * 66, -119), at(k * 71, -86), at(k * 34, -9), at(k * 41, 0)];
      return k < 0 ? side : side.reverse();
    }),
    color
  );
  enamel(p, ellipse(x, y - 196 * s, 46 * s, 10 * s), ink);
  for (const h of [-172, -118, -62, -18])
    stroke(
      p,
      [at(h === -172 ? -31 : h === -18 ? -38 : -57, h), at(0, h + 5), at(h === -172 ? 31 : h === -18 ? 38 : 57, h)],
      gold,
      7 * s
    );
  for (let i = -2; i <= 2; i++) {
    const a = 24 * i;
    stroke(p, [at(a - 12, -76), at(a, -102), at(a + 12, -76)], night, 6 * s);
    p.dot(...at(a, -77), 4 * s, cream);
  }
  stroke(p, [at(-41, -131), at(-58, -98), at(-46, -65)], mix(color, cream, 0.43), 7 * s);
}

function pendant(p: Painter, x: number, y: number, color: string, round = false, glowR = 180) {
  p.layer('pendant' + x, { rho: 1.13, anim: { pivot: [x, y - 270], rot: [0.034, 6 + x * 0.001, x] } });
  stroke(
    p,
    [
      [x, -830],
      [x, y - 88],
    ],
    ink,
    4
  );
  for (let i = 0; i < 5; i++) p.dot(x, y - 88 - i * 13, 5, gold);
  p.light(x, y, glowR, gold, 0.5);
  const shade = round
    ? ellipse(x, y, 60, 74)
    : ([
        [x - 49, y - 51],
        [x, y - 86],
        [x + 49, y - 51],
        [x + 36, y + 50],
        [x, y + 77],
        [x - 36, y + 50],
      ] as Pt[]);
  enamel(p, shade, color, 4);
  for (let i = -2; i <= 2; i++) {
    const u = x + i * 16;
    stroke(
      p,
      spline(
        [
          [u, y - 49],
          [x + i * (round ? 24 : 17), y],
          [u, y + 46],
        ],
        6
      ),
      i % 2 ? gold : cream,
      round ? 5 : 8
    );
  }
  for (const b of [-1, 1]) {
    stroke(
      p,
      [
        [x - 46, y + b * 54],
        [x + 46, y + b * 54],
      ],
      ink,
      10
    );
    stroke(
      p,
      [
        [x - 40, y + b * 52],
        [x + 40, y + b * 52],
      ],
      gold,
      4
    );
  }
  for (let i = -3; i <= 3; i++)
    stroke(
      p,
      [
        [x + i * 2, y + 74],
        [x + i * 4, y + 117],
      ],
      i % 2 ? color : gold,
      3
    );
  p.dot(x, y + 80, 10, gold);
}

function pennants(p: Painter, x: number, y: number, length: number, colors: string[]) {
  p.layer('pennants' + x, { rho: 1.17, anim: { pivot: [x, y], rot: [0.015, 4.2, 1] } });
  const at = (i: number): Pt => [x + (length * i) / 13, y + Math.sin((Math.PI * i) / 13) * 84];
  stroke(
    p,
    Array.from({ length: 14 }, (_, i) => at(i)),
    ink,
    5
  );
  for (let i = 0; i < 13; i++) {
    const [a, b] = at(i),
      [c, d] = at(i + 1);
    enamel(
      p,
      [
        [a + 2, b],
        [c - 2, d],
        [(a + c) / 2 + 6, b + 65],
      ],
      colors[i % colors.length],
      2
    );
    stroke(
      p,
      [
        [a + 6, b + 10],
        [c - 7, d + 10],
      ],
      cream,
      4
    );
  }
}

function ornament(p: Painter, x: number, y: number, r: number, n: number, color: string) {
  const at = (k: number, m: number): Pt => [x + r * Math.cos((k * TAU) / n) * m, y + r * Math.sin((k * TAU) / n) * m];
  for (let i = 0; i < n; i++) {
    const path = [at(i, 0.48), at(i - 0.32, 0.76), at(i, 1), at(i + 0.32, 0.76), at(i, 0.48)];
    stroke(p, path, color, 3);
    p.dot(...at(i + 0.5, 0.89), 3.6, color);
  }
}

export function courtyard(
  p: Painter,
  era: 'babilonia' | 'egipto' | 'alejandria' | 'siracusa' | 'wei' | 'india' | 'copan' | 'bagdad' | 'pisa'
) {
  p.layer('courtyard', { rho: 1.1 });
  switch (era) {
    case 'babilonia':
      glitter(p, -475, 95, 175, 130, [gold, cream]);
      pot(p, -593, 445, 1.12, '#99442d');
      pot(p, -476, 458, 0.71, '#206182');
      reeds(p, -701, 474, 290, 17, { colors: [teal, '#60813c', '#ad9638'] });
      grassTufts(p, { x0: 423, x1: 757, y0: 390, y1: 490 }, 32, [teal, '#55652b', '#ae7c29'], 'dates', 41);
      leaves(p, 833, -425, -518, 109, '#315533', '#b84623');
      breeze(p, '#fdd282', 0.066);
      break;
    case 'egipto':
      for (const x of [-151, 292]) {
        stroke(
          p,
          [
            [x, -522],
            [x, 85],
          ],
          '#285379',
          14
        );
        for (let i = 0; i < 13; i++)
          enamel(
            p,
            [
              [x, -510 + i * 46],
              [x + 14, -492 + i * 46],
              [x, -474 + i * 46],
              [x - 14, -492 + i * 46],
            ],
            i % 2 ? gold : teal,
            2
          );
      }
      reeds(p, -642, 512, 310, 16, { papyrus: true, colors: [teal, '#49722c', '#8b9533'] });
      reeds(p, 686, 517, 235, 12, { papyrus: true, colors: [teal, '#557e54'] });
      for (let i = 0; i < 5; i++) {
        const x = -747 + 57 * i,
          y = 420 + 21 * Math.sin(i * 3.8);
        for (let j = -2; j <= 2; j++) enamel(p, ellipse(x + j * 10, y, 9, 26, 14, j * 0.54), j % 2 ? '#77b4c2' : cream, 1.8);
        p.dot(x, y + 12, 10, gold);
      }
      p.layer('flock', { rho: 1.04, anim: { pivot: [-500, -220], move: [55, 15, 17, 1] } });
      birds(p, -420, -279, 9, 155, 'nile');
      break;
    case 'alejandria':
      for (const x of [-1, 1]) {
        const a = x * 365;
        for (let i = 0; i < 8; i++) {
          const b = -290 + i * 48;
          stroke(
            p,
            [
              [a, b],
              [a - x * 32, b],
              [a - x * 32, b + 26],
              [a - x * 14, b + 26],
              [a - x * 14, b + 15],
            ],
            '#843925',
            5
          );
        }
        ornament(p, x * 292, -255, 53, 8, '#724223');
      }
      pot(p, 635, 407, 0.93, clay);
      pot(p, 704, 439, 0.64, '#274e67');
      leaves(p, -815, -413, 387, 97, teal, '#69414f');
      leaves(p, 819, -440, -426, 80, '#495d34');
      break;
    case 'siracusa':
      ship(p, 354, -15, 129, { sail: clay, hull: ink, lateen: true });
      ship(p, -344, -55, 78, { sail: cream, hull: clay });
      glitter(p, 295, -10, 54, 105, [cream, gold]);
      pot(p, 604, 446, 1.15, '#ac502b');
      pot(p, 710, 466, 0.78, teal);
      for (let i = 0; i < 8; i++) {
        const x = 172 + i * 36;
        stroke(
          p,
          [
            [x, 348],
            [x + 5, 344],
            [x + 18, 348],
          ],
          '#99662d',
          3
        );
      }
      leaves(p, 823, -384, -654, 99, '#486336', '#40233a');
      leaves(p, 824, -268, -355, 148, '#687933', '#49213b');
      p.layer('sea-birds', { rho: 1.05, anim: { pivot: [0, -150], move: [148, -20, 19, 0] } });
      birds(p, -120, -224, 11, 225, 'strait');
      break;
    case 'wei':
      p.layer('veil');
      ornament(p, 0, -110, 155, 16, '#764322');
      for (const k of [-1, 1]) {
        leaves(p, k * 813, -394, -k * 525, 171, '#174d41');
        pendant(p, k * 525, k === 1 ? -186 : -246, '#b63228', true);
      }
      breeze(p, '#f8a696', 0.078);
      break;
    case 'india':
      for (const k of [-1, 1]) {
        ornament(p, k * 237, -154, 68, 12, '#f7b141');
        leaves(p, k * 815, -423, -k * 452, 112, '#345d38', '#dd7321');
      }
      breeze(p, '#f59a28', 0.069);
      break;
    case 'copan':
      for (const k of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          fern(p, k * (636 + 63 * j), 454, 185 + j * 74, -k, j === 1 ? '#1a6652' : '#234733', 'fern' + j + k);
        leaves(p, k * 825, -374, -k * 578, 54, '#154737', '#e45427');
        leaves(p, k * 838, -267, -k * 268, 109, '#26765c');
      }
      breeze(p, '#f8bd65', 0.057);
      break;
    case 'bagdad':
      p.layer('veil');
      ornament(p, 0, -90, 148, 8, '#e99b35');
      for (const k of [-1, 1]) {
        // small halos: a lantern hung before the night window must not gild the far sky
        pendant(p, k * 411, -236, '#b96522', false, 92);
        pendant(p, k * 695, -108, teal, false, 92);
      }
      break;
    case 'pisa':
      pennants(p, -841, -415, 601, [clay, cream, teal]);
      pennants(p, 237, -452, 645, [teal, cream, clay]);
      p.layer('market', { rho: 1.15 });
      flowers(p, { x0: -770, x1: -450, y0: 306, y1: 440 }, 22, [gold, cream, clay], 'meadow');
      pot(p, 729, 470, 0.86, clay);
      break;
  }
}

function volumes(p: Painter, x: number, y: number, count: number) {
  const random = rng('books', x);
  for (let i = 0; i < count; i++) {
    const a = x + random() * 38 - 19;
    const b = y - i * 36;
    const w = 156 + random() * 59;
    const color = [teal, clay, night, '#863149'][i % 4];
    const x0 = a - w / 2;
    const x1 = a + w / 2;

    if (i % 3 === 1) {
      // book lying with its creamy stacked fore-edge facing us, sandwiched between overhanging hard leather boards
      const pageBlock = rect(x0 + 8, b - 29, w - 26, 23);
      p.clip(pageBlock, () => {
        p.fill(pageBlock, cream, { w: 4, p: 1, passes: 1, angle: 2 });
        p.glaze(rect(x0 + 8, b - 29, w - 26, 5), '#6e523a', 0.18);
      });
      for (let j = 0; j < 3; j++) {
        p.pen([[x0 + 11, b - 23 + j * 6], [x1 - 21, b - 23 + j * 6]], {
          ink: '#9c7858',
          w: 1.2,
          p: 0.65,
          dots: false,
        });
      }
      p.outline(pageBlock, { ink, w: 1.6, p: 0.85 });
      // spine curve on right + top and bottom hard cover boards
      const spineCap: Pt[] = [
        [x1 - 18, b - 34],
        [x1, b - 32],
        [x1 + 3, b - 17],
        [x1, b - 2],
        [x1 - 18, b],
      ];
      p.clip(spineCap, () => p.fill(spineCap, color, { w: 4, p: 1, passes: 1 }));
      p.outline(spineCap, { ink, w: 2, p: 0.9 });
      stroke(p, [[x0, b - 32], [x1 - 2, b - 32]], color, 5.5);
      stroke(p, [[x0, b - 2], [x1 - 2, b - 2]], shade(color, -0.15), 5.5);
      p.pen([[x0 - 2, b - 34], [x1, b - 34]], { ink, w: 1.8, p: 0.88, dots: false });
      p.pen([[x0 - 2, b], [x1, b]], { ink, w: 1.8, p: 0.88, dots: false });
    } else {
      // rounded leather book spine facing us, with clipped fill, raised spine ribs, and gold tooling
      const spine: Pt[] = [
        [x0 + 4, b - 34],
        [x1 - 4, b - 34],
        [x1 + 2, b - 25],
        [x1 + 2, b - 9],
        [x1 - 4, b],
        [x0 + 4, b],
        [x0 - 2, b - 9],
        [x0 - 2, b - 25],
      ];
      p.clip(spine, () => {
        p.fill(spine, color, { w: 4.5, angle: 4, p: 1, passes: 1 });
        p.glaze(rect(x0 - 4, b - 11, w + 8, 12), ink, 0.22);
        p.glaze(rect(x0 - 4, b - 34, w + 8, 7), cream, 0.12);
      });
      p.outline(spine, { ink, w: 2.2, p: 0.92 });
      for (const k of [-0.41, -0.36, -0.14, 0.14, 0.36, 0.41]) {
        stroke(p, [[a + k * w, b - 31], [a + k * w, b - 3]], gold, Math.abs(k) > 0.3 ? 3.2 : 2.2);
      }
      const plate = rect(a - 16, b - 24, 32, 14);
      p.clip(plate, () => p.fill(plate, shade(color, -0.25), { w: 3, p: 0.95, passes: 1 }));
      p.outline(plate, { ink: gold, w: 1.4, p: 0.88 });
    }
  }
}

function orrery(p: Painter, x: number, y: number, r: number) {
  enamel(p, ellipse(x, y + r + 25, r * 0.93, 15), ink);
  stroke(
    p,
    [
      [x, y],
      [x, y + r + 22],
    ],
    gold,
    12
  );
  for (let i = 0; i < 4; i++) {
    const ring = ellipse(x, y, r, r * (i ? 0.36 : 1), 42, i * 1.14);
    p.outline(ring, { ink, w: 10, p: 1 });
    p.outline(ring, { ink: gold, w: 5, p: 1 });
  }
  enamel(p, ellipse(x, y, r * 0.25, r * 0.25), teal);
  p.layer('orbit', { rho: 1.12, anim: { pivot: [x, y], spin: 0.38 } });
  enamel(p, ellipse(x + r, y, 13, 13), clay);
  p.dot(x + r - 3, y - 3, 4, cream);
}

function sunlight(p: Painter, x: number, y: number, width: number, slant: number) {
  const random = rng('sunlight', x);
  p.layer('sunlight', { rho: 1.05, exit: [0.12, 0.5], anim: { pivot: [x, y], pulse: [8, 0.3, 0.68] } });
  // broad shafts glazed thinly in a warm pale colour. Wax laid over the room here
  // reads as a chalky white smear on whatever the light crosses (the stroke painter
  // has no additive light), so the shafts stay a tint and the dust carries the sparkle.
  for (let i = 0; i < 6; i++) {
    const a = x + (i / 6 + random() * 0.1) * width;
    const b = a + slant;
    const wTop = 18 + random() * 34;
    p.glaze(
      [
        [a, y],
        [a + wTop, y],
        [b + wTop * 2.2, y + 560],
        [b, y + 560],
      ],
      i % 2 ? cream : '#ffe9b0',
      0.11
    );
  }
  const motes = Array.from({ length: 38 }, () => [random(), random(), random() * 6]);
  p.live('pollen', { rho: 1.09, exit: [0.21, 0.56] }, (lp, t) => {
    for (const [u, v, a] of motes) {
      const h = (v + t * 0.027) % 1;
      lp.dot(x + u * width + h * slant + 10 * Math.sin(a + t), y + h * 560, 2.8 + 1.6 * Math.sin(t + a), cream, 0.8);
    }
  });
}

export function workshop(
  p: Painter,
  era: 'descartes' | 'newton' | 'euler' | 'lovelace' | 'cantor' | 'noether' | 'godel' | 'turing' | 'mandelbrot' | 'hoy'
) {
  p.layer('workshop', { rho: era === 'godel' ? 1 : 1.12 });
  switch (era) {
    case 'descartes':
      volumes(p, -562, 382, 4);
      orrery(p, -573, 121, 89);
      sunlight(p, 235, -46, 305, -360);
      break;
    case 'newton':
      volumes(p, -356, 477, 5);
      enamel(p, ellipse(-361, 241, 53, 56), '#b23e29');
      enamel(p, ellipse(-327, 241, 46, 55), '#c44326');
      stroke(
        p,
        [
          [-353, 214],
          [-345, 182],
          [-359, 164],
        ],
        ink,
        8
      );
      enamel(
        p,
        [
          [-349, 188],
          [-317, 159],
          [-274, 168],
          [-309, 190],
        ],
        teal
      );
      stroke(
        p,
        [
          [-390, 237],
          [-386, 221],
          [-374, 210],
        ],
        cream,
        6
      );
      p.layer('optics', { rho: 1.06, exit: [0.13, 0.32] });
      p.light(-80, -150, 124, gold, 0.53);
      stroke(
        p,
        [
          [-80, -150],
          [198, 170],
        ],
        cream,
        8
      );
      for (let i = 0; i < 7; i++) {
        const tint = ['#db6645', '#ec9030', gold, '#7faa59', '#47a2a3', '#4277ba', '#834e94'][i];
        const end: Pt = [743, -124 + i * 33];
        stroke(p, [[208, 168 + i], end], tint, 13);
        p.glaze([[208, 168 + i], end, [end[0], end[1] + 24]], tint, 0.5);
      }
      break;
    case 'euler':
      leaves(p, -840, -432, 438, 115, '#315c48', '#b34e32');
      leaves(p, 845, -485, -325, 254, '#524932', '#ca5438');
      breeze(p, '#d88836', 0.066);
      break;
    case 'lovelace':
      for (const [x, y, r, speed] of [
        [393, -156, 67, 0.28],
        [463, -71, 43, -0.43],
        [526, -162, 69, 0.27],
      ]) {
        p.layer('wheel' + x, { rho: 1.12, anim: { pivot: [x, y], spin: speed } });
        gear(p, x, y, r, Math.round(r * 0.23), '#ad6529', 0, { spokes: 5 });
        p.outline(ellipse(x, y, r * 0.69, r * 0.69, 40), { ink: gold, w: 4 });
        enamel(p, ellipse(x, y, r * 0.18, r * 0.18), night);
      }
      p.layer('drive', { rho: 1.12 });
      for (const x of [343, 442])
        stroke(
          p,
          [
            [x, -166],
            [x + 30, -302],
          ],
          '#70402a',
          6
        );
      enamel(p, rect(357, -311, 127, 24), ink);
      for (const x of [371, 413, 469]) p.dot(x, -300, 6, gold);
      sunlight(p, -703, -198, 135, 352);
      break;
    case 'cantor': {
      volumes(p, -497, 410, 5);
      enamel(p, rect(-625, 412, 292, 38), '#65382c');
      for (const x of [-587, -375])
        stroke(
          p,
          [
            [x, 447],
            [x + 10, 822],
          ],
          ink,
          21
        );
      enamel(p, rect(-598, -7, 224, 228), '#ecc895');
      for (let i = 0; i < 5; i++) {
        const step = 174 / 3 ** i;
        for (let j = 0; j < 2 ** i; j++) {
          let x = -574;
          for (let k = 0; k < i; k++) if (j & (1 << k)) x += 348 / 3 ** (k + 1);
          stroke(
            p,
            [
              [x, 36 + i * 33],
              [x + step, 36 + i * 33],
            ],
            i % 2 ? clay : night,
            9
          );
        }
      }
      for (const x of [-582, -390]) p.dot(x, 7, 6, ink);
      // no shafts here: the study lays its window light on the floor itself,
      // where it does not smear across the desk in front of it
      break;
    }
    case 'noether': {
      const chalk = '#ffd991';
      for (let i = 0; i < 3; i++) {
        const y = -258 + i * 52;
        stroke(
          p,
          [
            [-386, y],
            [-208, y],
          ],
          chalk,
          2.5
        );
        for (const k of [-1, 1])
          stroke(
            p,
            [
              [-213, y],
              [-225, y + k * 6],
            ],
            chalk,
            3
          );
      }
      p.layer('rotation', { rho: 1, anim: { pivot: [342, -83], spin: 0.34 } });
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6;
        const pts = arc(342, -83, 57, 57, a, a + 0.84, 16);
        stroke(p, pts, chalk, 4);
        p.dot(...pts[0], 5, cream);
        stroke(p, [[342, -83], pts[0]], '#81b9b2', 2.7);
      }
      p.layer('chalk-tray', { rho: 1.14 });
      enamel(p, rect(-472, 98, 108, 25), clay);
      stroke(
        p,
        [
          [-470, 115],
          [-363, 115],
        ],
        ink,
        10
      );
      volumes(p, -471, 414, 3);
      enamel(p, rect(-610, 416, 276, 33), '#794934');
      for (const x of [-589, -367])
        stroke(
          p,
          [
            [x, 450],
            [x, 655],
          ],
          ink,
          17
        );
      break;
    }
    case 'godel': {
      for (const radius of [202, 212, 250])
        p.outline(ellipse(0, 40, radius, radius, 64), { ink: radius === 212 ? gold : teal, w: 5, p: 1 });
      for (let i = 0; i < 48; i++) {
        if (i < 2 || i > 46) continue;
        const a = (i * TAU) / 48,
          x = 230 * Math.cos(a),
          y = 40 + 230 * Math.sin(a);
        enamel(p, ellipse(x, y, 11, 5, 12, a), i % 2 ? teal : gold, 1.2);
      }
      for (let i = 0; i < 5; i++) {
        const x = -476 + i * 39,
          y = 73 + Math.sin(i * 4.3) * 22;
        enamel(p, ellipse(x, y, 15, 23, 18, i), '#60311f');
        stroke(
          p,
          [
            [x - 14 * Math.sin(i), y + 15 * Math.cos(i)],
            [x + 3, y - 2],
            [x + 14 * Math.sin(i), y - 15 * Math.cos(i)],
          ],
          ink,
          3
        );
      }
      sunlight(p, -675, -337, 236, 299);
      break;
    }
    case 'turing': {
      for (const k of [-1, 1]) {
        const x = k * 512;
        stroke(
          p,
          [
            [x, -822],
            [x, -364],
          ],
          ink,
          6
        );
        enamel(
          p,
          [
            [x - 102, -306],
            [x - 45, -374],
            [x + 45, -374],
            [x + 102, -306],
          ],
          '#184d46'
        );
        enamel(p, ellipse(x, -303, 104, 15), gold);
        enamel(p, ellipse(x, -299, 24, 18), cream);
        p.light(x, -291, 156, gold, 0.43);
      }
      p.live('signal', { rho: 1.13 }, (lp, t) => {
        for (let i = 0; i < 18; i++) {
          const x = 244 + i * 26;
          lp.dot(x, 99, 7, night);
          lp.dot(x, 99, 4, (i + Math.floor(t * 3)) % 5 < 2 ? gold : '#77948b');
        }
      });
      break;
    }
    case 'mandelbrot': {
      const branchlet = (a: number, b: number, len: number, angle: number, n: number) => {
        const x = a + Math.sin(angle) * len,
          y = b - Math.cos(angle) * len;
        stroke(
          p,
          [
            [a, b],
            [x, y],
          ],
          n > 2 ? '#59412a' : teal,
          n * 1.65
        );
        if (n > 1) for (const k of [-1, 1]) branchlet(x, y, len * 0.72, angle + k * 0.57, n - 1);
        else p.dot(x, y, 4, '#6e932e');
      };
      branchlet(-680, 155, 113, 0, 7);
      pot(p, -686, 315, 0.85, clay);
      leaves(p, 831, -410, -275, 125, '#29613e');
      break;
    }
    case 'hoy': {
      for (const k of [-1, 1]) {
        const wire: Pt[] = Array.from({ length: 25 }, (_, i) => [k * (213 + i * 26), -436 + Math.sin(i * 0.112) * 146]);
        fairyLights(p, wire, [cream, gold, '#ed9343']);
        for (let i = 1; i < 24; i += 2) {
          const [x, y] = wire[i];
          stroke(
            p,
            [
              [x, y],
              [x, y + 18],
            ],
            night,
            5
          );
          enamel(p, ellipse(x, y + 28, 10, 14, 14), i % 3 ? gold : cream, 2);
          p.dot(x - 2, y + 26, 5, cream);
        }
        leaves(p, k * 838, 512, -k * 252, -175, '#174f49');
      }
      const constellation: Pt[] = [
        [-544, -188],
        [-466, -126],
        [-402, -208],
        [-325, -127],
        [-271, -176],
      ];
      p.layer('constellation', { rho: 1.04, anim: { pivot: [-395, -182], pulse: [5, 0.2, 0.5] } });
      stroke(p, constellation, '#cfaf73', 2);
      for (const [x, y] of constellation) {
        stroke(
          p,
          [
            [x - 10, y],
            [x + 10, y],
          ],
          cream,
          4
        );
        stroke(
          p,
          [
            [x, y - 14],
            [x, y + 14],
          ],
          cream,
          4
        );
      }
      break;
    }
  }
}
