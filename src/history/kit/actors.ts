import { ellipse, smooth, spline, thicken, type Pt } from '../engine/geom';
import { shade, mix } from '../engine/palette';
import type { Painter } from '../engine/painter';

const ink = '#291d30',
  linen = '#fff0cc',
  brass = '#efad42',
  silver = '#d6c8b8',
  dark = '#352236',
  chestnut = '#683829';
const honey = '#cb7345',
  umber = '#945139',
  peach = '#eea678',
  rose = '#f4bd97';
const navy = '#263650',
  wine = '#a3323b',
  jade = '#167776',
  azure = '#326298';

type Portrait = {
  skin: string;
  hair: string;
  coat: string;
  trim: string;
  style: 'curls' | 'bob' | 'braid' | 'bun' | 'knot' | 'waves' | 'bald' | 'wig' | 'rolls' | 'crop' | 'afro' | 'part';
  outfit: 'wrap' | 'robe' | 'coat' | 'suit' | 'frock' | 'jumper' | 'hoodie';
  action:
    | 'reed'
    | 'read'
    | 'listen'
    | 'compass'
    | 'cane'
    | 'crank'
    | 'quill'
    | 'point'
    | 'chalk'
    | 'lens'
    | 'scope'
    | 'type'
    | 'mug'
    | 'prism'
    | 'card'
    | 'brush'
    | 'hold'
    | 'write'
    | 'watch';
  seat?: 'mat' | 'chair';
  hat?: 'feathers' | 'turban' | 'cap' | 'hood' | 'tricorn' | 'naval' | 'scarf' | 'band';
  beard?: 'full' | 'short' | 'goatee' | 'whiskers' | 'curled';
  glasses?: boolean;
  child?: boolean;
};

