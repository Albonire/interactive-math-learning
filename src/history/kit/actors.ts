import { eyelids, hold, spell } from './acting';
import { arc, ellipse, ik, lerpPt, smooth, spline, thicken, type Pt } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import type { Painter } from '../engine/painter';
import { clamp, lerp } from '../engine/rng';
import { castShadow } from './paint';
import {
  clothInkOf,
  crayonCloth,
  crayonHair,
  crayonSkin,
  drawCraftedEye,
  drawCraftedHand,
  drawCraftedShoe,
  embroiderLine,
  hairInkOf,
  skinInkOf,
  type HandPose,
  type ShoeKind,
} from './craft';

const linen = '#fff0cc';
const brass = '#efad42';
const silver = '#d6c8b8';
const dark = '#352236';
const chestnut = '#683829';
const honey = '#cb7345';
const umber = '#945139';
const peach = '#eea678';
const rose = '#f4bd97';
const navy = '#263650';
const wine = '#a3323b';
const jade = '#167776';
const azure = '#326298';

type CollarKind =
  | 'sash'
  | 'himation'
  | 'usekh'
  | 'tunic'
  | 'hanfu'
  | 'maya'
  | 'kaftan'
  | 'medieval'
  | 'cavalier'
  | 'cravat'
  | 'fichu'
  | 'bertha'
  | 'edwardian'
  | 'suit'
  | 'tweed'
  | 'naval'
  | 'knit'
  | 'hoodie';

type Portrait = {
  skin: string;
  hair: string;
  coat: string;
  trim: string;
  style: 'curls' | 'bob' | 'braid' | 'bun' | 'knot' | 'waves' | 'bald' | 'wig' | 'rolls' | 'crop' | 'afro' | 'part';
  outfit: 'wrap' | 'robe' | 'coat' | 'suit' | 'frock' | 'jumper' | 'hoodie';
  collar: CollarKind;
  shoe: ShoeKind;
  shoeColor?: string;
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
  hat?: 'feathers' | 'turban' | 'cap' | 'hood' | 'tricorn' | 'naval' | 'scarf' | 'band' | 'guan';
  beard?: 'full' | 'short' | 'goatee' | 'whiskers' | 'curled';
  glasses?: 'round' | 'pince' | 'retro';
  child?: boolean;
  lashes?: boolean;
  brows?: 'bushy' | 'arched' | 'gentle' | 'focused';
  mood?: 'smile' | 'grin' | 'focus' | 'curious';
  iris?: string;
};

const portraits = {
  teacher: {
    skin: honey,
    hair: dark,
    coat: '#ae4827',
    trim: '#205789',
    style: 'curls',
    outfit: 'wrap',
    collar: 'sash',
    shoe: 'sandal',
    hat: 'band',
    beard: 'curled',
    brows: 'bushy',
    mood: 'smile',
    action: 'reed',
  },
  girl: {
    skin: honey,
    hair: dark,
    coat: '#cd5252',
    trim: brass,
    style: 'braid',
    outfit: 'robe',
    collar: 'tunic',
    shoe: 'sandal',
    seat: 'chair',
    lashes: true,
    brows: 'arched',
    mood: 'smile',
    action: 'hold',
  },
  boy: {
    skin: umber,
    hair: chestnut,
    coat: '#72843f',
    trim: linen,
    style: 'crop',
    outfit: 'wrap',
    collar: 'sash',
    shoe: 'bare',
    seat: 'mat',
    child: true,
    brows: 'gentle',
    mood: 'curious',
    action: 'reed',
  },
  ahmes: {
    skin: '#a95130',
    hair: '#221c28',
    coat: linen,
    trim: jade,
    style: 'bob',
    outfit: 'robe',
    collar: 'usekh',
    shoe: 'sandal',
    seat: 'chair',
    brows: 'focused',
    mood: 'focus',
    action: 'reed',
  },
  st1: {
    skin: honey,
    hair: chestnut,
    coat: linen,
    trim: azure,
    style: 'curls',
    outfit: 'wrap',
    collar: 'himation',
    shoe: 'sandal',
    brows: 'gentle',
    mood: 'smile',
    action: 'read',
  },
  st2: {
    skin: peach,
    hair: dark,
    coat: '#ce5940',
    trim: linen,
    style: 'bun',
    outfit: 'wrap',
    collar: 'himation',
    shoe: 'sandal',
    child: true,
    lashes: true,
    brows: 'arched',
    mood: 'curious',
    action: 'listen',
  },
  euclid: {
    skin: honey,
    hair: silver,
    coat: linen,
    trim: jade,
    style: 'bald',
    outfit: 'wrap',
    collar: 'himation',
    shoe: 'sandal',
    beard: 'full',
    brows: 'bushy',
    mood: 'smile',
    action: 'compass',
  },
  'sira-boy': {
    skin: umber,
    hair: dark,
    coat: '#bc5338',
    trim: brass,
    style: 'curls',
    outfit: 'wrap',
    collar: 'himation',
    shoe: 'sandal',
    child: true,
    brows: 'gentle',
    mood: 'grin',
    action: 'crank',
  },
  archimedes: {
    skin: peach,
    hair: '#efe3c9',
    coat: linen,
    trim: azure,
    style: 'bald',
    outfit: 'wrap',
    collar: 'himation',
    shoe: 'sandal',
    beard: 'full',
    brows: 'bushy',
    mood: 'focus',
    action: 'cane',
  },
  liuhui: {
    skin: peach,
    hair: '#241e29',
    coat: '#384867',
    trim: linen,
    style: 'knot',
    hat: 'guan',
    outfit: 'robe',
    collar: 'hanfu',
    shoe: 'khuff',
    shoeColor: '#2c3448',
    seat: 'mat',
    beard: 'goatee',
    brows: 'focused',
    mood: 'smile',
    action: 'brush',
  },
  pupil: {
    skin: peach,
    hair: '#241e29',
    coat: jade,
    trim: linen,
    style: 'knot',
    outfit: 'robe',
    collar: 'hanfu',
    shoe: 'khuff',
    shoeColor: '#2c4c4e',
    seat: 'mat',
    child: true,
    brows: 'gentle',
    mood: 'curious',
    action: 'hold',
  },
  brahmagupta: {
    skin: umber,
    hair: '#3e2933',
    coat: '#ec8426',
    trim: wine,
    style: 'knot',
    beard: 'full',
    outfit: 'wrap',
    collar: 'sash',
    shoe: 'bare',
    seat: 'mat',
    brows: 'bushy',
    mood: 'smile',
    action: 'write',
  },
  student: {
    skin: umber,
    hair: dark,
    coat: jade,
    trim: brass,
    style: 'braid',
    outfit: 'wrap',
    collar: 'sash',
    shoe: 'sandal',
    lashes: true,
    brows: 'arched',
    mood: 'smile',
    action: 'hold',
  },
  learner: {
    skin: '#783e2c',
    hair: dark,
    coat: '#88a944',
    trim: linen,
    style: 'waves',
    outfit: 'robe',
    collar: 'tunic',
    shoe: 'sandal',
    action: 'listen',
    child: true,
    brows: 'gentle',
    mood: 'curious',
  },
  scribe: {
    skin: '#ae5b34',
    hair: '#211b24',
    coat: linen,
    trim: jade,
    style: 'bob',
    outfit: 'wrap',
    collar: 'maya',
    shoe: 'sandal',
    seat: 'mat',
    hat: 'feathers',
    brows: 'focused',
    mood: 'focus',
    action: 'brush',
  },
  apprentice: {
    skin: honey,
    hair: '#211b24',
    coat: '#ce603a',
    trim: jade,
    style: 'bob',
    outfit: 'wrap',
    collar: 'maya',
    shoe: 'bare',
    seat: 'mat',
    hat: 'band',
    child: true,
    brows: 'gentle',
    mood: 'curious',
    action: 'listen',
  },
  khwarizmi: {
    skin: honey,
    hair: chestnut,
    coat: jade,
    trim: brass,
    style: 'crop',
    outfit: 'robe',
    collar: 'kaftan',
    shoe: 'khuff',
    shoeColor: '#784127',
    seat: 'chair',
    hat: 'turban',
    beard: 'full',
    brows: 'bushy',
    mood: 'smile',
    action: 'write',
  },
  astronomer: {
    skin: umber,
    hair: dark,
    coat: '#723969',
    trim: brass,
    style: 'crop',
    outfit: 'robe',
    collar: 'kaftan',
    shoe: 'khuff',
    shoeColor: '#5e3222',
    hat: 'turban',
    beard: 'short',
    brows: 'focused',
    mood: 'focus',
    action: 'hold',
  },
  scholar: {
    skin: honey,
    hair: dark,
    coat: azure,
    trim: linen,
    style: 'crop',
    outfit: 'robe',
    collar: 'kaftan',
    shoe: 'khuff',
    shoeColor: '#6d3d28',
    seat: 'mat',
    hat: 'band',
    child: true,
    brows: 'gentle',
    mood: 'smile',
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
    collar: 'medieval',
    shoe: 'turnshoe',
    shoeColor: '#693c26',
    brows: 'focused',
    mood: 'smile',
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
    collar: 'medieval',
    shoe: 'turnshoe',
    shoeColor: '#593423',
    brows: 'bushy',
    mood: 'focus',
    action: 'hold',
  },
  listener: {
    skin: rose,
    hair: '#bd752f',
    coat: '#df8527',
    trim: linen,
    style: 'curls',
    outfit: 'frock',
    collar: 'medieval',
    shoe: 'turnshoe',
    shoeColor: '#6e4028',
    child: true,
    brows: 'gentle',
    mood: 'curious',
    action: 'listen',
  },
  descartes: {
    skin: rose,
    hair: '#2b222c',
    coat: '#2d2e40',
    trim: linen,
    style: 'waves',
    beard: 'goatee',
    outfit: 'coat',
    collar: 'cavalier',
    shoe: 'buckled',
    shoeColor: '#252330',
    seat: 'chair',
    brows: 'arched',
    mood: 'focus',
    action: 'quill',
  },
  newton: {
    skin: rose,
    hair: '#8f593f',
    coat: navy,
    trim: linen,
    style: 'waves',
    outfit: 'coat',
    collar: 'cravat',
    shoe: 'buckled',
    shoeColor: '#272633',
    seat: 'chair',
    brows: 'focused',
    mood: 'focus',
    iris: '#3b4e64',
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
    collar: 'cravat',
    shoe: 'buckled',
    shoeColor: '#2a2633',
    brows: 'bushy',
    mood: 'focus',
    action: 'read',
  },
  citizen2: {
    skin: peach,
    hair: chestnut,
    coat: jade,
    trim: linen,
    style: 'bun',
    outfit: 'frock',
    collar: 'fichu',
    shoe: 'buckled',
    shoeColor: '#3a2926',
    lashes: true,
    brows: 'arched',
    mood: 'smile',
    action: 'listen',
  },
  citizen3: {
    skin: rose,
    hair: '#bf7736',
    coat: '#db8b31',
    trim: linen,
    style: 'part',
    outfit: 'coat',
    collar: 'cravat',
    shoe: 'buckled',
    shoeColor: '#3b2b25',
    child: true,
    brows: 'gentle',
    mood: 'grin',
    action: 'point',
  },
  ada: {
    skin: rose,
    hair: '#2b1e29',
    coat: '#29427d',
    trim: '#65b7b6',
    style: 'rolls',
    outfit: 'frock',
    collar: 'bertha',
    shoe: 'victorian',
    shoeColor: '#272336',
    seat: 'chair',
    lashes: true,
    brows: 'arched',
    mood: 'smile',
    iris: '#35283c',
    action: 'card',
  },
  babbage: {
    skin: rose,
    hair: silver,
    coat: '#423742',
    trim: wine,
    style: 'part',
    beard: 'whiskers',
    outfit: 'coat',
    collar: 'cravat',
    shoe: 'victorian',
    shoeColor: '#26232e',
    brows: 'bushy',
    mood: 'focus',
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
    collar: 'suit',
    shoe: 'victorian',
    shoeColor: '#262730',
    seat: 'chair',
    action: 'write',
    glasses: 'pince',
    brows: 'focused',
    mood: 'focus',
  },
  noether: {
    skin: rose,
    hair: '#543430',
    coat: '#523864',
    trim: '#f4e6cf',
    style: 'bun',
    outfit: 'frock',
    collar: 'edwardian',
    shoe: 'oxford',
    shoeColor: '#2f252b',
    action: 'chalk',
    glasses: 'round',
    lashes: true,
    brows: 'gentle',
    mood: 'grin',
  },
  wren: {
    skin: peach,
    hair: chestnut,
    coat: navy,
    trim: brass,
    style: 'bob',
    hat: 'naval',
    outfit: 'suit',
    collar: 'naval',
    shoe: 'oxford',
    shoeColor: '#212533',
    lashes: true,
    brows: 'arched',
    mood: 'focus',
    action: 'watch',
  },
  turing: {
    skin: rose,
    hair: '#5c3626',
    coat: '#766042',
    trim: '#8c3d32',
    style: 'part',
    outfit: 'suit',
    collar: 'tweed',
    shoe: 'oxford',
    shoeColor: '#4e3122',
    brows: 'gentle',
    mood: 'focus',
    iris: '#3c526b',
    action: 'write',
  },
  mandelbrot: {
    skin: peach,
    hair: silver,
    coat: '#415f73',
    trim: '#2b79a4',
    style: 'bald',
    outfit: 'suit',
    collar: 'suit',
    shoe: 'oxford',
    shoeColor: '#47342a',
    action: 'point',
    glasses: 'retro',
    brows: 'bushy',
    mood: 'smile',
  },
  kid: {
    skin: honey,
    hair: chestnut,
    coat: '#d15942',
    trim: brass,
    style: 'curls',
    outfit: 'jumper',
    collar: 'knit',
    shoe: 'sneaker',
    shoeColor: '#335384',
    action: 'lens',
    child: true,
    brows: 'gentle',
    mood: 'curious',
  },
  astro: {
    skin: honey,
    hair: dark,
    coat: '#dc852b',
    trim: jade,
    style: 'crop',
    hat: 'scarf',
    outfit: 'jumper',
    collar: 'knit',
    shoe: 'sneaker',
    shoeColor: '#2c4969',
    action: 'scope',
    child: true,
    lashes: true,
    brows: 'arched',
    mood: 'smile',
  },
  coder: {
    skin: peach,
    hair: chestnut,
    coat: '#497ba9',
    trim: linen,
    style: 'bun',
    outfit: 'jumper',
    collar: 'hoodie',
    shoe: 'sneaker',
    shoeColor: '#39465e',
    seat: 'chair',
    action: 'type',
    glasses: 'round',
    lashes: true,
    brows: 'gentle',
    mood: 'smile',
  },
  friend: {
    skin: '#84452f',
    hair: '#241c24',
    coat: '#20816d',
    trim: '#edd594',
    style: 'afro',
    outfit: 'hoodie',
    collar: 'hoodie',
    shoe: 'sneaker',
    shoeColor: '#8d3a34',
    brows: 'gentle',
    mood: 'grin',
    action: 'mug',
  },
} satisfies Record<string, Portrait>;

