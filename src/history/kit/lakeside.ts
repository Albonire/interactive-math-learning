import { ellipse, smooth, spline, thicken, type Pt } from '../engine/geom';
import { C, shade } from '../engine/palette';
import type { Painter } from '../engine/painter';
import { rng } from '../engine/rng';

export function lakeside_figure(
  p: Painter,
  role: 'carver' | 'child' | 'fisher',
  x: number,
  y: number,
  scale: number
) {
  const child = role === 'child';
  const standing = role === 'fisher';
  const side = role === 'carver' ? 1 : -1;
  const random = rng(role);
  const skin = child ? '#ab5734' : standing ? '#733925' : '#90462d';
  const cloth = child ? '#28898b' : standing ? '#b94628' : '#e8962f';
  const ink = '#291d30';
  const sun = '#ffbf62';
  const drop = standing ? 120 : 0;
  const at = (a: number, b: number): Pt => [x + side * a * scale, y + (b - drop) * scale];
  const map = (points: Pt[]) => points.map(([a, b]) => at(a, b));
  const stroke = (points: Pt[], color: string, w: number) =>
    p.wax(spline(map(points), 3), color, { w: w * scale, p: 1.08, hand: 0.24 });
  const paint = (shape: Pt[], color: string, border = true) => {
    p.fill(shape, color, { w: 5 * scale, angle: 116, p: 1.1, gap: 0.48, vary: 0.045, passes: 2 });
    if (border) p.outline(shape, { ink, w: 3.3 * scale, p: 1, wobble: 0.15 });
  };
  const patch = (points: Pt[], color: string) => paint(smooth(map(points), true, 2), color);
  const oval = (a: number, b: number, rx: number, ry: number, color: string, edge = true) =>
    paint(ellipse(...at(a, b), rx * scale, ry * scale, 20), color, edge);
  const limb = (path: Pt[], widths: number[], color = skin) => {
    paint(
      smooth(
        thicken(
          map(path),
          widths.map((w) => w * scale)
        ),
        true,
        1
      ),
      color
    );
  };
  const { rig } = p.puppet(role, { rho: 1.17, anim: { pivot: [x, y], group: role } });
  const torso = rig.bone('torso', { at: at(-18, -64) });
  const head = rig.bone('head', { parent: torso, at: at(0, -177) });
  const eyes = rig.bone('eyes', { parent: head, at: at(0, -222) });
  const arm = rig.bone('arm', { parent: torso, at: at(-25, -88) });
  const wind = rig.bone('catch', { parent: torso, at: at(-101, -184) });
  p.hot(role, ellipse(x, y - (standing ? 216 : 146) * scale, 112 * scale, (standing ? 225 : 150) * scale));
  p.glaze(ellipse(x, y, 146 * scale, 21 * scale), ink, 0.6);
  if (standing) {
    for (const k of [-1, 1]) {
      limb(
        [
          [k * 26, -47],
          [k * 33, 27],
          [k * 38, 112],
        ],
        [40, 31, 19]
      );
      patch(
        [
          [k * 38 - 10, 94],
          [k * 38 + 11, 100],
          [k * 38 + 36, 117],
          [k * 38 - 12, 118],
        ],
        skin
      );
    }
  } else {
    oval(4, -36, 103, 32, shade(cloth, -0.47));
    limb(
      [
        [-26, -43],
        [76, -68],
        [117, -76],
        [87, -45],
        [-45, -12],
      ],
      [66, 56, 40, 36, 21],
      shade(skin, -0.24)
    );
    limb(
      [
        [22, -49],
        [-74, -59],
        [-106, -73],
        [-86, -38],
        [55, -6],
      ],
      [57, 54, 46, 44, 19]
    );
    stroke(
      [
        [-89, -59],
        [-66, -43],
        [23, -17],
      ],
      '#cf7140',
      7
    );
    oval(61, -13, 25, 12, skin);
    for (let i = 0; i < 4; i++)
      stroke(
        [
          [61 + i * 6, -13],
          [63 + i * 6, -8],
        ],
        ink,
        2
      );
  }
  p.bind(rig.rigid(torso), () => {
    if (standing) {
      stroke(
        [
          [-152, -191],
          [-48, -181],
          [146, -166],
        ],
        ink,
        13
      );
      stroke(
        [
          [-152, -194],
          [-48, -184],
          [146, -169],
        ],
        C.ochre,
        5
      );
      limb(
        [
          [29, -150],
          [59, -78],
          [87, -110],
          [102, -162],
        ],
        [38, 28, 24, 19]
      );
      oval(101, -166, 13, 16, skin);
    } else {
      limb(
        [
          [16, -158],
          [34, -106],
          [58, -81],
          [85, -92],
        ],
        [39, 34, 26, 22],
        shade(skin, -0.23)
      );
    }
    patch(
      [
        [-90, -40],
        [-70, -151],
        [-34, -172],
        [-26, -208],
        [11, -206],
        [14, -173],
        [50, -160],
        [33, -112],
        [48, -43],
      ],
      skin
    );
    patch(
      [
        [-87, -46],
        [-62, -158],
        [-37, -173],
        [3, -140],
        [43, -111],
        [54, -47],
        [-22, -32],
      ],
      cloth
    );
    if (standing)
      patch(
        [
          [-66, -86],
          [36, -91],
          [75, 4],
          [8, -4],
          [-83, 7],
        ],
        cloth
      );
    stroke(
      [
        [-55, -157],
        [-26, -128],
        [39, -91],
      ],
      shade(cloth, -0.55),
      10
    );
    stroke(
      [
        [-48, -164],
        [-19, -132],
        [40, -100],
      ],
      C.butter,
      5
    );
    for (let i = 0; i < 8; i++)
      stroke(
        [
          [-64 + i * 12, -63],
          [-61 + i * 12, -55],
        ],
        C.cream,
        4
      );
    stroke(
      [
        [-63, -46],
        [-25, -43],
        [29, -47],
      ],
      shade(cloth, -0.45),
      8
    );
    for (let i = 0; i < 9; i++)
      p.dot(...at(-29 + i * 5, -164 + Math.sin(i * 0.4) * 21), 3.2 * scale, i % 3 === 0 ? C.cream : C.tangerine);
    if (role === 'carver') {
      patch(
        [
          [-15, -67],
          [-17, -82],
          [2, -80],
          [95, -108],
          [109, -120],
          [122, -109],
          [115, -95],
          [93, -94],
          [1, -63],
          [-8, -55],
        ],
        C.cream
      );
      for (let i = 0; i < 12; i++) {
        const a = 26 + i * 5;
        stroke(
          [
            [a, -85 - (a - 26) * 0.29],
            [a + 3, -77 - (a - 26) * 0.29],
          ],
          C.bark,
          2.6
        );
      }
      oval(91, -88, 11, 13, skin);
      for (let i = 0; i < 3; i++)
        stroke(
          [
            [83 + i * 6, -95],
            [85 + i * 6, -85],
          ],
          ink,
          2
        );
    }
    if (child) oval(83, -92, 13, 12, skin);
  });
  p.bind(rig.rigid(head), () => {
    patch(
      [
        [-57, -245],
        [-38, -273],
        [19, -278],
        [50, -249],
        [52, -218],
        [62, -208],
        [53, -201],
        [46, -181],
        [27, -171],
        [-13, -179],
        [-50, -203],
      ],
      skin
    );
    stroke(
      [
        [43, -248],
        [49, -225],
        [55, -211],
      ],
      sun,
      5
    );
    stroke(
      [
        [42, -198],
        [32, -185],
        [11, -186],
      ],
      '#c36238',
      7
    );
    stroke(
      [
        [24, -213],
        [23, -205],
        [32, -204],
      ],
      ink,
      2.8
    );
    stroke(
      [
        [19, -194],
        [28, -191],
        [39, -194],
      ],
      ink,
      3.4
    );
    stroke(
      [
        [1, -206],
        [9, -205],
      ],
      C.coral,
      5
    );
    oval(-9, -262, 62, 35, ink, false);
    oval(-43, -239, 28, 37, ink, false);
    for (let i = 0; i < 24; i++) {
      const angle = i * 0.19 - 0.32;
      const cx = -10 + 57 * Math.cos(angle);
      const cy = -255 - 36 * Math.sin(angle);
      const r = 9 + random() * 7;
      oval(cx, cy, r, r, ink, false);
      stroke(
        [
          [cx - r * 0.7, cy],
          [cx, cy - r * 0.7],
          [cx + r * 0.5, cy - r * 0.5],
        ],
        i < 6 ? C.ochre : '#60404a',
        3
      );
    }
    if (child) {
      oval(-58, -287, 31, 29, ink, false);
      stroke(
        [
          [-67, -246],
          [-42, -261],
          [8, -271],
          [49, -260],
        ],
        C.marigold,
        11
      );
      stroke(
        [
          [-66, -246],
          [-42, -261],
          [8, -271],
          [49, -260],
        ],
        C.vermilion,
        4
      );
    }
    oval(-38, -213, 12, 14, skin);
    stroke(
      [
        [-44, -214],
        [-38, -219],
        [-34, -210],
      ],
      ink,
      3
    );
    p.dot(...at(-39, -199), 4 * scale, C.butter);
  });
  p.bind(rig.rigid(eyes), () => {
    for (const a of [10, 41]) {
      stroke(
        [
          [a - 9, -231],
          [a, -234],
          [a + 6, -232],
        ],
        ink,
        4
      );
      oval(a, -221, 4.6, 7.2, ink, false);
      p.dot(...at(a + 1, -224), 1.7 * scale, C.ivory);
    }
  });
  p.bind(rig.rigid(arm), () => {
    const wrist: Pt = standing ? [-76, -180] : child ? [47, -127] : [16, -112];
    if (standing) {
      limb([[-51, -146], [-60, -111], [-99, -80], [-94, -128], wrist], [34, 31, 27, 24, 19]);
      stroke(
        [
          [-99, -91],
          [-99, -124],
          [-85, -155],
        ],
        '#bb6138',
        5
      );
    } else {
      limb([[-55, -141], [-59, -100], [-52, -79], [-31, -77], wrist], [36, 35, 33, 30, 20]);
      stroke(
        [
          [-69, -140],
          [-71, -109],
          [-66, -85],
        ],
        '#bb6138',
        7
      );
    }
    const [a, b] = wrist;
    if (role === 'carver')
      patch(
        [
          [1, -132],
          [23, -127],
          [39, -84],
          [17, -94],
        ],
        C.slate
      );
    oval(a, b, 15, 15, skin);
    if (child) {
      for (let i = 0; i < 4; i++) {
        const finger: Pt[] = [
          [a - 8 + i * 6, b - 6],
          [a - 16 + i * 10, b - 24 - Math.sin(i) * 8],
        ];
        stroke(finger, ink, 9);
        stroke(finger, skin, 5);
      }
      stroke(
        [
          [a + 7, b],
          [a + 23, b - 10],
        ],
        skin,
        7
      );
    } else {
      for (let i = 0; i < 3; i++)
        stroke(
          [
            [a - 4 + i * 6, b - 6],
            [a - 2 + i * 6, b + 5],
          ],
          ink,
          2
        );
    }
  });
  if (standing)
    p.bind(rig.rigid(wind), () => {
      for (let i = 0; i < 3; i++) {
        const a = -102 - i * 23,
          b = -118 + 12 * Math.sin(i * 2);
        stroke(
          [
            [a, -184 - i * 2],
            [a, b],
          ],
          ink,
          2.3
        );
        patch(
          [
            [a, b - 24],
            [a + 14, b],
            [a, b + 28],
            [a + 9, b + 40],
            [a - 11, b + 39],
            [a, b + 25],
            [a - 14, b],
          ],
          i === 1 ? C.teal : C.cerulean
        );
        p.dot(...at(a, b - 11), 3 * scale, ink);
      }
    });
  p.tick((t, env) => {
    const pulse = env.poked(role);
    const phase = t * 1.7 + x;
    const carve = Math.sin(phase * 2.2);
    rig.set(torso, { rot: 0.021 * Math.sin(phase), sy: 1 + 0.012 * Math.cos(phase) });
    rig.set(head, {
      rot: side * (0.046 * Math.sin(phase - 0.5) + (child ? -0.08 : standing ? 0 : 0.33) - pulse * 0.38),
    });
    rig.set(eyes, { sy: 1 - 0.93 * Math.pow(Math.max(0, Math.sin(phase * 0.94)), 170) });
    rig.set(arm, { rot: standing ? 0 : (child ? -0.14 : 0.09) * carve - pulse * 0.38 });
    rig.set(wind, { rot: 0.14 * Math.sin(phase * 1.6) });
  });
}