const portraits = {
  teacher: {
    skin: honey,
    hair: dark,
    coat: '#ae4827',
    trim: '#205789',
    style: 'curls',
    outfit: 'wrap',
    hat: 'band',
    beard: 'curled',
    action: 'reed',
  },
  girl: {
    skin: honey,
    hair: dark,
    coat: '#cd5252',
    trim: brass,
    style: 'braid',
    outfit: 'robe',
    seat: 'chair',
    action: 'hold',
  },
  boy: {
    skin: umber,
    hair: chestnut,
    coat: '#72843f',
    trim: linen,
    style: 'crop',
    outfit: 'wrap',
    seat: 'mat',
    child: true,
    action: 'reed',
  },
  ahmes: {
    skin: '#a95130',
    hair: dark,
    coat: linen,
    trim: jade,
    style: 'bob',
    outfit: 'robe',
    seat: 'chair',
    action: 'reed',
  },
  st1: { skin: honey, hair: chestnut, coat: linen, trim: azure, style: 'curls', outfit: 'wrap', action: 'read' },
  st2: {
    skin: peach,
    hair: dark,
    coat: '#ce5940',
    trim: linen,
    style: 'bun',
    outfit: 'wrap',
    child: true,
    action: 'listen',
  },
  euclid: {
    skin: honey,
    hair: silver,
    coat: linen,
    trim: jade,
    style: 'bald',
    outfit: 'wrap',
    beard: 'curled',
    action: 'compass',
  },
  'sira-boy': {
    skin: umber,
    hair: dark,
    coat: '#bc5338',
    trim: brass,
    style: 'curls',
    outfit: 'wrap',
    child: true,
    action: 'crank',
  },
  archimedes: {
    skin: peach,
    hair: '#efe3c9',
    coat: linen,
    trim: azure,
    style: 'bald',
    outfit: 'wrap',
    beard: 'full',
    action: 'cane',
  },
  liuhui: {
    skin: peach,
    hair: dark,
    coat: '#384867',
    trim: linen,
    style: 'knot',
    outfit: 'robe',
    seat: 'mat',
    beard: 'goatee',
    action: 'brush',
  },
  pupil: {
    skin: peach,
    hair: dark,
    coat: jade,
    trim: linen,
    style: 'knot',
    outfit: 'robe',
    seat: 'mat',
    child: true,
    action: 'hold',
  },
  brahmagupta: {
    skin: umber,
    hair: '#432c36',
    coat: '#ec8426',
    trim: wine,
    style: 'knot',
    beard: 'full',
    outfit: 'wrap',
    seat: 'mat',
    action: 'write',
  },
  student: { skin: umber, hair: dark, coat: jade, trim: brass, style: 'braid', outfit: 'wrap', action: 'hold' },
  learner: {
    skin: '#783e2c',
    hair: dark,
    coat: '#88a944',
    trim: linen,
    style: 'waves',
    outfit: 'robe',
    action: 'listen',
    child: true,
  },
  scribe: {
    skin: '#ae5b34',
    hair: dark,
    coat: linen,
    trim: jade,
    style: 'bob',
    outfit: 'wrap',
    seat: 'mat',
    hat: 'feathers',
    action: 'brush',
  },
  apprentice: {
    skin: honey,
    hair: dark,
    coat: '#ce603a',
    trim: jade,
    style: 'bob',
    outfit: 'wrap',
    seat: 'mat',
    hat: 'band',
    child: true,
    action: 'listen',
  },
  khwarizmi: {
    skin: honey,
    hair: chestnut,
    coat: jade,
    trim: linen,
    style: 'crop',
    outfit: 'robe',
    seat: 'chair',
    hat: 'turban',
    beard: 'full',
    action: 'write',
  },
  astronomer: {
    skin: umber,
    hair: dark,
    coat: '#723969',
    trim: brass,
    style: 'crop',
    outfit: 'robe',
    hat: 'turban',
    beard: 'short',
    action: 'hold',
  },
  scholar: {
    skin: honey,
    hair: dark,
    coat: azure,
    trim: linen,
    style: 'crop',
    outfit: 'robe',
    seat: 'mat',
    hat: 'band',
    child: true,
    action: 'write',
  },
  fibonacci: {
    skin: peach,
    hair: chestnut,
    coat: '#29568a',
    trim: wine,
    style: 'waves',
    hat: 'cap',
    outfit: 'robe',
    action: 'point',
  },
  merchant: {
    skin: honey,
    hair: chestnut,
    coat: '#70743d',
    trim: brass,
    style: 'crop',
    hat: 'hood',
    beard: 'short',
    outfit: 'robe',
    action: 'hold',
  },
  listener: {
    skin: rose,
    hair: '#bd752f',
    coat: '#df8527',
    trim: linen,
    style: 'curls',
    outfit: 'frock',
    child: true,
    action: 'listen',
  },
  descartes: {
    skin: rose,
    hair: dark,
    coat: '#303043',
    trim: linen,
    style: 'waves',
    beard: 'goatee',
    outfit: 'coat',
    seat: 'chair',
    action: 'quill',
  },
  newton: {
    skin: rose,
    hair: '#9c6549',
    coat: navy,
    trim: linen,
    style: 'wig',
    outfit: 'coat',
    seat: 'chair',
    action: 'prism',
  },
  citizen1: {
    skin: rose,
    hair: silver,
    coat: wine,
    trim: '#d89248',
    style: 'wig',
    hat: 'tricorn',
    outfit: 'coat',
    action: 'read',
  },
  citizen2: { skin: peach, hair: chestnut, coat: jade, trim: linen, style: 'bun', outfit: 'frock', action: 'listen' },
  citizen3: {
    skin: rose,
    hair: '#bf7736',
    coat: '#db8b31',
    trim: linen,
    style: 'part',
    outfit: 'coat',
    child: true,
    action: 'point',
  },
  ada: {
    skin: rose,
    hair: dark,
    coat: '#29427d',
    trim: '#65b7b6',
    style: 'rolls',
    outfit: 'frock',
    seat: 'chair',
    action: 'card',
  },
  babbage: {
    skin: rose,
    hair: silver,
    coat: '#443843',
    trim: wine,
    style: 'part',
    beard: 'whiskers',
    outfit: 'coat',
    action: 'crank',
  },
  cantor: {
    skin: peach,
    hair: '#593931',
    coat: '#3d4952',
    trim: '#833743',
    style: 'bald',
    beard: 'full',
    outfit: 'suit',
    seat: 'chair',
    action: 'write',
    glasses: true,
  },
  noether: {
    skin: rose,
    hair: '#563532',
    coat: '#523864',
    trim: '#e3c3a1',
    style: 'bun',
    outfit: 'frock',
    action: 'chalk',
    glasses: true,
  },
  wren: {
    skin: peach,
    hair: chestnut,
    coat: navy,
    trim: brass,
    style: 'bob',
    hat: 'naval',
    outfit: 'suit',
    action: 'watch',
  },
  turing: { skin: rose, hair: '#603827', coat: '#756041', trim: '#804935', style: 'part', outfit: 'suit', action: 'write' },
  mandelbrot: {
    skin: peach,
    hair: silver,
    coat: '#415f73',
    trim: '#2b79a4',
    style: 'bald',
    outfit: 'suit',
    action: 'point',
    glasses: true,
  },
  kid: {
    skin: honey,
    hair: chestnut,
    coat: '#d15942',
    trim: brass,
    style: 'curls',
    outfit: 'jumper',
    action: 'lens',
    child: true,
  },
  astro: {
    skin: honey,
    hair: dark,
    coat: '#dc852b',
    trim: jade,
    style: 'crop',
    hat: 'scarf',
    outfit: 'jumper',
    action: 'scope',
    child: true,
  },
  coder: {
    skin: peach,
    hair: chestnut,
    coat: '#497ba9',
    trim: linen,
    style: 'bun',
    outfit: 'jumper',
    seat: 'chair',
    action: 'type',
    glasses: true,
  },
  friend: { skin: '#84452f', hair: dark, coat: '#20816d', trim: '#edd594', style: 'afro', outfit: 'hoodie', action: 'mug' },
} satisfies Record<string, Portrait>;