export function draw_actor(
  p: Painter,
  name: keyof typeof portraits,
  x: number,
  y: number,
  height: number,
  rho = 1.2,
  crank?: { pivot: Pt; spin: number; grip: Pt }
) {
  const model: Portrait = portraits[name];
  const { skin, hair, coat, trim, seat, style, hat, beard, outfit, collar, shoe, action, child } = model;
  const side: 1 | -1 = x < 0 || name === 'boy' ? 1 : -1;
  const feet = (seat === 'mat' ? 221 : seat ? 275 : 335) - (child ? 33 : 0);
  const s =
    height /
    (feet + (style === 'knot' || hat === 'guan' ? 92 : hat === 'feathers' ? 114 : style === 'afro' ? 86 : 68));
  const at = (a: number, b: number): Pt => [x + side * a * s, y + (b - feet) * s];
  const map = (pts: Pt[]): Pt[] => pts.map(([a, b]) => at(a, b));
  const waxLine = (pts: Pt[], color: string, w: number, hand = 0.22) =>
    p.wax(pts.length >= 3 ? spline(map(pts), 4) : map(pts), color, { w: w * s, p: 0.9, hand });
  const penLine = (pts: Pt[], color: string, w: number, hand = 0.2) =>
    p.pen(pts.length >= 3 ? smooth(map(pts), false, 1) : map(pts), {
      ink: color,
      w: clamp(w * s, 0.85, 3.2),
      p: 0.82,
      hand,
      dots: false,
    });
  const pencilLine = (pts: Pt[], color: string, w: number) =>
    p.pencil(pts.length >= 3 ? smooth(map(pts), false, 1) : map(pts), color, {
      w: clamp(w * s, 0.8, 3.0),
      p: 0.66,
      hand: 0.35,
    });
  const dab = (a: number, b: number, r: number, color: string, alpha = 0.96) =>
    p.dot(...at(a, b), Math.max(0.75, r * s), color, alpha);

  const shadow = shade(coat, -0.3);
  const highlight = mix(coat, linen, 0.36);
  const formal = outfit === 'coat' || outfit === 'suit';
  const skirt = outfit === 'frock' || outfit === 'robe' || outfit === 'wrap' || name === 'wren';
  const bareArms = outfit === 'wrap';
  const sleeve = bareArms ? skin : coat;
  const skinInk = skinInkOf(skin);
  const clothInk = clothInkOf(coat);
  const hairInk = hairInkOf(hair);

  const { rig } = p.puppet(name, { rho, anim: { pivot: [x, y], group: name } });
  const torso = rig.bone('torso', { at: at(0, 158) });
  const head = rig.bone('head', { at: at(2, 46), parent: torso });
  const eyes = rig.bone('eyes', { at: at(22, 1), parent: head });

  const writing = ['write', 'brush', 'quill', 'reed', 'card'].includes(action);
  const reaching = ['chalk', 'point', 'scope', 'watch'].includes(action);
  const targets: Partial<Record<Portrait['action'], Pt>> = {
    scope: [74, 18],
    chalk: [118, -12],
    crank: [164, 98],
    listen: [38, 56],
    lens: [108, 64],
    type: [138, 122],
    hold: [92, 118],
    cane: [108, 60],
    compass: [118, 72],
    read: [86, 110],
    mug: [108, 108],
    watch: [98, 92],
  };
  const [hx, hy]: Pt = targets[action] ?? (reaching ? [120, 38] : writing ? [94, 124] : [112, 94]);

  // solve anatomically balanced rest elbow in local actor space so upper & lower arm keep 1:1 proportions
  const shLocal: Pt = [34, 80];
  const reachDist = Math.hypot(hx - shLocal[0], hy - shLocal[1]);
  const armSeg = action === 'crank' ? 95 : action === 'listen' ? 42 : Math.max(54, reachDist * 0.56);
  const [ex, ey] = ik(shLocal, [hx, hy], armSeg, armSeg * 0.97, 1);

  const arm = rig.bone('arm', { at: at(shLocal[0], shLocal[1]), parent: torso });
  const elbow = rig.bone('elbow', { at: at(ex, ey), parent: arm });
  const wrist = rig.bone('hand', { at: at(hx, hy), parent: elbow });

  p.hot(name, ellipse(...at(14, (feet - 62) / 2), 92 * s, ((feet + 72) * s) / 2));
  castShadow(p, x + side * 6 * s, y + 2 * s, (seat === 'mat' ? 114 : seat ? 104 : 84) * s, 14 * s, {
    p: 0.4,
    seed: name,
  } as Parameters<typeof castShadow>[5]);

  // ---------------------------------------------------------------- legs, skirts, and era-authentic footwear
  const pants =
    outfit === 'jumper' || outfit === 'hoodie'
      ? '#2b3d59'
      : collar === 'tweed'
        ? '#584e44'
        : formal
          ? shade(coat, -0.22)
          : navy;

  if (seat === 'mat') {
    for (const k of [-1, 1]) {
      const legPoly = smooth(
        thicken(
          map([
            [k * 26, 158],
            [k * 102, 170],
            [k * 76, 194],
            [-k * 46, feet - 10],
          ]),
          [60 * s, 54 * s, 38 * s, 23 * s]
        ),
        true,
        1
      );
      crayonCloth(p, legPoly, k === 1 ? coat : shadow, s, {
        edge: 2.0,
        angle: k === 1 ? 18 : 42,
        maxRows: 14,
        seed: `${name}:mleg:${k}`,
      });
      waxLine(
        [
          [k * 84, 166],
          [k * 70, 185],
          [-k * 20, feet - 14],
        ],
        k === 1 ? highlight : trim,
        3.6
      );
      drawCraftedShoe(p, at(-k * 50, feet - 6), y, (side * -k) as 1 | -1, s * 0.86, shoe, {
        skin,
        main: model.shoeColor ?? shade(coat, -0.35),
        accent: trim,
        seed: `${name}:mft:${k}`,
      });
    }
  } else {
    const shoeMain = model.shoeColor ?? (formal ? '#2a2632' : '#6b3e26');
    for (const k of [1, -1]) {
      const footX = seat ? (k === 1 ? 98 : 60) : k * 34;
      const kneeX = seat ? footX + 14 : k * 33;
      const kneeY = seat ? 178 : feet - 88;
      const legColor =
        shoe === 'buckled' && !skirt
          ? C.ivory
          : skirt
            ? bareArms || shoe === 'sandal' || shoe === 'bare'
              ? skin
              : shade(coat, -0.25)
            : k === -1
              ? shade(pants, -0.14)
              : pants;
      const legPts = smooth(
        thicken(
          map([
            [k * 24, 156],
            [kneeX, kneeY],
            [footX, feet - 16],
          ]),
          [54 * s, 40 * s, 24 * s]
        ),
        true,
        1
      );
      if (legColor === skin) {
        crayonSkin(p, legPts, k === -1 ? shade(skin, -0.1) : skin, s, {
          edge: 1.9,
          maxRows: 12,
          seed: `${name}:leg:${k}`,
        });
      } else {
        // breeches + white stockings for 17th/18th c. coats
        if (shoe === 'buckled' && !skirt) {
          const breech = smooth(
            thicken(
              map([
                [k * 24, 156],
                [kneeX, kneeY + 8],
              ]),
              [55 * s, 42 * s]
            ),
            true,
            1
          );
          crayonSkin(p, legPts, C.ivory, s, { edge: 1.8, maxRows: 11, shadow: false, seed: `${name}:stk:${k}` });
          crayonCloth(p, breech, k === -1 ? shade(pants, -0.14) : pants, s, {
            edge: 1.9,
            maxRows: 10,
            seed: `${name}:brc:${k}`,
          });
          dab(kneeX + 10, kneeY + 4, 2.2, brass);
        } else {
          crayonCloth(p, legPts, legColor, s, { edge: 1.95, maxRows: 12, seed: `${name}:leg:${k}` });
          // subtle trouser crease & cuff
          if (!skirt) {
            pencilLine(
              [
                [k * 24 + 3, 168],
                [kneeX + 2, kneeY],
                [footX + 2, feet - 22],
              ],
              mix(legColor, C.ivory, 0.25),
              1.4
            );
          }
        }
      }
      drawCraftedShoe(p, at(footX, feet - 14), y, side, s, shoe, {
        skin,
        main: shoeMain,
        accent: trim,
        seed: `${name}:sh:${k}`,
      });
    }

    if (skirt) {
      const hem = feet - (child || name === 'wren' ? 60 : shoe === 'sandal' ? 32 : 24);
      const span = outfit === 'frock' ? 98 : name === 'wren' ? 64 : 76;
      const skirtPoly = smooth(
        map([
          [-48, 134],
          [52, 138],
          [seat ? 138 : span, hem],
          [12, hem + 9],
          [-span + (seat ? 14 : 0), hem],
        ]),
        true,
        1
      );
      crayonCloth(p, skirtPoly, coat, s, { edge: 2.1, angle: 76, maxRows: 18, seed: `${name}:skt` });
      p.clip(skirtPoly, () => {
        for (let i = -2; i <= 2; i++) {
          const xTop = i * 16;
          const xBot = i * 26 + (seat ? 30 : 0);
          waxLine(
            [
              [xTop, 152],
              [lerp(xTop, xBot, 0.52), lerp(152, hem - 10, 0.52)],
              [xBot, hem - 10],
            ],
            i % 2 === 0 ? shadow : highlight,
            4.2,
            0.25
          );
          penLine(
            [
              [xTop + 2, 154],
              [xBot + 2, hem - 8],
            ],
            clothInk,
            1.1,
            0.18
          );
        }
        // era-authentic skirt/robe hem border
        if (collar === 'himation' || collar === 'usekh' || collar === 'tunic' || collar === 'kaftan' || collar === 'medieval') {
          embroiderLine(
            p,
            smooth(
              map([
                [-span - 8, hem - 13],
                [10, hem - 5],
                [seat ? 140 : span + 8, hem - 13],
              ]),
              false,
              1
            ),
            trim,
            6.5,
            s,
            brass
          );
        } else if (collar === 'bertha') {
          // Victorian silk flounce trim on Ada's gown
          embroiderLine(
            p,
            smooth(
              map([
                [-span, hem - 18],
                [12, hem - 10],
                [138, hem - 18],
              ]),
              false,
              1
            ),
            trim,
            5.2,
            s,
            linen
          );
        }
      });
    }
  }

  // ---------------------------------------------------------------- far (active) arm: smooth 2-bone skinning without elbow ball
  const drawActiveArm = () => {
    const chainPts = map([shLocal, [ex, ey], [hx, hy]]);
    const armCurve = smooth(chainPts, false, 2);
    const bloused =
      !bareArms && (collar === 'hanfu' || collar === 'kaftan' || collar === 'medieval' || collar === 'bertha' || collar === 'edwardian');
    const widths = armCurve.map((_, i) => {
      const t = i / Math.max(1, armCurve.length - 1);
      const puff = bloused ? 1 + 0.16 * Math.sin(Math.PI * clamp((t - 0.25) / 0.65, 0, 1)) : 1;
      return lerp(44, 23, Math.pow(t, 0.86)) * puff * s;
    });
    const armPoly = thicken(armCurve, widths);

    p.bind(rig.along(arm, elbow), () => {
      if (bareArms) {
        crayonSkin(p, armPoly, skin, s, { edge: 1.9, angle: 48, maxRows: 14, seed: `${name}:farm` });
      } else {
        crayonCloth(p, armPoly, sleeve, s, { edge: 2.0, angle: 48, maxRows: 14, seed: `${name}:farm` });
      }
    });

    p.bind(rig.rigid(elbow), () => {
      // inner-elbow crease strokes (no closed ball outline)
      const dirA = Math.atan2(hy - ey, hx - ex);
      const nx = -Math.sin(dirA) * 7 * s;
      const ny = Math.cos(dirA) * 7 * s;
      const elPt = at(ex, ey);
      p.pen(
        [
          [elPt[0] - nx * 0.9, elPt[1] - ny * 0.9],
          [elPt[0] + nx * 0.6, elPt[1] + ny * 0.6],
        ],
        { ink: bareArms ? skinInk : clothInk, w: clamp(1.25 * s, 0.8, 1.9), p: 0.55, dots: false }
      );

      // tailored cuff only when clothed (never floating on bare Greek/Babylonian/Maya arms)
      if (!bareArms) {
        const u0 = lerp(ex, hx, 0.8);
        const v0 = lerp(ey, hy, 0.8);
        const cuffColor =
          collar === 'cavalier' || collar === 'cravat' || collar === 'bertha' || collar === 'edwardian' || formal
            ? linen
            : collar === 'knit' || collar === 'hoodie'
              ? shade(coat, -0.16)
              : trim;
        const cuffPoly = smooth(thicken(map([[u0, v0], [hx, hy]]), [27 * s, 23 * s]), true, 1);
        crayonCloth(p, cuffPoly, cuffColor, s, {
          edge: 1.65,
          maxRows: 7,
          hatch: false,
          seed: `${name}:fcuff`,
        });
        // Abbasid tiraz band or WRNS naval gold sleeve stripe
        if (collar === 'kaftan' || collar === 'naval') {
          const b0 = lerpPt(shLocal, [ex, ey], collar === 'kaftan' ? 0.52 : 0.99);
          const b1 = collar === 'kaftan' ? lerpPt(shLocal, [ex, ey], 0.66) : [lerp(ex, hx, 0.68), lerp(ey, hy, 0.68)] as Pt;
          const band = thicken(map([b0, b1]), [36 * s, 34 * s]);
          p.scribble(band, {
            color: collar === 'naval' ? '#58a7d8' : brass,
            w: Math.max(1.8, 3 * s),
            p: 0.92,
            maxRows: 5,
          });
        }
      }
    });
  };

  // when cranking or reaching across, keep active arm behind torso shoulder seam cleanly
  drawActiveArm();

  // ---------------------------------------------------------------- torso, neck (tucked, no egg!), and period tailoring
  p.bind(rig.rigid(torso), () => {
    // 1. neck cylinder drawn BEFORE collar & torso overlap, with open side contours and diagonal jaw shadow
    const neckPts = map([
      [-15, 32],
      [19, 32],
      [22, 66],
      [-18, 66],
    ]);
    crayonSkin(p, neckPts, shade(skin, -0.05), s, { edge: 0, maxRows: 8, shadow: false, seed: `${name}:neck` });
    p.clip(neckPts, () => {
      // cast shadow from chin/jaw onto upper neck
      p.scribble(ellipse(...at(4, 38), 24 * s, 14 * s, 14), {
        color: mix(shade(skin, -0.34), '#592322', 0.35),
        w: Math.max(1.8, 3.2 * s),
        p: 0.68,
        alpha: 0.78,
        maxRows: 6,
      });
    });
    penLine([[-15, 34], [-17, 58]], skinInk, 1.65, 0.12);
    penLine([[19, 34], [21, 58]], skinInk, 1.65, 0.12);

    // 2. main torso silhouette
    const torsoPoly = smooth(
      map([
        [-44, 61],
        [-17, 53],
        [20, 53],
        [45, 60],
        [57, 94],
        [48, 144],
        [60, 174],
        [-58, 180],
        [-47, 134],
        [-61, 95],
      ]),
      true,
      1
    );

    if (bareArms && (collar === 'sash' || collar === 'maya')) {
      // bare upper chest/shoulder with draped woven wrap clipped strictly inside torso
      crayonSkin(p, torsoPoly, skin, s, { edge: 2.0, angle: 36, maxRows: 16, seed: `${name}:tskin` });
      // subtle collarbone pencil line
      pencilLine([[-14, 65], [2, 69], [20, 64]], skinInk, 1.2);
      const drapePoly = smooth(
        map([
          [-48, 56],
          [-10, 55],
          [56, 108],
          [64, 178],
          [-62, 183],
          [-64, 96],
        ]),
        true,
        1
      );
      p.clip(torsoPoly, () => {
        crayonCloth(p, drapePoly, coat, s, { edge: 1.9, angle: 28, maxRows: 16, seed: `${name}:drape` });
        // diagonal woven border along the upper sash edge (clipped cleanly so zero horn protrudes!)
        embroiderLine(
          p,
          smooth(map([[-44, 59], [-4, 92], [54, 126]]), false, 1),
          trim,
          14,
          s,
          brass
        );
      });
      p.outline(torsoPoly, { ink: clothInk, w: clamp(2.0 * s, 1.0, 3.1), p: 0.82, hand: 0.24, dots: false });
    } else {
      crayonCloth(p, torsoPoly, coat, s, {
        edge: 2.15,
        angle: collar === 'tweed' ? 42 : 24,
        maxRows: 18,
        seed: `${name}:torso`,
      });
      if (collar === 'tweed') {
        // Alan Turing's herringbone tweed cross-hatch pencil texture
        p.clip(torsoPoly, () => {
          p.hatch(torsoPoly, {
            tool: 'pencil',
            ink: shade(coat, -0.35),
            angle: 132,
            gap: clamp(6.5 * s, 4.5, 9.5),
            w: clamp(1.15 * s, 0.8, 1.7),
            p: 0.36,
          });
        });
      }
    }

    // 3. period-specific collar, lapels, jewelry, and waist tailoring (clipped or fitted cleanly)
    p.clip(torsoPoly, () => {
      if (collar === 'himation') {
        // Greek chiton + diagonal himation fold with meander trim
        embroiderLine(p, smooth(map([[-44, 62], [-8, 98], [52, 128]]), false, 1), trim, 16, s, brass);
        for (let i = 0; i < 3; i++) {
          penLine([[-36 + i * 16, 76 + i * 12], [-22 + i * 22, 138]], clothInk, 1.15, 0.2);
        }
        if (name === 'st2') {
          dab(-31, 61, 3.8, brass);
          dab(33, 61, 3.8, brass);
        }
      } else if (collar === 'usekh') {
        // Ancient Egyptian broad polychrome bead collar (lapis, turquoise, gold, carnelian)
        const rings: Array<[number, string]> = [
          [40, brass],
          [34, jade],
          [28, '#28559a'],
          [22, '#c84b31'],
        ];
        for (const [rad, col] of rings) {
          const band = arc(0, 52, rad * 1.15, rad * 0.88, 0.12, Math.PI - 0.12, 14);
          p.wax(map(band), col, { w: 5.5 * s, p: 0.92, hand: 0.15 });
        }
        for (let i = 0; i <= 10; i++) {
          const a = lerp(0.2, Math.PI - 0.2, i / 10);
          dab(Math.cos(a) * 44, 52 + Math.sin(a) * 35, 2.0, brass);
        }
      } else if (collar === 'maya') {
        // Classic Maya carved jadeite tubular bead pectoral
        const arcPts = arc(2, 56, 32, 26, 0.18, Math.PI - 0.18, 10);
        for (let i = 0; i < arcPts.length; i++) {
          const [px, py] = arcPts[i];
          dab(px, py, i % 2 === 0 ? 4.2 : 3.2, i % 2 === 0 ? '#2b8a78' : brass);
        }
        const medallion = ellipse(...at(4, 92), 9 * s, 11 * s, 14);
        crayonCloth(p, medallion, '#23826f', s, { edge: 1.5, maxRows: 6, hatch: false });
      } else if (collar === 'hanfu') {
        // Jiaoling youren cross-collar Han/Wei scholar robe
        waxLine([[28, 54], [14, 82], [-4, 104]], shade(trim, -0.14), 10, 0.14);
        waxLine([[-28, 54], [-10, 88], [22, 120], [44, 138]], trim, 11.5, 0.14);
        penLine([[-23, 55], [-6, 88], [25, 118], [45, 135]], clothInk, 1.4, 0.14);
      } else if (collar === 'kaftan') {
        // Abbasid jubba vertical embroidered placket & collar band
        embroiderLine(p, smooth(map([[-22, 54], [2, 82], [24, 54]]), false, 1), trim, 8, s, linen);
        embroiderLine(p, map([[3, 80], [5, 174]]), trim, 6.5, s, shade(trim, -0.35));
      } else if (collar === 'tunic' || collar === 'medieval') {
        embroiderLine(p, smooth(map([[-26, 55], [2, 76], [28, 55]]), false, 1), trim, 8.5, s, brass);
        if (collar === 'medieval') {
          penLine([[3, 76], [4, 142]], clothInk, 1.3, 0.15);
          for (let i = 0; i < 3; i++) dab(3, 86 + i * 16, 2.2, brass);
        }
      } else if (collar === 'fichu') {
        // 18th-c. crossed white linen kerchief tucked into bodice
        const fichu = smooth(map([[-34, 56], [2, 112], [36, 56], [20, 52], [-18, 52]]), true, 1);
        crayonCloth(p, fichu, linen, s, { edge: 1.5, maxRows: 9, hatch: false, seed: `${name}:fch` });
        penLine([[-18, 62], [14, 104]], shade(linen, -0.35), 1.2);
      } else if (collar === 'bertha') {
        // Ada Lovelace's 1840s scalloped white lace Bertha collar + turquoise cameo brooch
        const bertha = smooth(
          map([
            [-40, 62],
            [-28, 92],
            [-6, 102],
            [16, 102],
            [36, 90],
            [42, 62],
            [20, 54],
            [-18, 54],
          ]),
          true,
          1
        );
        crayonCloth(p, bertha, linen, s, { edge: 1.45, maxRows: 9, hatch: false, seed: 'bertha' });
        for (let i = -3; i <= 3; i++) {
          dab(i * 10 + 3, 94 - Math.abs(i) * 3.5, 2.1, shade(linen, -0.25), 0.7);
        }
        const cameo = ellipse(...at(6, 75), 6.5 * s, 8.5 * s, 14);
        p.scribble(cameo, { color: trim, w: Math.max(1.4, 2.2 * s), p: 0.94, maxRows: 5 });
        p.outline(cameo, { ink: brass, w: clamp(1.6 * s, 0.9, 2.4), p: 0.9 });
      } else if (collar === 'edwardian') {
        // Emmy Noether's 1918 cream pin-tucked Edwardian blouse V-insert & amber brooch under plum cardigan
        const blouse = smooth(map([[-22, 53], [6, 128], [30, 53]]), true, 1);
        crayonCloth(p, blouse, trim, s, { edge: 1.5, maxRows: 10, hatch: false, seed: 'noebls' });
        for (const dx of [-7, 0, 8]) {
          pencilLine([[dx + 3, 62], [dx * 0.4 + 6, 114]], shade(trim, -0.3), 1.0);
        }
        // cardigan lapels
        waxLine([[-24, 56], [-4, 128]], shade(coat, 0.16), 5.5, 0.15);
        waxLine([[32, 56], [14, 128]], shade(coat, 0.16), 5.5, 0.15);
        const brooch = ellipse(...at(6, 72), 6 * s, 4.5 * s, 12);
        p.scribble(brooch, { color: brass, w: Math.max(1.3, 2 * s), p: 0.95, maxRows: 4 });
        p.outline(brooch, { ink: chestnut, w: clamp(1.2 * s, 0.75, 1.8), p: 0.85 });
      } else if (collar === 'cavalier') {
        // Descartes's broad white Dutch falling-band collar with lace edge
        const band = smooth(
          map([
            [-39, 56],
            [-36, 92],
            [-4, 98],
            [4, 78],
            [12, 98],
            [40, 90],
            [40, 56],
            [18, 52],
            [-18, 52],
          ]),
          true,
          1
        );
        crayonCloth(p, band, C.ivory, s, { edge: 1.55, maxRows: 9, hatch: false, seed: 'cavcol' });
        for (let i = 0; i < 4; i++) dab(6, 108 + i * 15, 2.4, '#1b1c28');
      } else if (collar === 'cravat' || collar === 'suit' || collar === 'tweed' || collar === 'naval') {
        // Tailored shirt front, waistcoat/tie, folded lapels, buttons, and Babbage's watch chain
        const shirtFront = smooth(map([[-22, 53], [6, 56], [32, 53], [18, 134], [-4, 112]]), true, 1);
        crayonCloth(p, shirtFront, C.ivory, s, { edge: 1.4, maxRows: 9, hatch: false, seed: `${name}:shf` });

        if (name === 'babbage') {
          const vest = smooth(map([[-18, 82], [24, 82], [18, 152], [-10, 148]]), true, 1);
          crayonCloth(p, vest, wine, s, { edge: 1.4, maxRows: 8, hatch: false, seed: 'babvest' });
        }

        if (collar === 'cravat') {
          // folded cravat / ruffled jabot (refined scale, never cartoon bow-tie)
          const jabot = smooth(
            map([
              [-6, 63],
              [18, 63],
              [23, 86],
              [8, 102],
              [-5, 86],
            ]),
            true,
            1
          );
          crayonCloth(p, jabot, name === 'babbage' ? '#2c2633' : C.ivory, s, {
            edge: 1.35,
            maxRows: 6,
            hatch: false,
            seed: `${name}:jab`,
          });
          if (name !== 'babbage') {
            pencilLine([[2, 72], [13, 78], [4, 86], [14, 92]], shade(linen, -0.35), 1.1);
          }
        } else {
          // necktie
          const tieColor = collar === 'naval' ? '#1c2230' : trim;
          const tiePoly = smooth(
            map([
              [2, 65],
              [16, 65],
              [13, 76],
              [19, 116],
              [11, 130],
              [3, 114],
              [6, 76],
            ]),
            true,
            1
          );
          crayonCloth(p, tiePoly, tieColor, s, { edge: 1.3, maxRows: 7, hatch: false, seed: `${name}:tie` });
          if (collar === 'tweed') {
            for (let i = 0; i < 3; i++) waxLine([[5, 86 + i * 11], [16, 91 + i * 11]], linen, 1.8, 0.1);
          }
        }

        // structured coat/jacket notched lapels
        for (const k of [-1, 1]) {
          const lx = k === -1 ? -24 : 30;
          const lapel = smooth(
            map([
              [lx, 54],
              [lx + k * 15, 76],
              [lx + k * 5, 84],
              [lx + k * 13, 94],
              [11 + k * 6, 136],
              [8 + k * 3, 92],
            ]),
            true,
            1
          );
          crayonCloth(p, lapel, shade(coat, 0.08), s, {
            edge: 1.5,
            maxRows: 7,
            hatch: false,
            seed: `${name}:lap:${k}`,
          });
        }

        if (collar === 'naval') {
          for (const bx of [-4, 18]) {
            for (let i = 0; i < 3; i++) dab(bx, 114 + i * 16, 2.8, brass);
          }
        } else {
          for (let i = 0; i < 3; i++) {
            dab(13, 136 + i * 14, 2.6, collar === 'tweed' ? chestnut : brass);
          }
        }
        if (name === 'babbage') {
          waxLine([[12, 138], [-8, 152], [-30, 132]], brass, 2.4, 0.2);
        }
      } else if (collar === 'knit' || collar === 'hoodie') {
        if (collar === 'hoodie') {
          const hoodRoll = smooth(map([[-36, 56], [-20, 76], [10, 80], [38, 66], [34, 54], [-26, 52]]), true, 1);
          crayonCloth(p, hoodRoll, shade(coat, -0.14), s, {
            edge: 1.6,
            maxRows: 7,
            hatch: false,
            seed: `${name}:hcol`,
          });
          for (const dx of [-5, 13]) {
            waxLine([[dx, 76], [dx + 2, 112]], trim, 2.4, 0.25);
            dab(dx + 2, 113, 1.8, trim);
          }
          // kangaroo pocket stitch
          penLine([[-36, 166], [-20, 138], [26, 138], [42, 166]], highlight, 1.5, 0.18);
        } else {
          // ribbed crewneck collar
          embroiderLine(p, smooth(map([[-26, 57], [4, 73], [30, 57]]), false, 1), shade(coat, -0.2), 8, s, highlight);
          if (name === 'kid') {
            for (let i = 0; i < 3; i++) {
              waxLine([[-48, 94 + i * 15], [48, 97 + i * 15]], i === 1 ? C.ivory : trim, 4.6, 0.18);
            }
          }
        }
      }

      // waist sash or belt for robes, tunics, and historical dresses (never on suits or sweaters)
      if (!formal && collar !== 'knit' && collar !== 'hoodie') {
        const beltY = collar === 'bertha' || collar === 'edwardian' ? 135 : 141;
        waxLine([[-50, beltY + 3], [6, beltY + 7], [52, beltY + 1]], shade(coat, -0.36), 6, 0.16);
        embroiderLine(
          p,
          smooth(map([[-50, beltY], [5, beltY + 4], [52, beltY - 2]]), false, 1),
          collar === 'edwardian' ? shade(coat, -0.22) : trim,
          6.5,
          s
        );
        if (collar === 'medieval' || collar === 'edwardian') {
          const bkl = ellipse(...at(16, beltY + 2), 6.5 * s, 5.5 * s, 12);
          p.scribble(bkl, { color: brass, w: Math.max(1.3, 2 * s), p: 0.94, maxRows: 4 });
          p.outline(bkl, { ink: shade(brass, -0.5), w: clamp(1.2 * s, 0.75, 1.8), p: 0.85 });
        }
      }
    });
  });

  // ---------------------------------------------------------------- sculpted 3/4 head, hair, face, hats, and glasses
  p.bind(rig.rigid(head), () => {
    const drawCoil = (a: number, b: number, r: number, col = hair) => {
      const cPoly = ellipse(...at(a, b), r * s, r * 0.94 * s, 14);
      p.scribble(cPoly, {
        color: col,
        w: Math.max(1.8, r * 0.42 * s),
        p: 0.9,
        angle: a * 3,
        gap: 0.5,
        maxRows: 6,
      });
      pencilLine(
        [
          [a - r * 0.52, b + r * 0.15],
          [a - r * 0.08, b - r * 0.46],
          [a + r * 0.5, b - r * 0.05],
        ],
        mix(col, linen, 0.28),
        1.7
      );
      p.pen(
        arc(...at(a, b), r * 0.92 * s, r * 0.88 * s, 0.4, Math.PI * 1.55, 8),
        { ink: hairInkOf(col), w: clamp(1.35 * s, 0.8, 2.0), p: 0.72, dots: false }
      );
    };

    // 1. back hair / headscarf / braid / bun behind cranium
    if (style === 'braid') {
      for (let i = 0; i < 8; i++) {
        drawCoil(-50 - i * 1.4, -2 + i * 16.5, 14.5 - i * 0.55);
        if (i === 6) waxLine([[-65, 96], [-53, 98]], brass, 3.6, 0.1);
      }
    }
    if (style === 'bun') {
      const bunPoly = ellipse(...at(-44, -44), 26 * s, 24 * s, 18);
      crayonHair(p, bunPoly, hair, s, { edge: 1.85, maxRows: 11, seed: `${name}:bun` });
      waxLine([[-58, -32], [-30, -54]], trim === linen ? brass : trim, 2.8, 0.15);
    }
    if (style === 'afro') {
      const afroBack = ellipse(...at(-8, -12), 74 * s, 68 * s, 24);
      crayonHair(p, afroBack, hair, s, { edge: 1.6, maxRows: 16, seed: `${name}:afro` });
      for (let i = 0; i < 13; i++) {
        const ang = 1.05 + i * 0.37;
        drawCoil(-9 + Math.cos(ang) * 68, -12 + Math.sin(ang) * 60, 17, i % 3 === 0 ? shade(hair, 0.08) : hair);
      }
    } else if (style === 'waves' || style === 'wig' || style === 'rolls') {
      const backMass = smooth(
        map([
          [-56, -42],
          [-20, -68],
          [34, -56],
          [52, 18],
          [38, 48],
          [-58, 52],
          [-68, 4],
        ]),
        true,
        2
      );
      crayonHair(p, backMass, hair, s, { edge: 1.85, maxRows: 15, seed: `${name}:bhair` });
    } else if (hat === 'scarf') {
      const scarfBack = smooth(
        map([
          [-62, -36],
          [-16, -69],
          [42, -52],
          [56, 12],
          [42, 60],
          [-44, 66],
          [-66, 18],
        ]),
        true,
        2
      );
      crayonCloth(p, scarfBack, trim, s, { edge: 1.9, maxRows: 14, seed: `${name}:scfb` });
    } else if (style === 'bob') {
      const bobBack = smooth(
        map([
          [-66, 48],
          [-58, -58],
          [46, -60],
          [56, 44],
          [34, 36],
          [2, 24],
          [-38, 38],
        ]),
        true,
        1
      );
      crayonHair(p, bobBack, hair, s, { edge: 1.9, maxRows: 15, seed: `${name}:bob` });
    }

    // 2. clean 3/4 cranium, cheekbone & jaw silhouette (single 3/4 nose, NO double-nose spike!)
    const jawY = child ? 44 : beard ? 54 : 48;
    const facePoly = smooth(
      map([
        [-50, -38],
        [-18, -62],
        [26, -56],
        [47, -34],
        [49, -10], // subtle far brow-to-socket dip
        [54, 12], // warm 3/4 far cheekbone
        [46, 33],
        [24, jawY], // tapered chin
        [-4, jawY - 1],
        [-35, 34], // near jaw angle
        [-51, 5],
      ]),
      true,
      2
    );
    crayonSkin(p, facePoly, skin, s, { edge: 1.95, angle: 38, maxRows: 17, seed: `${name}:face` });

    // warm rosy crayon cheek blushes inside face clip (kept clear of whiskers)
    p.clip(facePoly, () => {
      if (beard !== 'whiskers') {
        p.scribble(ellipse(...at(-6, 16), 11 * s, 6.5 * s, 12), {
          color: C.coral,
          w: Math.max(1.6, 2.8 * s),
          p: 0.48,
          alpha: 0.44,
          angle: 18,
          maxRows: 6,
        });
      }
      p.scribble(ellipse(...at(43, 14), 7.5 * s, 5.5 * s, 10), {
        color: C.coral,
        w: Math.max(1.4, 2.4 * s),
        p: 0.42,
        alpha: 0.36,
        angle: 18,
        maxRows: 5,
      });
    });

    // sculpted ear & era earrings (hidden when covered by headscarf/hood/wig)
    if (hat !== 'scarf' && hat !== 'hood') {
      const earPoly = ellipse(...at(-43, 8), 11.5 * s, 14.5 * s, 14);
      crayonSkin(p, earPoly, shade(skin, -0.06), s, { edge: 1.7, maxRows: 7, shadow: false, seed: `${name}:ear` });
      penLine([[-46, 3], [-41, 7], [-44, 14]], skinInk, 1.2, 0.1);
      if (['ahmes', 'student', 'girl'].includes(name)) {
        p.compass(...at(-44, 24), 4.6 * s, { ink: brass, w: clamp(2.0 * s, 1.1, 3.0), tool: 'pen' });
      } else if (['scribe', 'apprentice'].includes(name)) {
        const spool = ellipse(...at(-44, 22), 5.2 * s, 5.2 * s, 12);
        p.scribble(spool, { color: '#248774', w: Math.max(1.4, 2.2 * s), p: 0.94, maxRows: 5 });
        p.outline(spool, { ink: shade('#248774', -0.5), w: clamp(1.2 * s, 0.75, 1.8), p: 0.85 });
      } else if (name === 'ada') {
        dab(-44, 23, 2.8, C.ivory);
      }
    }

    // Brahmagupta's subtle tilaka forehead mark
    if (name === 'brahmagupta') {
      waxLine([[22, -25], [22, -18]], '#d9482b', 2.8, 0.08);
    }

    // 3. front hair / fringe / bald scholar temples (arched cleanly ABOVE eyebrows!)
    if (style === 'bald') {
      // natural combed temple locks instead of snowball circles
      const templeFringe = smooth(
        map([
          [-52, 4],
          [-56, -24],
          [-42, -44],
          [-26, -34],
          [-32, -8],
          [-36, 8],
        ]),
        true,
        2
      );
      crayonHair(p, templeFringe, hair, s, { edge: 1.75, maxRows: 9, seed: `${name}:bald` });
      pencilLine([[6, -48], [26, -45]], mix(skin, C.ivory, 0.45), 2.4);
      if (name === 'archimedes' || name === 'euclid') {
        pencilLine([[8, -28], [31, -26]], shade(skin, -0.22), 1.3);
      }
    } else if (hat !== 'scarf' && hat !== 'hood' && hat !== 'turban') {
      const hairCap = smooth(
        map([
          [-51, 4],
          [-62, -38],
          [-32, -67],
          [16, -67],
          [46, -50],
          [52, -25],
          [32, -32], // stays high above far brow (b = -14)
          [16, -40],
          [-6, -29],
          [-28, -26],
          [-34, 4],
        ]),
        true,
        2
      );
      crayonHair(p, hairCap, hair, s, { edge: 1.9, angle: 32, maxRows: 14, seed: `${name}:fhair` });

      if (style === 'curls' || style === 'afro') {
        for (let i = 0; i < 6; i++) {
          drawCoil(-40 + i * 15, -36 - 10 * Math.sin(i * 0.55), 11.5);
        }
      } else if (style === 'wig') {
        // 18th-c. powdered horizontal side rolls
        for (let i = 0; i < 3; i++) {
          drawCoil(-44 - i * 2, -6 + i * 16, 11.5, silver);
        }
      } else if (style === 'rolls') {
        // Ada's Victorian side ringlets & braided pearl diadem
        for (let i = 0; i < 3; i++) {
          drawCoil(-42 - i * 2, -2 + i * 15, 10.5);
        }
        for (let i = 0; i < 8; i++) {
          dab(-38 + i * 9.5, -42 - 14 * Math.sin((i / 7) * Math.PI), 2.6, i % 2 === 0 ? C.ivory : trim);
        }
      } else if (style === 'waves') {
        for (let i = 0; i < 3; i++) {
          drawCoil(-44 - i * 2.5, 0 + i * 16, 11);
        }
      } else if (style === 'bob' && name === 'ahmes') {
        // vertical ebonized Egyptian wig pleats
        for (let i = 0; i < 5; i++) {
          penLine([[-54 + i * 4.5, -24], [-58 + i * 4.5, 42]], shade(hair, 0.25), 1.3, 0.08);
        }
      }

      if (style === 'knot' && hat !== 'guan') {
        const knotPoly = ellipse(...at(-12, -70), 20 * s, 18 * s, 16);
        crayonHair(p, knotPoly, hair, s, { edge: 1.8, maxRows: 9, seed: `${name}:knot` });
        waxLine([[-30, -56], [8, -58]], name === 'brahmagupta' ? brass : wine, 5.5, 0.15);
      }

      // lively hand-drawn flyaway pencil wisps at crown/parting
      if (style === 'part' || style === 'crop' || style === 'waves') {
        pencilLine([[8, -64], [20, -73], [30, -64]], hairInk, 1.3);
      }
    }

    // 4. expressive 3/4 nose (single clean nose bridge + tip + warm underside shadow)
    p.scribble(ellipse(...at(26, 13), 5.5 * s, 3.5 * s, 10), {
      color: shade(skin, -0.22),
      w: Math.max(1.2, 2 * s),
      p: 0.5,
      alpha: 0.55,
      maxRows: 4,
    });
    penLine([[23, -1], [30, 10], [23, 14]], skinInk, 1.85, 0.12);
    dab(28, 8.5, 1.3, mix(skin, C.ivory, 0.45), 0.7);

    // 5. facial hair (textured multi-tone crayon + directional strand hatching, no snowball circles!)
    if (beard === 'full' || beard === 'curled' || beard === 'short') {
      const endY = beard === 'short' ? 58 : beard === 'curled' ? 88 : 80;
      const beardPoly = smooth(
        map([
          [-34, 10],
          [-10, 30],
          [16, 33],
          [40, 31],
          [50, 18],
          [48, 50],
          [28, endY],
          [2, endY + 2],
          [-28, 52],
          [-38, 28],
        ]),
        true,
        2
      );
      crayonHair(p, beardPoly, hair, s, { edge: 1.85, angle: 84, maxRows: 14, seed: `${name}:brd` });
      if (beard === 'curled') {
        // tiered Mesopotamian rectangular ringlets inside beard
        p.clip(beardPoly, () => {
          for (const ty of [52, 68]) {
            penLine([[-24, ty], [40, ty]], hairInk, 1.35, 0.15);
          }
          for (let i = -2; i <= 3; i++) {
            penLine([[i * 11, 36], [i * 11, endY]], hairInk, 1.2, 0.15);
          }
        });
      }
    } else if (beard === 'whiskers') {
      // Babbage's neat silver mutton-chop sideburns hugging the jaw
      const chop = smooth(map([[-36, -6], [-22, 2], [-14, 30], [-34, 28]]), true, 2);
      crayonHair(p, chop, hair, s, { edge: 1.6, maxRows: 8, seed: 'babchop' });
    } else if (beard === 'goatee') {
      const gtLen = name === 'liuhui' ? 76 : 62;
      const gtPoly = smooth(map([[14, 41], [32, 42], [23, gtLen]]), true, 1);
      crayonHair(p, gtPoly, hair, s, { edge: 1.5, maxRows: 7, seed: `${name}:gt` });
    }

    // 6. varied expressive mouth & moustache
    const mood = model.mood ?? 'smile';
    const mouthInk = mix(skinInk, '#2d151a', 0.58);
    if (mood === 'grin') {
      penLine([[12, 25], [24, 33], [36, 25]], mouthInk, 2.15, 0.12);
      penLine([[10, 23.5], [13, 26.5]], mouthInk, 1.35, 0.1);
      waxLine([[17, 34], [30, 34]], mix(skin, C.coral, 0.42), 2.5, 0.1);
    } else if (mood === 'curious') {
      penLine([[16, 27.5], [24, 31], [32, 27]], mouthInk, 2.05, 0.1);
      waxLine([[19, 32.5], [28, 32.5]], mix(skin, C.coral, 0.35), 2.2, 0.1);
    } else if (mood === 'focus') {
      penLine([[15, 28.5], [25, 30.2], [34, 27.8]], mouthInk, 2.0, 0.1);
      waxLine([[18, 33], [29, 33]], shade(skin, -0.2), 2.0, 0.1);
    } else {
      penLine([[13, 26.5], [24, 32], [35, 26]], mouthInk, 2.1, 0.12);
      waxLine([[18, 33.5], [29, 33.5]], mix(skin, C.coral, 0.38), 2.2, 0.1);
    }

    if (beard && beard !== 'whiskers') {
      const moust = smooth(
        map([
          [4, 25],
          [16, 19],
          [24, 21],
          [32, 19],
          [43, 25],
          [32, 25],
          [24, 24],
          [15, 25],
        ]),
        true,
        1
      );
      crayonHair(p, moust, hair, s, { edge: 1.4, maxRows: 6, seed: `${name}:mst` });
    }

    // 7. character-specific eyebrows (bushy, arched, focused, gentle)
    const browCol = style === 'bald' && hair === silver ? shade(silver, -0.35) : shade(hair, -0.25);
    const bKind = model.brows ?? 'gentle';
    for (const [bx, sx] of [
      [4, 1.0],
      [39, 0.84],
    ] as const) {
      const lift = bKind === 'arched' ? -2.2 : bKind === 'focused' ? 1.2 : 0;
      const tilt = bKind === 'focused' ? 2.2 : 0;
      const bw = (bKind === 'bushy' ? 5.2 : 3.2) * sx;
      waxLine(
        [
          [bx - 9 * sx, -13 + lift - tilt * 0.4],
          [bx - 1 * sx, -17 + lift],
          [bx + 7 * sx, -14 + lift + tilt],
        ],
        browCol,
        bw,
        0.15
      );
      if (bKind === 'bushy') {
        pencilLine([[bx - 8 * sx, -15], [bx + 6 * sx, -16]], mix(browCol, C.ivory, 0.3), 1.4);
      }
    }

    // 8. era headwear & crowns (seated comfortably above the brow ridge!)
    if (hat === 'guan') {
      // Han/Wei scholar black gauze guan cap with horizontal jade/gold hairpin
      const guanPoly = smooth(
        map([
          [-26, -54],
          [-24, -92],
          [0, -100],
          [22, -90],
          [24, -54],
        ]),
        true,
        1
      );
      crayonCloth(p, guanPoly, '#252636', s, { edge: 1.8, maxRows: 9, hatch: false, seed: 'guan' });
      waxLine([[-42, -74], [38, -77]], brass, 3.2, 0.08);
      dab(-43, -74, 3.0, jade);
    } else if (hat === 'turban') {
      const tCol = name === 'astronomer' ? linen : mix(jade, linen, 0.18);
      const tFold = name === 'astronomer' ? '#d7b27d' : shade(tCol, -0.22);
      const turbanPoly = smooth(
        map([
          [-64, -30],
          [-70, -58],
          [-38, -86],
          [20, -88],
          [56, -64],
          [54, -32],
          [16, -38],
          [-24, -36],
        ]),
        true,
        2
      );
      crayonCloth(p, turbanPoly, tCol, s, { edge: 2.0, angle: -18, maxRows: 14, seed: `${name}:trb` });
      p.clip(turbanPoly, () => {
        for (let i = 0; i < 3; i++) {
          waxLine([[-64, -38 - i * 13], [-12, -52 - i * 12], [52, -40 - i * 11]], tFold, 4.5, 0.2);
          penLine([[-62, -36 - i * 13], [-12, -50 - i * 12], [50, -38 - i * 11]], clothInkOf(tCol), 1.2, 0.15);
        }
      });
      dab(14, -46, 4.2, brass);
    } else if (hat === 'feathers') {
      // Classic Maya quetzal feather panache behind jade headband
      const plumes = ['#177e69', '#2ca58d', '#3e8f53', '#1d6b5e', '#49a078'];
      for (let i = 0; i < 5; i++) {
        const tipX = -124 + i * 24;
        const tipY = -66 - i * 13;
        const plume = smooth(
          map([
            [-24, -44],
            [lerp(-24, tipX, 0.52) - 8, lerp(-44, tipY, 0.52) - 16],
            [tipX, tipY],
            [lerp(-24, tipX, 0.55) + 8, lerp(-44, tipY, 0.55) + 12],
          ]),
          true,
          2
        );
        crayonCloth(p, plume, plumes[i], s, { edge: 1.55, maxRows: 8, hatch: false, seed: `plm${i}` });
        pencilLine([[-24, -44], [tipX, tipY]], brass, 1.5);
      }
    }
    if (hat === 'band' || hat === 'feathers') {
      const bandCol = name === 'scholar' ? linen : trim;
      const bandPoly = smooth(map([[-55, -28], [-6, -34], [49, -28], [48, -42], [-6, -48], [-56, -42]]), true, 1);
      crayonCloth(p, bandPoly, bandCol, s, { edge: 1.65, maxRows: 7, hatch: false, seed: `${name}:hband` });
      for (let i = 0; i < 6; i++) {
        dab(-42 + i * 16, -36 - Math.sin((i / 5) * Math.PI) * 3, 2.8, i % 2 === 0 ? brass : hat === 'feathers' ? '#25967f' : wine);
      }
    }
    if (hat === 'cap' || hat === 'hood') {
      const capCol = hat === 'hood' ? wine : '#9e2f38';
      const capPoly = smooth(
        map([
          [-56, 2],
          [-72, -36],
          [-44, -76],
          [24, -82],
          [58, -50],
          [50, -30],
          [12, -36],
          [-32, -28],
        ]),
        true,
        2
      );
      crayonCloth(p, capPoly, capCol, s, { edge: 1.95, maxRows: 13, seed: `${name}:cap` });
      embroiderLine(p, smooth(map([[-54, -26], [-4, -36], [50, -32]]), false, 1), shade(capCol, 0.22), 5.5, s, brass);
    }
    if (hat === 'tricorn' || hat === 'naval') {
      const crown = smooth(map([[-48, -36], [-38, -74], [36, -74], [46, -36]]), true, 1);
      crayonCloth(p, crown, navy, s, { edge: 1.8, maxRows: 9, hatch: false, seed: `${name}:tcrown` });
      const brim = smooth(
        map([
          [-80, -60],
          [-26, -72],
          [4, hat === 'tricorn' ? -34 : -46],
          [42, -70],
          [78, -56],
          [52, -28],
          [-48, -26],
        ]),
        true,
        1
      );
      crayonCloth(p, brim, '#1d2438', s, { edge: 1.9, maxRows: 10, hatch: false, seed: `${name}:tbrim` });
      embroiderLine(p, smooth(map([[-74, -58], [4, hat === 'tricorn' ? -36 : -47], [72, -54]]), false, 1), brass, 3.2, s);
      dab(hat === 'naval' ? 10 : 24, -49, 4.6, brass);
    }
    if (hat === 'scarf') {
      // draped headscarf framing face cleanly without covering brows
      const wrapBand = smooth(
        map([
          [-50, -38],
          [-8, -66],
          [44, -50],
          [52, -24],
          [24, -34],
          [-22, -32],
          [-38, 12],
          [-34, 44],
          [36, 48],
          [46, 36],
          [44, 58],
          [-46, 62],
          [-58, 18],
        ]),
        true,
        1
      );
      crayonCloth(p, wrapBand, trim, s, { edge: 1.85, maxRows: 13, seed: `${name}:scff` });
      embroiderLine(p, smooth(map([[-34, -34], [6, -42], [44, -30]]), false, 1), brass, 2.8, s);
    }
  });

  // ---------------------------------------------------------------- soulful 3/4 eyes + blink + refined spectacles
  p.bind(rig.rigid(eyes), () => {
    drawCraftedEye(p, ...at(4, 1), 4.6 * s, 6.2 * s, side, s, {
      iris: model.iris,
      lashes: model.lashes,
      skin,
    });
    drawCraftedEye(p, ...at(39, 0.5), 3.9 * s, 5.8 * s, side, s, {
      iris: model.iris,
      lashes: model.lashes,
      skin,
    });
  });

  if (model.glasses) {
    p.bind(rig.rigid(head), () => {
      const frameInk = model.glasses === 'retro' ? '#4a3328' : '#262230';
      const fw = model.glasses === 'pince' ? 1.5 : model.glasses === 'retro' ? 2.4 : 1.85;
      for (const [gx, rx, ry] of [
        [4, 14.5, 13.5],
        [39, 12.5, 13.0],
      ] as const) {
        const lens =
          model.glasses === 'retro'
            ? smooth(
                map([
                  [gx - rx, -ry * 0.82 + 1],
                  [gx + rx, -ry * 0.82 + 1],
                  [gx + rx * 0.92, ry * 0.88 + 1],
                  [gx - rx * 0.92, ry * 0.88 + 1],
                ]),
                true,
                1
              )
            : ellipse(...at(gx, 1.5), rx * s, ry * s, 20);
        p.scribble(lens, {
          color: '#cde8e5',
          w: Math.max(1.6, 3 * s),
          p: 0.25,
          alpha: 0.22,
          angle: -35,
          maxRows: 5,
        });
        // crisp diagonal glass specular gleam
        p.gel(map([[gx - rx * 0.45, -ry * 0.42], [gx - rx * 0.1, -ry * 0.65]]), C.ivory, {
          w: clamp(1.5 * s, 0.8, 2.2),
          p: 0.9,
          alpha: 0.82,
          hand: 0.1,
        });
        p.outline(lens, { ink: frameInk, w: clamp(fw * s, 1.0, 3.2), p: 0.9, hand: 0.14, dots: false });
      }
      // nose bridge & temple arm (or pince-nez cord for Cantor)
      penLine([[18.5, -1], [23, -3], [26.5, -1]], frameInk, fw * 0.9, 0.08);
      if (model.glasses === 'pince') {
        penLine([[-10, 3], [-16, 26], [-12, 54]], '#2e2938', 1.05, 0.2);
      } else {
        penLine([[-39, -2], [-10.5, 0]], frameInk, fw * 0.85, 0.08);
      }
    });
  }

  // ---------------------------------------------------------------- near (supporting) arm & historical companion props
  // st1 in Alexandria reads a papyrus scroll (no anachronistic codex!), while Fibonacci/card/standing writers hold tablet/codex
  const holdsTabletOrCodex =
    name === 'fibonacci' ||
    action === 'card' ||
    (writing && !seat && name !== 'teacher');

  p.bind(rig.rigid(torso), () => {
    const [u, v]: Pt = holdsTabletOrCodex
      ? [-8, 148]
      : action === 'read'
        ? [28, 128]
        : action === 'scope'
          ? [60, 56]
          : action === 'mug'
            ? [74, 118]
            : action === 'type'
              ? [94, 134]
              : seat
                ? [34, 158]
                : [-22, 178];

    const elbowPt: Pt = !holdsTabletOrCodex && !seat && action !== 'read' && action !== 'scope' && action !== 'mug' && action !== 'type'
      ? [-46, 150]
      : [-48, 150];
    const nearArmCurve = smooth(
      map([
        [-40, 79],
        [-60, 126],
        elbowPt,
        [u, v],
      ]),
      false,
      2
    );
    const nearWidths = nearArmCurve.map((_, i) => lerp(40, 21, i / Math.max(1, nearArmCurve.length - 1)) * s);
    // the sleeve starts from a rounded shoulder, not from the square end of a strip
    const nearPoly = thicken(nearArmCurve, nearWidths);
    const [s0, s1] = [nearArmCurve[0], nearArmCurve[1]];
    const along = Math.atan2(s0[1] - s1[1], s0[0] - s1[0]);
    const half = nearWidths[0] / 2;
    const r0 = nearPoly[nearPoly.length - 1];
    const from = Math.atan2(r0[1] - s0[1], r0[0] - s0[0]);
    const sweep = Math.sign(Math.sin(along - from)) || 1;
    for (let k = 1; k < 8; k++) {
      const a = from + (sweep * Math.PI * k) / 8;
      const out = Math.cos(a - along) * half;
      const across = Math.sin(a - along) * half;
      nearPoly.push([
        s0[0] + Math.cos(along) * out * 0.72 - Math.sin(along) * across,
        s0[1] + Math.sin(along) * out * 0.72 + Math.cos(along) * across,
      ]);
    }

    if (bareArms) {
      crayonSkin(p, nearPoly, shade(skin, -0.04), s, { edge: 1.9, maxRows: 13, seed: `${name}:narm` });
    } else {
      crayonCloth(p, nearPoly, shade(sleeve, -0.04), s, { edge: 2.0, maxRows: 13, seed: `${name}:narm` });
      // cuff at wrist of clothed supporting arm
      const cu0 = lerpPt(elbowPt, [u, v], 0.74);
      const cuffCol =
        collar === 'cavalier' || collar === 'cravat' || collar === 'bertha' || collar === 'edwardian' || formal
          ? linen
          : collar === 'knit' || collar === 'hoodie'
            ? shade(coat, -0.18)
            : trim;
      const nCuff = smooth(thicken(map([cu0, [u, v]]), [25 * s, 22 * s]), true, 1);
      crayonCloth(p, nCuff, cuffCol, s, { edge: 1.55, maxRows: 6, hatch: false, seed: `${name}:ncuff` });
    }

    if (holdsTabletOrCodex) {
      let edgeX = 50;
      let edgeY0 = 128;
      let edgeStep = 8.2;
      let thumbY = 142;

      if (action === 'card') {
        // Ada's ivory Analytical Engine punched card with chamfered corner & clean punch matrix
        const cardPoly = map([
          [-22, 100],
          [38, 108],
          [48, 118],
          [54, 172],
          [-16, 164],
        ]);
        crayonCloth(p, cardPoly, C.ivory, s, { edge: 1.7, maxRows: 10, hatch: false, ink: '#6e5239', seed: 'adacard' });
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 5; c++) {
            if ((r * 3 + c) % 2 === 0) dab(-8 + c * 10.5 + r * 1.2, 114 + r * 12 + c * 1.5, 2.0, '#2a2433');
          }
        }
        edgeX = 51;
        edgeY0 = 130;
      } else if (name === 'student') {
        // Indian palm-leaf ola manuscript bundle tied with red cord
        const ola = map([
          [-24, 120],
          [52, 112],
          [55, 138],
          [-21, 146],
        ]);
        crayonCloth(p, ola, '#e5c98f', s, { edge: 1.6, maxRows: 7, hatch: false, ink: '#6c4928', seed: 'ola' });
        penLine([[-14, 128], [44, 122]], '#7a5230', 1.1);
        penLine([[-13, 136], [40, 130]], '#7a5230', 1.0);
        penLine([[14, 116], [16, 142]], wine, 1.8);
        edgeX = 53;
        edgeY0 = 117;
        edgeStep = 5.8;
        thumbY = 136;
      } else if (name === 'astronomer') {
        // Abbasid brass astrolabe held by astronomer
        const astroDisc = ellipse(...at(20, 128), 24 * s, 24 * s, 20);
        crayonCloth(p, astroDisc, brass, s, { edge: 1.8, maxRows: 9, hatch: false, ink: '#6e471f', seed: 'astrolabe' });
        p.compass(...at(20, 128), 17 * s, { ink: '#6e471f', w: clamp(1.3 * s, 0.8, 2.0), tool: 'liner' });
        penLine([[4, 136], [36, 120]], '#5c3818', 1.6);
        p.compass(...at(20, 100), 4.5 * s, { ink: '#6e471f', w: clamp(1.4 * s, 0.8, 2.0), tool: 'pen' });
        edgeX = 43;
        edgeY0 = 120;
        edgeStep = 6.2;
        thumbY = 136;
      } else if (name === 'girl') {
        // Babylonian cushioned clay tablet
        const tab = smooth(map([[-18, 108], [38, 114], [42, 162], [-14, 156]]), true, 1);
        crayonCloth(p, tab, '#d59d6a', s, { edge: 1.7, maxRows: 9, hatch: false, ink: '#6e4427', seed: 'babtab' });
        for (let r = 0; r < 3; r++) penLine([[-6, 122 + r * 11], [30, 126 + r * 11]], '#6e4427', 1.2);
        edgeX = 40;
        edgeY0 = 124;
        edgeStep = 7.4;
      } else {
        // Fibonacci's Liber Abaci codex or Turing's clipboard notebook with visible page block
        const pageEdge = map([
          [-18, 96],
          [49, 106],
          [57, 170],
          [53, 174],
          [45, 110],
          [-22, 100],
        ]);
        crayonCloth(p, pageEdge, C.ivory, s, { edge: 1.35, maxRows: 5, hatch: false, ink: '#78624a', seed: `${name}:pg` });
        const codex = map([
          [-22, 100],
          [46, 110],
          [55, 174],
          [-15, 164],
        ]);
        const coverCol = name === 'turing' ? '#8c6947' : chestnut;
        crayonCloth(p, codex, coverCol, s, { edge: 1.8, maxRows: 10, hatch: false, seed: `${name}:bk` });
        waxLine([[-19, 102], [-12, 162]], shade(coverCol, -0.35), 4.5, 0.1);
        if (name === 'turing') {
          // metal spring clip at top of Turing's clipboard + pinned white note sheet
          const sheet = map([[-11, 109], [40, 117], [47, 165], [-5, 157]]);
          crayonCloth(p, sheet, C.ivory, s, { edge: 1.25, maxRows: 7, hatch: false, ink: '#6d6255', seed: 'turpad' });
          waxLine([[6, 106], [24, 109]], '#8e98a4', 4.4, 0.06);
          for (let i = 0; i < 3; i++) penLine([[-2, 122 + i * 12], [35, 128 + i * 12]], navy, 1.3);
        } else {
          for (let i = 0; i < 3; i++) {
            waxLine([[-6, 116 + i * 14], [36, 122 + i * 14]], i === 0 && name === 'fibonacci' ? brass : linen, i === 0 ? 3.2 : 1.8, 0.12);
          }
        }
        edgeX = 52;
        edgeY0 = 128;
      }

      // opposable thumb hooking over the inner spine/margin + four sculpted curved fingers wrapping the outer fore-edge
      const thumbPoly = smooth(
        thicken(map([[-21, thumbY + 6], [-14, thumbY - 3], [-5, thumbY - 1]]), [11 * s, 9.5 * s, 7.6 * s]),
        true,
        1
      );
      crayonSkin(p, thumbPoly, skin, s, { edge: 1.5, maxRows: 6, shadow: false, seed: `${name}:nthm` });
      for (let i = 0; i < 4; i++) {
        const fy = edgeY0 + i * edgeStep;
        const fx = edgeX + i * 0.8;
        const tipPoly = smooth(
          thicken(map([[fx + 4.2, fy + 1.5], [fx - 4.8, fy - 0.5]]), [(8.2 - i * 0.45) * s, (7.4 - i * 0.4) * s]),
          true,
          1
        );
        crayonSkin(p, tipPoly, i >= 2 ? shade(skin, -0.06) : skin, s, {
          edge: 1.45,
          maxRows: 5,
          shadow: false,
          seed: `${name}:nfg:${i}`,
        });
      }
    } else {
      const nearDir = Math.atan2(v - elbowPt[1], (u - elbowPt[0]) * side);
      const nearPose: HandPose = action === 'type' ? 'open' : action === 'read' || action === 'scope' || action === 'mug' ? 'grip' : 'rest';
      drawCraftedHand(p, at(u, v), nearDir, (child ? 13.8 : 15.2) * s, skin, nearPose, side, s);
    }
  });

  // ---------------------------------------------------------------- active hand & historically authentic mathematical instruments
  p.bind(rig.rigid(wrist), () => {
    const handDir = Math.atan2(hy - ey, (hx - ex) * side);
    const handPose: HandPose =
      writing || action === 'chalk'
        ? 'pinch'
        : action === 'point'
          ? 'point'
          : action === 'listen' || action === 'type' || action === 'prism'
            ? 'open'
            : 'grip';

    const toolAt = (dx: number, dy: number): Pt => at(hx + dx, hy + dy);
    const toolMap = (pts: Pt[]): Pt[] => pts.map(([dx, dy]) => toolAt(dx, dy));

    const drawHeldInstrument = () => {
      if (action === 'reed') {
        // cut river-reed stylus or Egyptian rush pen
        p.wax(toolMap([[-18, -48], [22, 48]]), '#c99346', { w: 4.8 * s, p: 0.94, hand: 0.12 });
        p.liner(toolMap([[-18, -48], [22, 48]]), '#68441e', { w: clamp(1.4 * s, 0.8, 2.2), p: 0.82 });
        p.liner(toolMap([[18, 39], [25, 53]]), '#241b24', { w: clamp(2.0 * s, 1.0, 3.0), p: 0.92 });
      } else if (action === 'brush') {
        // bamboo/lacquer calligraphy or Maya codex hair brush with tapered ink tip
        p.wax(toolMap([[-16, -54], [18, 36]]), name === 'scribe' ? '#9e472a' : '#b88846', {
          w: 4.6 * s,
          p: 0.94,
          hand: 0.1,
        });
        p.liner(toolMap([[-16, -54], [18, 36]]), '#5a3a1e', { w: clamp(1.3 * s, 0.8, 2.0), p: 0.8 });
        const tip = smooth(toolMap([[15, 31], [23, 39], [26, 56], [17, 45]]), true, 1);
        p.scribble(tip, { color: name === 'scribe' ? '#1c6d7a' : '#221d28', w: Math.max(1.3, 2 * s), p: 0.95, maxRows: 5 });
      } else if (action === 'quill' || action === 'card') {
        // goose-quill pen angled forward away from face so feather vane never crosses cheek!
        const shaft: Pt[] = [
          [16, -74],
          [4, -22],
          [-6, 42],
        ];
        const vane = smooth(
          toolMap([
            [2, -16],
            [24, -44],
            [30, -84],
            [14, -76],
            [-2, -42],
          ]),
          true,
          1
        );
        crayonCloth(p, vane, C.ivory, s, { edge: 1.35, maxRows: 8, hatch: false, ink: '#8b735c', seed: `${name}:ql` });
        p.liner(spline(toolMap(shaft), 3), '#5e4633', { w: clamp(1.7 * s, 0.95, 2.6), p: 0.88 });
        p.liner(toolMap([[-5, 34], [-8, 48]]), '#1e1926', { w: clamp(1.8 * s, 1.0, 2.6), p: 0.94 });
      } else if (action === 'write') {
        // fountain pen / iron stylus / qalam suited to era
        const bodyCol = name === 'turing' ? '#24354f' : name === 'cantor' ? '#4f2c28' : '#8b5a2e';
        p.wax(toolMap([[-18, -48], [18, 42]]), bodyCol, { w: 4.8 * s, p: 0.95, hand: 0.1 });
        p.liner(toolMap([[-18, -48], [18, 42]]), shade(bodyCol, -0.5), { w: clamp(1.3 * s, 0.8, 2.0), p: 0.84 });
        p.wax(toolMap([[16, 36], [22, 50]]), brass, { w: 2.6 * s, p: 0.95, hand: 0.05 });
      } else if (action === 'chalk') {
        // white blackboard chalk stick extending cleanly from Noether's pinch toward board
        p.wax(toolMap([[4, -4], [38, -28]]), C.ivory, { w: 6.5 * s, p: 0.98, hand: 0.08 });
        p.outline(thicken(toolMap([[4, -4], [38, -28]]), [6.5 * s, 5.8 * s]), {
          ink: '#8c8376',
          w: clamp(1.1 * s, 0.7, 1.7),
          p: 0.65,
        });
      } else if (action === 'point' && name === 'mandelbrot') {
        // Mandelbrot's slender wooden lecture pointer with rubber/brass tip
        p.wax(toolMap([[14, -8], [86, -118]]), '#7c482b', { w: 4.4 * s, p: 0.95, hand: 0.08 });
        p.liner(toolMap([[14, -8], [86, -118]]), '#432515', { w: clamp(1.3 * s, 0.8, 2.0), p: 0.84 });
        p.dot(...toolAt(87, -120), Math.max(1.2, 2.5 * s), C.ivory, 0.95);
      } else if (action === 'read') {
        if (name === 'st1') {
          // Ancient Alexandrian rolled papyrus scroll gripped cleanly along its inner margin
          const sheet = smooth(toolMap([[2, -58], [62, -66], [66, 16], [6, 24]]), true, 1);
          crayonCloth(p, sheet, '#f6e7c1', s, { edge: 1.55, maxRows: 10, hatch: false, ink: '#7a5937', seed: 'papyrus' });
          for (let j = 0; j < 5; j++) {
            p.pen(toolMap([[17, -44 + j * 11], [52 - (j % 2) * 7, -49 + j * 11]]), {
              ink: '#634329',
              w: clamp(1.3 * s, 0.8, 1.9),
              p: 0.72,
              dots: false,
            });
          }
          p.wax(toolMap([[-2, -58], [67, -67]]), '#b57b3d', { w: 6.2 * s, p: 0.94, hand: 0.12 });
          p.wax(toolMap([[2, 24], [70, 16]]), '#b57b3d', { w: 5.5 * s, p: 0.94, hand: 0.12 });
        } else {
          // 18th-c. Königsberg folded map sheet for citizen1 gripped along its inner margin
          const mapSheet = toolMap([[2, -58], [62, -66], [66, 14], [6, 22]]);
          crayonCloth(p, mapSheet, C.ivory, s, { edge: 1.5, maxRows: 9, hatch: false, ink: '#6e5740', seed: 'kmap' });
          p.pen(toolMap([[16, -24], [36, -28], [54, -20]]), { ink: azure, w: clamp(2.2 * s, 1.2, 3.2), p: 0.8, dots: false });
          for (let j = 0; j < 3; j++) {
            p.pen(toolMap([[22 + j * 12, -34], [24 + j * 12, -10]]), { ink: wine, w: clamp(1.4 * s, 0.8, 2.0), p: 0.8, dots: false });
          }
        }
      } else if (action === 'watch' && name === 'wren') {
        // Bletchley WRNS Bombe rotor menu sheet gripped cleanly along its inner margin
        const clipBoard = toolMap([[2, -48], [56, -54], [60, 16], [6, 22]]);
        crayonCloth(p, clipBoard, '#e9dfc7', s, { edge: 1.5, maxRows: 8, hatch: false, ink: '#4c463d', seed: 'wrenmenu' });
        for (let j = 0; j < 4; j++) {
          p.pen(toolMap([[16, -34 + j * 11], [48, -38 + j * 11]]), { ink: navy, w: clamp(1.2 * s, 0.75, 1.8), p: 0.72, dots: false });
        }
      } else if (action === 'compass') {
        // Euclid's brass & boxwood divider compass held by its upper hinge
        for (const k of [-1, 1]) {
          p.wax(toolMap([[8, -14], [8 + k * 46, 96]]), brass, { w: 4.8 * s, p: 0.95, hand: 0.08 });
          p.liner(toolMap([[8, -14], [8 + k * 46, 96]]), '#61411c', { w: clamp(1.5 * s, 0.85, 2.3), p: 0.88 });
        }
        p.wax(toolMap([[-15, 38], [32, 38]]), '#61411c', { w: 2.8 * s, p: 0.9, hand: 0.08 });
        const hinge = ellipse(...toolAt(8, -14), 6.5 * s, 6.5 * s, 12);
        p.scribble(hinge, { color: brass, w: Math.max(1.4, 2.2 * s), p: 0.96, maxRows: 4 });
        p.outline(hinge, { ink: '#4d3214', w: clamp(1.4 * s, 0.8, 2.1), p: 0.88 });
      } else if (action === 'cane') {
        // Archimedes's wooden sand-geometry pointer staff
        p.wax(toolMap([[-24, 8], [156, -48]]), '#7b4629', { w: 6.2 * s, p: 0.95, hand: 0.12 });
        p.liner(toolMap([[-24, 8], [156, -48]]), '#452413', { w: clamp(1.5 * s, 0.85, 2.3), p: 0.86 });
      } else if (action === 'lens') {
        // Brass-rimmed magnifying glass
        p.wax(toolMap([[0, 10], [14, -28]]), chestnut, { w: 6.8 * s, p: 0.95, hand: 0.1 });
        const glass = ellipse(...toolAt(23, -52), 24 * s, 24 * s, 22);
        p.scribble(glass, { color: '#bce3e0', w: Math.max(1.8, 3.4 * s), p: 0.36, alpha: 0.34, maxRows: 7 });
        p.gel(toolMap([[10, -58], [18, -67], [27, -69]]), C.ivory, { w: clamp(2.4 * s, 1.2, 3.6), p: 0.92, hand: 0.12 });
        p.outline(glass, { ink: '#8b5d22', w: clamp(4.2 * s, 2.0, 6.2), p: 0.92 });
        p.compass(...toolAt(23, -52), 24 * s, { ink: brass, w: clamp(2.0 * s, 1.0, 3.2), tool: 'pen' });
      } else if (action === 'prism') {
        // Newton's crystal glass prism dispersing a 5-band crayon spectrum
        const prismPoly = toolMap([
          [-21, -8],
          [8, -64],
          [41, -10],
        ]);
        p.lay(prismPoly, ['#a8e3ea', '#73c2cf'], { w: Math.max(2, 3.8 * s), p: 0.76, angle: 58, maxRows: 9 });
        p.gel(toolMap([[8, -56], [22, -16]]), C.ivory, { w: clamp(2.4 * s, 1.2, 3.6), p: 0.94, hand: 0.08 });
        p.outline(prismPoly, { ink: '#2d6173', w: clamp(1.9 * s, 1.0, 2.8), p: 0.88 });
        const spectrum = [C.vermilion, C.marigold, C.lemon, C.leaf, C.cobalt];
        for (let i = 0; i < spectrum.length; i++) {
          p.wax(toolMap([[22, -32], [78, -62 + i * 9.5]]), spectrum[i], {
            w: 3.6 * s,
            p: 0.9,
            alpha: 0.88,
            hand: 0.14,
          });
        }
      } else if (action === 'mug') {
        // Ceramic mug with handle, dark coffee rim, and rising gel steam curls
        p.compass(...toolAt(6, -1), 12 * s, {
          a0: side > 0 ? -1.3 : 1.8,
          a1: side > 0 ? 1.3 : 4.4,
          ink: linen,
          w: clamp(3.6 * s, 1.8, 5.4),
          tool: 'pen',
        });
        const cup = smooth(toolMap([[-52, -26], [2, -26], [-2, 24], [-48, 24]]), true, 1);
        crayonCloth(p, cup, wine, s, { edge: 1.75, maxRows: 9, hatch: false, seed: 'mug' });
        const rim = ellipse(...toolAt(-25, -25), 26 * s, 5.5 * s, 16);
        p.scribble(rim, { color: '#3b241c', w: Math.max(1.4, 2.2 * s), p: 0.95, maxRows: 4 });
        p.outline(rim, { ink: linen, w: clamp(1.4 * s, 0.8, 2.1), p: 0.85 });
        for (const dx of [-30, -18]) {
          p.pencil(
            spline(toolMap([[dx, -38], [dx - 6, -52], [dx + 3, -68]]), 3),
            C.ivory,
            { w: clamp(1.8 * s, 0.95, 2.6), p: 0.65, alpha: 0.72, hand: 0.3 }
          );
        }
      }
    };

    drawCraftedHand(p, at(hx, hy), handDir, (child ? 14.2 : 15.8) * s, skin, handPose, side, s, drawHeldInstrument);
  });

  // ---------------------------------------------------------------- live 60fps rig animation (breathing, gaze, blink, IK crank)
  p.tick((t, env) => {
    const phase = t * (child ? 2.14 : 1.52) + x;
    const breath = Math.sin(phase);
    const pulse = env.poked(name);
    const greet = Math.sin(pulse * Math.PI) * Math.min(1, pulse * 3);
    // left to themselves the eyes go from thing to thing and the head comes after them
    const who = x * 0.013 + y * 0.007 + height * 0.031;
    const pace = child ? 1.9 : 2.7;
    const busy = writing ? spell(t, who, 4.2, 1.7) : 1;
    const up = writing ? 1 - busy : 0;
    const glance = env.pointer ? Math.tanh((env.pointer[0] - x) / (200 * s)) : side * (0.72 * hold(t, who, pace, 0.16) + 0.3 * up);
    const tilt = env.pointer ? Math.tanh((env.pointer[1] - at(0, 0)[1]) / (250 * s)) : 0.4 * hold(t, who + 2.9, pace * 1.3, 0.18) + 0.3 * busy * (writing ? 1 : 0) - 0.5 * up;
    const turn = env.pointer ? glance * side : 0.72 * hold(t, who, pace, 0.7, 0.1) + 0.3 * up;
    const nod = env.pointer ? tilt : 0.4 * hold(t, who + 2.9, pace * 1.3, 0.8, 0.1);
    // the hand at work runs on, a little unevenly, and stops when the eyes come up
    const stroke = 0.72 * Math.sin(t * 6.1 + y) + 0.34 * Math.sin(t * 9.7 + x);
    const wave = hold(t, who + 6.3, pace * 1.25, 0.95);
    const beat = writing ? stroke * busy : 0.85 * wave + 0.2 * Math.sin(t * 1.9 + y);
    const work = writing ? 0.12 - 0.14 * up : reaching || action === 'listen' ? -0.11 : 0;
    const lean = 0.012 * hold(t, who + 4.4, pace * 2.1, 1.5);
    rig.set(torso, { rot: side * (breath * 0.013 + lean + 0.046 * greet), sy: 1 + 0.012 * Math.cos(phase) });
    rig.set(head, { rot: side * (work + 0.018 * Math.sin(phase - 0.7) + 0.034 * turn + 0.065 * nod - 0.25 * greet) });
    rig.set(eyes, {
      tx: 2.5 * s * glance,
      ty: 1.8 * s * tilt,
      sy: 0.06 + 0.94 * eyelids(t + who * 1.7, who),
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
      const swing = writing ? 0.095 : action === 'hold' ? 0.02 : action === 'cane' ? 0.032 : 0.08;
      rig.set(arm, { rot: side * (0.032 * breath - 0.13 * greet) });
      rig.set(elbow, { rot: side * (swing * beat - 0.32 * greet) });
    }
    rig.set(wrist, { rot: side * ((writing ? 0.15 : 0.045) * beat + 0.22 * greet * Math.sin(phase * 4)) });
  });
}