export function draw_actor(
  p: Painter, name: keyof typeof portraits, x: number, y: number, height: number, rho = 1.2,
  crank?: { pivot: Pt; spin: number; grip: Pt }
) {
  const model: Portrait = portraits[name];
  const { skin, hair, coat, trim, seat, style, hat, beard, outfit, action, child } = model;
  const side = x < 0 || name === 'boy' ? 1 : -1;
  const feet = (seat === 'mat' ? 221 : seat ? 275 : 335) - (child ? 33 : 0);
  const s = height / (feet + (style === 'knot' ? 92 : hat === 'feathers' ? 114 : style === 'afro' ? 86 : 68));
  const at = (a: number, b: number): Pt => [x + side * a * s, y + (b - feet) * s];
  const map = (points: Pt[]) => points.map(([a, b]) => at(a, b));
  const line = (points: Pt[], color: string, w: number) =>
    p.wax(spline(map(points), 3), color, { w: w * s, p: 1.1, hand: 0.17 });
  const paint = (shape: Pt[], color: string, edge = 3.3) => {
    p.fill(shape, color, { w: 5 * s, p: 1.1, angle: side * 112, gap: 0.47, vary: 0.06, passes: 2, under: 0.96 });
    if (edge) p.outline(shape, { ink, w: edge * s, p: 1, wobble: 0.14 });
  };
  const patch = (points: Pt[], color: string, edge = 3.3) => paint(smooth(map(points), true, 1), color, edge);
  const oval = (a: number, b: number, w: number, h: number, color: string, edge = 3.3) =>
    paint(ellipse(...at(a, b), w * s, h * s, 20), color, edge);
  const dab = (a: number, b: number, r: number, color: string) => p.dot(...at(a, b), r * s, color, 1);
  const limb = (points: Pt[], widths: number[], color: string) =>
    paint(
      smooth(
        thicken(
          map(points),
          widths.map((w) => w * s)
        ),
        true,
        1
      ),
      color
    );
  const shadow = shade(coat, -0.33),
    highlight = mix(coat, linen, 0.38);
  const formal = outfit === 'coat' || outfit === 'suit';
  const skirt = outfit === 'frock' || outfit === 'robe' || outfit === 'wrap' || name === 'wren';
  const { rig } = p.puppet(name, { rho, anim: { pivot: [x, y], group: name } });
  const torso = rig.bone('torso', { at: at(0, 162) });
  const head = rig.bone('head', { at: at(0, 51), parent: torso });
  const eyes = rig.bone('eyes', { at: at(21, 1), parent: head });
  const arm = rig.bone('arm', { at: at(39, 82), parent: torso });
  const elbow = rig.bone('elbow', { at: at(67, 141), parent: arm });
  const writing = ['write', 'brush', 'quill', 'reed', 'card'].includes(action);
  const reaching = ['chalk', 'point', 'scope', 'watch'].includes(action);
  const targets: Partial<Record<Portrait['action'], Pt>> = {
    scope: [70, 20],
    chalk: [122, -17],
    crank: [177, 99],
    listen: [38, 59],
    lens: [111, 66],
    type: [144, 121],
    hold: [95, 117],
    cane: [110, 57],
    compass: [122, 72],
    read: [84, 113],
    mug: [113, 109],
  };
  const [hx, hy]: Pt = targets[action] ?? (reaching ? [125, 39] : writing ? [94, 126] : [116, 94]);
  const wrist = rig.bone('hand', { at: at(hx, hy), parent: elbow });
  p.hot(name, ellipse(...at(15, (feet - 62) / 2), 92 * s, ((feet + 72) * s) / 2));
  p.glaze(ellipse(x, y, seat ? 120 * s : 94 * s, 16 * s), ink, 0.32);
  const pants = skirt ? shadow : formal ? shade(coat, -0.21) : navy;
  if (seat === 'mat') {
    for (const k of [-1, 1]) {
      limb(
        [
          [k * 27, 159],
          [k * 105, 170],
          [k * 77, 194],
          [-k * 48, feet - 10],
        ],
        [65, 59, 39, 23],
        k === 1 ? coat : shadow
      );
      line(
        [
          [k * 85, 165],
          [k * 73, 186],
          [-k * 21, feet - 14],
        ],
        highlight,
        5
      );
      oval(-k * 52, feet - 11, 21, 10, skin);
    }
  } else {
    for (const k of [1, -1]) {
      const foot = seat ? (k === 1 ? 99 : 61) : k * 36;
      limb(
        [
          [k * 25, 155],
          [seat ? foot + 15 : k * 35, seat ? 177 : feet - 87],
          [foot, feet - 14],
        ],
        [58, 44, 27],
        skirt ? skin : pants
      );
      patch(
        [
          [foot - 15, feet - 26],
          [foot + 12, feet - 24],
          [foot + 42, feet - 9],
          [foot + 36, feet],
          [foot - 19, feet],
        ],
        ink
      );
      line(
        [
          [foot - 12, feet - 18],
          [foot + 9, feet - 19],
          [foot + 20, feet - 13],
        ],
        skirt ? trim : highlight,
        4
      );
    }
    if (skirt) {
      const hem = feet - (child || name === 'wren' ? 62 : 27);
      const span = outfit === 'frock' ? 100 : 76;
      patch(
        [
          [-48, 134],
          [52, 140],
          [seat ? 141 : span, hem],
          [11, hem + 9],
          [-span, hem],
        ],
        coat
      );
      for (let i = -2; i < 3; i++)
        line(
          [
            [i * 16, 161],
            [i * 27 + (seat ? 32 : 0), hem - 16],
          ],
          i % 2 ? shadow : highlight,
          6
        );
      line(
        [
          [-span + 17, hem - 11],
          [9, hem - 4],
          [seat ? 124 : span - 10, hem - 12],
        ],
        trim,
        8
      );
    }
  }
  const sleeve = outfit === 'wrap' ? skin : coat;
  p.bind(rig.rigid(arm), () =>
    limb(
      [
        [28, 78],
        [50, 89],
        [67, 141],
      ],
      [50, 48, 31],
      sleeve
    )
  );
  p.bind(rig.rigid(torso), () => {
    patch(
      [
        [-43, 60],
        [0, 48],
        [46, 59],
        [58, 94],
        [49, 146],
        [64, 176],
        [-61, 183],
        [-47, 134],
        [-64, 95],
      ],
      coat
    );
    line(
      [
        [-46, 75],
        [-48, 115],
        [-32, 169],
      ],
      shadow,
      12
    );
    line(
      [
        [39, 77],
        [49, 101],
        [43, 151],
      ],
      highlight,
      7
    );
    oval(2, 53, 21, 26, skin);
    if (formal) {
      patch(
        [
          [-24, 53],
          [15, 69],
          [39, 50],
          [23, 141],
        ],
        linen,
        2
      );
      for (const k of [-1, 1])
        line(
          [
            [k * 37, 62],
            [k * 46, 81],
            [k * 29, 86],
            [k * 40, 95],
            [20, 145],
          ],
          highlight,
          6
        );
      if (outfit === 'suit')
        patch(
          [
            [4, 72],
            [26, 72],
            [20, 83],
            [27, 114],
            [22, 133],
            [11, 98],
            [14, 83],
          ],
          trim,
          2
        );
      else
        for (const k of [-1, 1])
          patch(
            [
              [13, 66],
              [k * 28 + 9, 53],
              [k * 31 + 8, 96],
              [14, 84],
            ],
            trim,
            2
          );
      for (let i = 0; i < 3; i++) dab(17, 141 + i * 14, 3, brass);
      if (name === 'babbage')
        line(
          [
            [12, 143],
            [-8, 156],
            [-33, 130],
          ],
          brass,
          3
        );
      if (name === 'wren')
        for (let i = 0; i < 3; i++)
          line(
            [
              [-41, 76 + i * 9],
              [-16, 76 + i * 9],
            ],
            brass,
            4
          );
    } else if (outfit === 'jumper' || outfit === 'hoodie') {
      line(
        [
          [-29, 61],
          [6, 83],
          [37, 60],
        ],
        shadow,
        21
      );
      for (const k of [-1, 1])
        line(
          [
            [k * 12 + 6, 79],
            [k * 16 + 6, 116],
          ],
          trim,
          3
        );
      line(
        [
          [-46, 160],
          [-22, 135],
          [29, 135],
          [48, 160],
        ],
        highlight,
        4
      );
      if (name === 'kid')
        for (let i = 0; i < 3; i++)
          line(
            [
              [-45, 94 + i * 14],
              [47, 97 + i * 14],
            ],
            trim,
            5
          );
    } else {
      if (outfit === 'wrap') {
        line(
          [
            [-43, 62],
            [-11, 104],
            [48, 133],
          ],
          trim,
          30
        );
        line(
          [
            [-37, 61],
            [-6, 98],
            [47, 122],
          ],
          brass,
          4
        );
      } else {
        // a wrap collar: the under panel tucks in at the chest, the outer one
        // crosses over it to the hip, edged with a fine line of the lining
        line(
          [
            [28, 54],
            [19, 78],
            [4, 98],
          ],
          shade(trim, -0.18),
          10
        );
        line(
          [
            [-28, 54],
            [-17, 86],
            [12, 116],
            [35, 135],
          ],
          trim,
          12
        );
        line(
          [
            [-22, 56],
            [-11, 86],
            [16, 114],
            [38, 131],
          ],
          highlight,
          2.4
        );
      }
      line(
        [
          [-50, 142],
          [6, 149],
          [53, 139],
        ],
        shadow,
        18
      );
      line(
        [
          [-49, 141],
          [3, 146],
          [53, 138],
        ],
        trim,
        7
      );
      oval(21, 144, 9, 8, brass, 2);
      if (['ahmes', 'scribe', 'apprentice', 'ada', 'student', 'brahmagupta'].includes(name)) {
        for (let i = 0; i < 13; i++) dab(-33 + i * 6, 68 + 25 * Math.sin((i * Math.PI) / 12), 5, i % 2 ? brass : trim);
        oval(3, 99, 6, 9, jade, 2);
      }
    }
  });
  p.bind(rig.rigid(head), () => {
    const curl = (a: number, b: number, r: number) => {
      oval(a, b, r, r, hair, 2);
      line(
        [
          [a - r * 0.6, b + 2],
          [a - 2, b - r * 0.48],
          [a + r * 0.54, b],
        ],
        mix(hair, linen, 0.26),
        2.7
      );
    };
    if (style === 'braid') for (let i = 0; i < 9; i++) curl(-53 - i * 1.3, -3 + i * 17, 16 - i * 0.65);
    if (style === 'bun' || style === 'rolls') oval(-42, -45, 31, 29, hair);
    if (style === 'afro' || style === 'wig' || style === 'waves' || style === 'rolls' || hat === 'scarf') {
      oval(-7, -8, style === 'afro' ? 80 : 64, 74, hat === 'scarf' ? trim : hair);
      if (hat !== 'scarf')
        for (let i = 0; i < 14; i++) {
          const a = 1.2 + i * 0.345;
          curl(-10 + Math.cos(a) * (style === 'afro' ? 76 : 59), -8 + Math.sin(a) * 66, style === 'afro' ? 21 : 15);
        }
    }
    if (style === 'bob')
      patch(
        [
          [-69, 57],
          [-58, -60],
          [49, -62],
          [61, 52],
          // tucked up behind the chin, so a bob never reads as a beard
          [38, 40],
          [3, 24],
          [-40, 42],
        ],
        hair
      );
    const jaw = child ? 47 : beard ? 60 : 52;
    patch(
      [
        [-54, -39],
        [-19, -64],
        [29, -56],
        [51, -33],
        [54, -1],
        [62, 9],
        [54, 15],
        [52, 34],
        [29, jaw],
        [3, jaw + 1],
        [-36, 37],
        [-54, 7],
      ],
      skin
    );
    line(
      [
        [-31, -28],
        [-36, 0],
        [-25, 27],
        [-6, 38],
      ],
      shade(skin, -0.14),
      12
    );
    line(
      [
        [29, -40],
        [44, -28],
        [47, -15],
      ],
      mix(skin, linen, 0.42),
      6
    );
    oval(-43, 9, 14, 16, skin, 2.7);
    line(
      [
        [-49, 9],
        [-44, 3],
        [-39, 11],
      ],
      shade(skin, -0.37),
      3
    );
    if (['ahmes', 'ada', 'student', 'scribe', 'apprentice', 'girl', 'astro'].includes(name)) oval(-45, 25, 6, 8, brass, 2);
    if (style === 'bald') {
      for (let i = 0; i < 4; i++) curl(-43 - i * 2, -36 + i * 10, 12);
      line(
        [
          [-28, -44],
          [-9, -52],
          [11, -51],
        ],
        mix(skin, linen, 0.55),
        4
      );
      line(
        [
          [10, -30],
          [33, -27],
        ],
        shade(skin, -0.22),
        2
      );
    } else {
      patch(
        [
          [-53, 4],
          [-66, -40],
          [-34, -68],
          [16, -69],
          [49, -51],
          [57, -22],
          [29, -29],
          [18, -37],
          [-10, -20],
          [-30, -18],
          [-31, 6],
        ],
        hair
      );
      if (style === 'curls' || style === 'afro' || style === 'wig')
        for (let i = 0; i < 7; i++) curl(-44 + 15 * i, -27 - 14 * Math.sin(i * 0.45), 14);
      else
        for (let i = 0; i < 3; i++)
          line(
            [
              [-46, -15 - i * 8],
              [-12, -34 - i * 9],
              [14, -51 - i * 4],
            ],
            mix(hair, linen, 0.21),
            3
          );
      if (style === 'bob')
        for (let i = 0; i < 4; i++)
          line(
            [
              [-48 + i * 4, -23],
              [-56 + i * 5, 39],
            ],
            mix(hair, linen, 0.19),
            3
          );
      if (style === 'rolls' || style === 'wig' || style === 'waves')
        for (let i = 0; i < 5; i++) curl(-43 - i * 3, -8 + i * 17, 13);
      if (style === 'knot') {
        oval(-14, -71, 23, 21, hair);
        line(
          [
            [-41, -57],
            [17, -59],
          ],
          wine,
          8
        );
        line(
          [
            [-56, -53],
            [25, -65],
          ],
          brass,
          3
        );
      }
      if (name === 'ada')
        for (let i = 0; i < 10; i++) dab(-49 + i * 10, -36 - 24 * Math.sin(i * 0.34), 4, i % 2 ? linen : trim);
    }
    if (beard === 'full' || beard === 'curled' || beard === 'short') {
      const end = beard === 'short' ? 60 : beard === 'curled' ? 96 : 86;
      patch(
        [
          [-34, 8],
          [-2, 35],
          [33, 39],
          [53, 20],
          [50, 56],
          [28, end],
          [3, end - 6],
          [-33, 50],
        ],
        hair
      );
      for (let i = 0; i < 5; i++) {
        const a = -17 + i * 13,
          b = end - (i - 2) ** 2 * 6;
        if (beard === 'curled') curl(a, b - 9, 10);
        else
          line(
            [
              [a - 10, 42],
              [a, b - 6],
            ],
            mix(hair, linen, 0.32),
            3
          );
      }
    }
    if (beard === 'whiskers')
      patch(
        [
          [-35, -7],
          [-23, 2],
          [-8, 35],
          [-33, 29],
        ],
        hair
      );
    if (beard === 'goatee')
      patch(
        [
          [9, 42],
          [39, 44],
          [22, name === 'liuhui' ? 92 : 68],
        ],
        hair
      );
    if (beard && beard !== 'whiskers')
      line(
        [
          [-2, 27],
          [17, 20],
          [28, 22],
          [34, 20],
          [49, 26],
        ],
        hair,
        9
      );
    if (hat === 'turban') {
      oval(-6, -48, 68, 39, name === 'astronomer' ? linen : jade);
      for (let i = 0; i < 3; i++)
        line(
          [
            [-65, -49 - i * 13],
            [-23, -25 - i * 12],
            [47, -39 - i * 11],
          ],
          name === 'astronomer' ? '#d3aa77' : '#52a9a0',
          5
        );
      line(
        [
          [0, -23],
          [50, -66],
        ],
        brass,
        6
      );
    }
    if (hat === 'feathers') {
      for (let i = 0; i < 5; i++) {
        const a = -120 + i * 27,
          b = -58 - i * 14;
        patch(
          [
            [-24, -42],
            [a - 2, b + 23],
            [a, b - 12],
            [a + 29, b + 1],
          ],
          i % 2 ? jade : '#408e72',
          2
        );
        line(
          [
            [-24, -42],
            [a, b],
          ],
          brass,
          2
        );
      }
    }
    if (hat === 'band' || hat === 'feathers') {
      line(
        [
          [-57, -33],
          [-8, -38],
          [49, -33],
        ],
        name === 'scholar' ? linen : trim,
        16
      );
      for (let i = 0; i < 7; i++) dab(-48 + i * 15, -35, 4, i % 2 ? brass : wine);
    }
    if (hat === 'cap' || hat === 'hood') {
      patch(
        [
          [-55, 5],
          [-72, -34],
          [-46, -75],
          [23, -82],
          [60, -49],
          [52, -28],
          [-32, -22],
        ],
        wine
      );
      line(
        [
          [-58, -23],
          [-6, -38],
          [55, -41],
        ],
        '#ed8152',
        7
      );
    }
    if (hat === 'tricorn' || hat === 'naval') {
      oval(0, -55, 58, 26, navy);
      patch(
        [
          [-84, -65],
          [4, hat === 'tricorn' ? -29 : -49],
          [82, -62],
          [56, -29],
          [-47, -23],
        ],
        ink
      );
      line(
        [
          [-62, -49],
          [-19, -34],
          [57, -42],
        ],
        brass,
        4
      );
      dab(20, -46, 7, brass);
    }
    if (hat === 'scarf') {
      line(
        [
          [-52, 37],
          [-31, 65],
          [43, 53],
          [61, 6],
          [52, -42],
          [-9, -67],
          [-61, -41],
        ],
        trim,
        18
      );
      line(
        [
          [-46, 46],
          [-28, 65],
          [29, 58],
        ],
        brass,
        3
      );
    }
    for (const a of [2, 39]) {
      line(
        [
          [a - 9, -12],
          [a - 2, -16],
          [a + 6, -14],
        ],
        shade(hair, -0.35),
        4
      );
      if (model.glasses) {
        const lens = ellipse(...at(a, 2), 16 * s, 16 * s, 22);
        p.glaze(lens, '#bce1da', 0.28);
        p.outline(lens, { ink, w: 3.8 * s, p: 1 });
      }
    }
    if (model.glasses) {
      line(
        [
          [-38, -3],
          [-13, 0],
        ],
        ink,
        3
      );
      line(
        [
          [18, 0],
          [23, 0],
        ],
        ink,
        3
      );
    }
    p.glaze(ellipse(...at(-12, 18), 12 * s, 6 * s), '#df6240', 0.55);
    line(
      [
        [25, 4],
        [30, 12],
        [24, 14],
      ],
      shade(skin, -0.47),
      2.8
    );
    line(
      [
        [14, 28],
        [25, 32],
        [35, 27],
      ],
      ink,
      3
    );
  });
  p.bind(rig.rigid(eyes), () => {
    for (const a of [3, 40]) {
      oval(a, 1, 5, 7, ink, 0);
      dab(a + 1, 0, 1.9, linen);
    }
  });
  const book = action === 'read' || name === 'fibonacci' || action === 'card' || (writing && !seat && name !== 'teacher');
  p.bind(rig.rigid(torso), () => {
    const [u, v]: Pt = book
      ? [14, 142]
      : action === 'scope'
        ? [61, 55]
        : action === 'mug'
          ? [77, 120]
          : action === 'type'
            ? [96, 137]
            : seat
              ? [38, 160]
              : [7, 176];
    limb(
      [
        [-40, 82],
        [-66, 131],
        [-50, 152],
        [u, v],
      ],
      [41, 42, 37, 21],
      sleeve
    );
    line(
      [
        [-49, 81],
        [-69, 134],
        [-53, 148],
      ],
      mix(sleeve, linen, 0.32),
      5
    );
    if (book) {
      patch(
        [
          [-25, 98],
          [48, 111],
          [58, 178],
          [-17, 166],
        ],
        action === 'card' ? linen : chestnut
      );
      for (let i = 0; i < 4; i++) {
        if (action === 'card') {
          for (let j = 0; j < 5; j++) if ((i + j) % 3) dab(-11 + j * 12 + i, 113 + i * 13 + j * 2, 3, ink);
        } else
          line(
            [
              [-12, 112 + i * 13],
              [38, 120 + i * 13],
            ],
            i === 0 ? brass : linen,
            i === 0 ? 4 : 2
          );
      }
    }
    oval(u, v, 17, 14, skin);
    for (let i = 0; i < 3; i++)
      line(
        [
          [u - 4, v - 5 + i * 5],
          [u + 8, v - 7 + i * 5],
        ],
        shade(skin, -0.35),
        2
      );
  });
  p.bind(rig.rigid(elbow), () => {
    oval(67, 140, 17, 17, sleeve, 2);
    limb(
      [
        [66, 140],
        [hx, hy],
      ],
      [34, 21],
      sleeve
    );
    const a = hx * 0.8 + 66 * 0.2,
      b = hy * 0.8 + 140 * 0.2;
    limb(
      [
        [a, b],
        [hx, hy],
      ],
      [28, 25],
      formal ? linen : trim
    );
  });
  p.bind(rig.rigid(wrist), () => {
    const tool = (points: Pt[], color: string, w: number) =>
      line(
        points.map(([a, b]) => [hx + a, hy + b]),
        color,
        w
      );
    if (writing) {
      tool(
        [
          [-23, -55],
          [23, 55],
        ],
        ink,
        7
      );
      tool(
        [
          [-22, -54],
          [16, 38],
        ],
        brass,
        4
      );
      if (action === 'quill' || action === 'card') {
        patch(
          [
            [hx - 10, hy - 18],
            [hx - 54, hy - 55],
            [hx - 61, hy - 114],
            [hx - 22, hy - 89],
          ],
          linen,
          2
        );
        tool(
          [
            [-54, -99],
            [-14, -26],
          ],
          '#9d7757',
          2
        );
      }
    }
    if (reaching) {
      tool(
        [
          [1, 0],
          [27, -21],
        ],
        ink,
        12
      );
      tool(
        [
          [1, 0],
          [27, -21],
        ],
        skin,
        8
      );
      if (action === 'chalk')
        tool(
          [
            [11, -4],
            [37, -30],
          ],
          linen,
          8
        );
      if (name === 'mandelbrot')
        tool(
          [
            [-8, 15],
            [76, -117],
          ],
          chestnut,
          6
        );
    }
    if (action === 'read') {
      patch(
        [
          [hx - 35, hy - 61],
          [hx + 22, hy - 70],
          [hx + 26, hy + 16],
          [hx - 32, hy + 25],
        ],
        linen,
        2
      );
      for (let j = 0; j < 5; j++)
        tool(
          [
            [-26, -47 + j * 10],
            [13 - (j % 2) * 9, -53 + j * 10],
          ],
          chestnut,
          2
        );
      tool(
        [
          [-42, -61],
          [30, -72],
        ],
        brass,
        6
      );
    }
    if (action === 'compass') {
      for (const k of [-1, 1]) {
        tool(
          [
            [0, -18],
            [k * 54, 104],
          ],
          ink,
          10
        );
        tool(
          [
            [0, -17],
            [k * 52, 98],
          ],
          brass,
          5
        );
      }
      tool(
        [
          [-28, 44],
          [29, 44],
        ],
        ink,
        4
      );
    }
    if (action === 'cane')
      tool(
        [
          [-25, 7],
          [159, -50],
        ],
        chestnut,
        8
      );
    if (action === 'lens') {
      tool(
        [
          [0, 11],
          [15, -33],
        ],
        chestnut,
        10
      );
      oval(hx + 24, hy - 53, 26, 26, '#98c6c8', 6);
      tool(
        [
          [8, -54],
          [15, -66],
          [24, -70],
        ],
        linen,
        5
      );
    }
    if (action === 'prism') {
      patch(
        [
          [hx - 23, hy - 9],
          [hx + 7, hy - 66],
          [hx + 43, hy - 12],
        ],
        '#70bbc5'
      );
      tool(
        [
          [8, -53],
          [22, -20],
        ],
        linen,
        5
      );
      for (let i = 0; i < 4; i++)
        tool(
          [
            [17, -31],
            [75, -60 + i * 11],
          ],
          [wine, brass, jade, azure][i],
          4
        );
    }
    if (action === 'mug') {
      oval(hx + 10, hy, 14, 17, linen);
      patch(
        [
          [hx - 55, hy - 28],
          [hx + 3, hy - 28],
          [hx - 2, hy + 24],
          [hx - 50, hy + 24],
        ],
        wine
      );
      oval(hx - 26, hy - 27, 29, 6, ink, 2);
      tool(
        [
          [-20, -46],
          [-28, -58],
          [-19, -73],
        ],
        linen,
        3
      );
    }
    oval(hx, hy, 15, 15, skin);
    oval(hx - 7, hy - 10, 10, 6, skin, 2);
    for (let i = 0; i < 3; i++)
      tool(
        [
          [0, -4 + i * 5],
          [12, -6 + i * 5],
        ],
        shade(skin, -0.36),
        2
      );
  });
  p.tick((t, env) => {
    const phase = t * (child ? 2.14 : 1.52) + x;
    const breath = Math.sin(phase);
    const pulse = env.poked(name);
    const greet = Math.sin(pulse * Math.PI) * Math.min(1, pulse * 3);
    const gaze = env.pointer ? Math.tanh((env.pointer[0] - x) / (200 * s)) : 0;
    const tilt = env.pointer ? Math.tanh((env.pointer[1] - at(0, 0)[1]) / (250 * s)) : 0;
    const beat = Math.sin(t * (writing ? 6 : 2.4) + y);
    const work = writing ? 0.15 : reaching || action === 'listen' ? -0.17 : 0;
    rig.set(torso, { rot: side * (breath * 0.023 + 0.048 * greet), sy: 1 + 0.013 * Math.cos(phase) });
    rig.set(head, { rot: side * (work + 0.055 * Math.sin(phase - 0.7) + 0.07 * tilt - 0.27 * greet) });
    rig.set(eyes, {
      tx: 2.7 * s * gaze,
      ty: 2 * s * tilt,
      sy: 1 - 0.95 * Math.pow(Math.max(0, Math.cos(0.97 * phase)), 150),
    });
    if (crank) {
      const angle = t * crank.spin;
      const [dx, dy] = crank.grip;
      const target: Pt = [
        crank.pivot[0] + dx * Math.cos(angle) - dy * Math.sin(angle),
        crank.pivot[1] + dx * Math.sin(angle) + dy * Math.cos(angle),
      ];
      rig.ik(arm, elbow, at(hx, hy), target, side);
    } else {
      const swing = writing ? 0.11 : action === 'hold' ? 0.02 : action === 'cane' ? 0.035 : 0.095;
      rig.set(arm, { rot: side * (0.035 * breath - 0.14 * greet) });
      rig.set(elbow, { rot: side * (swing * beat - 0.36 * greet) });
    }
    rig.set(wrist, { rot: side * ((writing ? 0.17 : 0.05) * beat + 0.25 * greet * Math.sin(phase * 4)) });
  });
}
