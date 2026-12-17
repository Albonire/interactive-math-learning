import { arc, ellipse, ik, lerpPt, smooth, spline, thicken, type Pt } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import type { Painter } from '../engine/painter';
import { clamp, lerp, rng } from '../engine/rng';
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
} from './craft';

export function lakeside_figure(
  p: Painter,
  role: 'carver' | 'child' | 'fisher',
  x: number,
  y: number,
  scale: number
) {
  const isChild = role === 'child';
  const standing = role === 'fisher';
  const side: 1 | -1 = role === 'carver' ? 1 : -1;
  const R = rng(role);

  const skin = isChild ? '#a55635' : standing ? '#763b26' : '#8d462d';
  const cloth = isChild ? '#248588' : standing ? '#b94a2b' : '#df912c';
  const trim = isChild ? C.marigold : standing ? C.cream : '#b84327';
  const hair = '#241a22';
  const fireRim = '#ffbe61';
  const skinInk = skinInkOf(skin);
  const clothInk = clothInkOf(cloth);

  const drop = standing ? 120 : 0;
  const at = (a: number, b: number): Pt => [x + side * a * scale, y + (b - drop) * scale];
  const map = (pts: Pt[]): Pt[] => pts.map(([a, b]) => at(a, b));
  const waxLine = (pts: Pt[], color: string, w: number, hand = 0.24) =>
    p.wax(pts.length >= 3 ? spline(map(pts), 4) : map(pts), color, { w: w * scale, p: 0.9, hand });
  const penLine = (pts: Pt[], color: string, w: number, hand = 0.2) =>
    p.pen(pts.length >= 3 ? smooth(map(pts), false, 1) : map(pts), {
      ink: color,
      w: clamp(w * scale, 0.85, 3.0),
      p: 0.82,
      hand,
      dots: false,
    });
  const pencilLine = (pts: Pt[], color: string, w: number) =>
    p.pencil(pts.length >= 3 ? smooth(map(pts), false, 1) : map(pts), color, {
      w: clamp(w * scale, 0.8, 2.6),
      p: 0.65,
      hand: 0.34,
    });

  const { rig } = p.puppet(role, { rho: 1.17, anim: { pivot: [x, y], group: role } });
  const torso = rig.bone('torso', { at: at(-16, -66) });
  const head = rig.bone('head', { parent: torso, at: at(0, -176) });
  const eyes = rig.bone('eyes', { parent: head, at: at(18, -220) });
  const arm = rig.bone('arm', { parent: torso, at: at(-34, -138) });
  const wind = rig.bone('catch', { parent: torso, at: at(-102, -184) });

  p.hot(role, ellipse(x, y - (standing ? 216 : 146) * scale, 112 * scale, (standing ? 225 : 150) * scale));
  castShadow(p, x, y + (standing ? 0 : 4) * scale, (standing ? 96 : 134) * scale, 18 * scale, {
    color: C.cocoa,
    ink: 'sepia',
    p: 0.46,
  });

  // ---------------------------------------------------------------- grounded legs and bare feet
  if (standing) {
    for (const k of [-1, 1]) {
      const hipX = k * 25;
      const kneeX = k * 31 + (k === 1 ? 4 : -2);
      const ankleX = k * 36;
      const legPoly = smooth(
        thicken(
          map([
            [hipX, -48],
            [kneeX, 28],
            [ankleX, 104],
          ]),
          [42 * scale, 31 * scale, 20 * scale]
        ),
        true,
        1
      );
      crayonSkin(p, legPoly, k === -1 ? shade(skin, -0.1) : skin, scale, {
        edge: 1.9,
        maxRows: 14,
        seed: `${role}:leg:${k}`,
      });
      // warm campfire rim highlight along inner-forward shin
      pencilLine([[kneeX + 9, 12], [ankleX + 7, 88]], fireRim, 1.8);
      drawCraftedShoe(p, at(ankleX, 104), y, side, scale * 0.92, 'bare', {
        skin: k === -1 ? shade(skin, -0.08) : skin,
        main: skin,
        accent: trim,
        seed: `${role}:ft:${k}`,
      });
    }
  } else {
    // woven reed sitting mat cushion & folded cross-legged limbs
    const matCushion = ellipse(...at(4, -26), 104 * scale, 28 * scale, 22);
    crayonCloth(p, matCushion, shade(cloth, -0.42), scale, {
      edge: 1.8,
      angle: 14,
      maxRows: 10,
      seed: `${role}:mat`,
    });

    const farLeg = smooth(
      thicken(
        map([
          [-24, -44],
          [74, -68],
          [112, -72],
          [82, -42],
          [-40, -14],
        ]),
        [60 * scale, 50 * scale, 36 * scale, 32 * scale, 20 * scale]
      ),
      true,
      1
    );
    crayonSkin(p, farLeg, shade(skin, -0.14), scale, { edge: 1.85, maxRows: 13, seed: `${role}:fleg` });

    const nearLeg = smooth(
      thicken(
        map([
          [20, -48],
          [-72, -58],
          [-104, -68],
          [-82, -36],
          [50, -8],
        ]),
        [54 * scale, 48 * scale, 40 * scale, 36 * scale, 19 * scale]
      ),
      true,
      1
    );
    crayonSkin(p, nearLeg, skin, scale, { edge: 1.9, maxRows: 14, seed: `${role}:nleg` });
    pencilLine([[-82, -54], [-58, -38], [24, -14]], fireRim, 2.0);
    drawCraftedShoe(p, at(54, -8), at(0, 4)[1], side, scale * 0.88, 'bare', {
      skin,
      main: skin,
      accent: trim,
      seed: `${role}:sft`,
    });
  }

  // ---------------------------------------------------------------- torso, neck, woven barkcloth wrap & Ishango bone
  p.bind(rig.rigid(torso), () => {
    if (standing) {
      // bamboo/acacia fishing pole resting across fisher's shoulders
      waxLine([[-154, -190], [-46, -180], [144, -166]], '#5d3822', 8.5, 0.14);
      waxLine([[-154, -192], [-46, -182], [144, -168]], C.ochre, 3.6, 0.14);
      p.liner(spline(map([[-154, -190], [-46, -180], [144, -166]]), 3), '#382012', {
        w: clamp(1.5 * scale, 0.85, 2.3),
        p: 0.84,
      });
      // far arm raised holding the forward end of the shoulder pole
      const farArm = smooth(
        thicken(
          map([
            [26, -150],
            [58, -88],
            [86, -114],
            [102, -164],
          ]),
          [36 * scale, 28 * scale, 24 * scale, 18 * scale]
        ),
        true,
        1
      );
      crayonSkin(p, farArm, shade(skin, -0.08), scale, { edge: 1.85, maxRows: 12, seed: 'fshfarm' });
      drawCraftedHand(p, at(102, -167), -Math.PI * 0.5, 13 * scale, skin, 'grip', side, scale);
    } else {
      // seated far arm supporting the Ishango bone or resting near knee
      const farTarget: Pt = role === 'carver' ? [86, -88] : [76, -96];
      const farElbow = ik([18, -148], farTarget, 52, 48, 1);
      const farArm = smooth(
        thicken(
          map([[18, -148], farElbow, farTarget]),
          [36 * scale, 29 * scale, 19 * scale]
        ),
        true,
        1
      );
      crayonSkin(p, farArm, shade(skin, -0.1), scale, { edge: 1.85, maxRows: 12, seed: `${role}:farm` });
    }

    // tucked neck cylinder with warm jaw cast shadow (no detached seam)
    const neckPoly = map([
      [-22, -198],
      [12, -198],
      [15, -160],
      [-24, -160],
    ]);
    crayonSkin(p, neckPoly, shade(skin, -0.05), scale, { edge: 0, maxRows: 8, shadow: false, seed: `${role}:nk` });
    p.clip(neckPoly, () => {
      p.scribble(ellipse(...at(-2, -190), 22 * scale, 12 * scale, 12), {
        color: shade(skin, -0.34),
        w: Math.max(1.6, 3 * scale),
        p: 0.65,
        alpha: 0.75,
        maxRows: 5,
      });
    });
    penLine([[-22, -196], [-23, -166]], skinInk, 1.6, 0.12);
    penLine([[12, -196], [14, -166]], skinInk, 1.6, 0.12);

    // upper torso skin (clean crayonSkin without pale automatic model blotches!)
    const torsoPoly = smooth(
      map([
        [-78, -42],
        [-64, -148],
        [-34, -168],
        [14, -168],
        [44, -154],
        [36, -108],
        [48, -44],
      ]),
      true,
      1
    );
    crayonSkin(p, torsoPoly, skin, scale, { edge: 1.95, angle: 34, maxRows: 16, seed: `${role}:tbody` });
    pencilLine([[-16, -156], [0, -152], [18, -156]], skinInk, 1.2);

    // woven one-shoulder barkcloth wrap & fisher's waist wrap skirt
    const wrapPoly = smooth(
      map([
        [-80, -44],
        [-60, -156],
        [-34, -169],
        [6, -134],
        [42, -106],
        [50, -44],
        [-18, -34],
      ]),
      true,
      1
    );
    crayonCloth(p, wrapPoly, cloth, scale, { edge: 2.0, angle: 26, maxRows: 16, seed: `${role}:wrap` });

    if (standing) {
      const kilt = smooth(
        map([
          [-64, -76],
          [38, -80],
          [66, 4],
          [4, 8],
          [-74, 4],
        ]),
        true,
        1
      );
      crayonCloth(p, kilt, cloth, scale, { edge: 2.0, angle: 74, maxRows: 14, seed: 'fshkilt' });
      p.clip(kilt, () => {
        embroiderLine(p, smooth(map([[-72, -10], [4, -5], [64, -10]]), false, 1), trim, 5.5, scale, C.ochre);
        for (let i = -2; i <= 2; i++) {
          penLine([[i * 18, -68], [i * 22 - 4, -2]], clothInk, 1.15, 0.18);
        }
      });
    }

    // woven diagonal geometric border & cowrie-shell necklace
    p.clip(wrapPoly, () => {
      embroiderLine(p, smooth(map([[-52, -162], [-16, -128], [42, -96]]), false, 1), trim, 8.5, scale, C.ivory);
      // woven chevron/hatch motif at waist band
      for (let i = 0; i < 7; i++) {
        const wx = -56 + i * 14;
        penLine([[wx, -62], [wx + 5, -54], [wx + 10, -62]], C.ivory, 1.5, 0.12);
      }
      waxLine([[-64, -46], [-18, -42], [44, -46]], shade(cloth, -0.38), 6.5, 0.16);
    });

    // cowrie shell & terracotta bead necklace
    const neckBeads = arc(-6, -166, 26, 20, 0.15, Math.PI - 0.15, 8);
    for (let i = 0; i < neckBeads.length; i++) {
      const [bx, by] = neckBeads[i];
      const cowrie = ellipse(...at(bx, by), (i % 2 === 0 ? 3.4 : 2.6) * scale, 2.4 * scale, 10);
      p.scribble(cowrie, {
        color: i % 2 === 0 ? C.ivory : C.terracotta,
        w: Math.max(1.2, 1.8 * scale),
        p: 0.94,
        maxRows: 4,
      });
      p.outline(cowrie, { ink: '#5a3622', w: clamp(0.95 * scale, 0.65, 1.5), p: 0.78 });
    }

    // Carver's curved Ishango bone with prime/tally notch groups + supporting hand gripping it
    if (role === 'carver') {
      const bonePoly = smooth(
        map([
          [-14, -68],
          [-16, -82],
          [4, -81],
          [94, -108],
          [110, -118],
          [121, -108],
          [114, -95],
          [92, -94],
          [2, -64],
          [-8, -58],
        ]),
        true,
        1
      );
      crayonCloth(p, bonePoly, '#f2e3c2', scale, {
        edge: 1.75,
        maxRows: 9,
        hatch: false,
        ink: '#634329',
        seed: 'ishbone',
      });
      // grouped tally notches etched along the bone shaft
      const notchOffsets = [18, 23, 28, 37, 41, 45, 49, 53, 62, 66, 70, 74];
      for (const off of notchOffsets) {
        const ny = -82 - (off - 18) * 0.31;
        p.liner(map([[off, ny - 4.5], [off + 2.2, ny + 4.5]]), '#4a2e1b', {
          w: clamp(1.65 * scale, 0.95, 2.4),
          p: 0.92,
        });
      }
      drawCraftedHand(p, at(88, -88), -0.3, 13 * scale, skin, 'grip', side, scale);
    } else if (isChild) {
      drawCraftedHand(p, at(76, -96), -0.2, 12.5 * scale, skin, 'rest', side, scale);
    }
  });

  // ---------------------------------------------------------------- 3/4 head, coiled natural hair, warm firelight & expressions
  p.bind(rig.rigid(head), () => {
    if (isChild) {
      // child's high coiled puff bun behind crown
      const puff = ellipse(...at(-54, -280), 27 * scale, 25 * scale, 18);
      crayonHair(p, puff, hair, scale, { edge: 1.8, maxRows: 11, seed: 'chdpuff' });
    }

    // clean 3/4 face silhouette (single sculpted 3/4 nose, no double-nose spike!)
    const facePoly = smooth(
      map([
        [-52, -242],
        [-22, -268],
        [22, -263],
        [44, -242],
        [46, -218],
        [51, -198],
        [43, -179],
        [22, -168],
        [-6, -170],
        [-36, -182],
        [-51, -206],
      ]),
      true,
      2
    );
    crayonSkin(p, facePoly, skin, scale, { edge: 1.95, angle: 36, maxRows: 17, seed: `${role}:face` });

    // warm campfire golden rim along the fire-facing cheek/forehead + rosy terracotta blush
    p.clip(facePoly, () => {
      waxLine([[38, -246], [46, -218], [47, -196], [34, -176]], fireRim, 4.2, 0.2);
      p.scribble(ellipse(...at(-2, -196), 11 * scale, 6.5 * scale, 12), {
        color: C.coral,
        w: Math.max(1.5, 2.6 * scale),
        p: 0.48,
        alpha: 0.42,
        maxRows: 5,
      });
      p.scribble(ellipse(...at(40, -198), 7 * scale, 5 * scale, 10), {
        color: C.coral,
        w: Math.max(1.3, 2.2 * scale),
        p: 0.42,
        alpha: 0.35,
        maxRows: 5,
      });
    });

    // sculpted 3/4 nose
    p.scribble(ellipse(...at(25, -202), 5.5 * scale, 3.5 * scale, 10), {
      color: shade(skin, -0.24),
      w: Math.max(1.2, 2 * scale),
      p: 0.52,
      alpha: 0.58,
      maxRows: 4,
    });
    penLine([[22, -216], [29, -205], [22, -201]], skinInk, 1.85, 0.12);
    p.dot(...at(27, -206), Math.max(0.8, 1.3 * scale), fireRim, 0.72);

    // warm expressive smile
    const mouthInk = mix(skinInk, '#291317', 0.6);
    if (isChild) {
      penLine([[15, -188], [24, -182.5], [33, -188.5]], mouthInk, 2.05, 0.12);
      waxLine([[18, -181.5], [29, -181.5]], mix(skin, C.coral, 0.4), 2.2, 0.1);
    } else {
      penLine([[14, -187], [25, -182], [35, -187.5]], mouthInk, 2.05, 0.12);
      waxLine([[18, -181], [30, -181]], mix(skin, C.coral, 0.34), 2.2, 0.1);
    }

    // natural coiled/locs hair crown with layered crayon coils & warm ochre firelight arcs
    const hairCrown = smooth(
      map([
        [-53, -206],
        [-66, -244],
        [-42, -278],
        [10, -281],
        [44, -264],
        [49, -240],
        [28, -245],
        [10, -252],
        [-14, -242],
        [-34, -238],
        [-37, -208],
      ]),
      true,
      2
    );
    crayonHair(p, hairCrown, hair, scale, { edge: 1.85, angle: 44, maxRows: 15, seed: `${role}:hair` });

    for (let i = 0; i < 16; i++) {
      const ang = -0.3 + i * 0.24;
      const cx = -11 + 52 * Math.cos(ang);
      const cy = -252 - 28 * Math.sin(ang);
      const r = 8.5 + R() * 4.5;
      const coilPoly = ellipse(...at(cx, cy), r * scale, r * 0.92 * scale, 12);
      p.scribble(coilPoly, {
        color: i % 3 === 0 ? shade(hair, 0.08) : hair,
        w: Math.max(1.6, r * 0.42 * scale),
        p: 0.9,
        maxRows: 5,
      });
      pencilLine(
        [
          [cx - r * 0.48, cy + r * 0.1],
          [cx, cy - r * 0.52],
          [cx + r * 0.48, cy - r * 0.1],
        ],
        i < 5 ? C.ochre : '#654552',
        1.7
      );
      p.pen(arc(...at(cx, cy), r * 0.9 * scale, r * 0.85 * scale, 0.3, Math.PI * 1.5, 7), {
        ink: hairInkOf(hair),
        w: clamp(1.2 * scale, 0.75, 1.8),
        p: 0.7,
        dots: false,
      });
    }

    if (isChild) {
      // woven marigold-and-vermilion headband
      embroiderLine(
        p,
        smooth(map([[-60, -242], [-34, -258], [8, -265], [46, -254]]), false, 1),
        C.marigold,
        8.5,
        scale,
        C.vermilion
      );
    }

    // sculpted ear & cowrie/ivory ear stud
    const earPoly = ellipse(...at(-41, -208), 11 * scale, 13.5 * scale, 14);
    crayonSkin(p, earPoly, shade(skin, -0.06), scale, { edge: 1.7, maxRows: 7, shadow: false, seed: `${role}:ear` });
    penLine([[-44, -212], [-39, -208], [-42, -202]], skinInk, 1.2, 0.1);
    p.dot(...at(-42, -195), Math.max(1.4, 3.2 * scale), C.butter, 0.95);

    // expressive eyebrows above eyes
    for (const [bx, sx] of [
      [5, 1.0],
      [38, 0.84],
    ] as const) {
      waxLine(
        [
          [bx - 8 * sx, -231],
          [bx, -235],
          [bx + 7 * sx, -232],
        ],
        '#1e151d',
        3.6 * sx,
        0.15
      );
    }
  });

  // ---------------------------------------------------------------- soulful 3/4 eyes
  p.bind(rig.rigid(eyes), () => {
    drawCraftedEye(p, ...at(6, -218), 4.5 * scale, 6.1 * scale, side, scale, {
       lashes: isChild,
      skin,
    });
    drawCraftedEye(p, ...at(38, -218.5), 3.8 * scale, 5.7 * scale, side, scale, {
      lashes: isChild,
      skin,
    });
  });

  // ---------------------------------------------------------------- foreground articulated arm & role action
  p.bind(rig.rigid(arm), () => {
    const wristLocal: Pt = standing ? [-76, -180] : isChild ? [74, -142] : [18, -110];
    const armCtrl: Pt[] = standing
      ? [[-46, -146], [-72, -104], [-96, -124], wristLocal]
      : isChild
        ? [[-44, -142], [-28, -94], [24, -96], wristLocal]
        : [[-48, -142], [-58, -96], [-28, -82], wristLocal];
    const armCurve = smooth(map(armCtrl), false, 2);
    const armWidths = armCurve.map((_, i) => lerp(35, 19, i / Math.max(1, armCurve.length - 1)) * scale);
    const armPoly = thicken(armCurve, armWidths);
    crayonSkin(p, armPoly, skin, scale, { edge: 1.9, maxRows: 14, seed: `${role}:narm` });
    pencilLine(
      standing ? [[-88, -114], [-82, -158]] : [[-54, -102], [-22, -86]],
      fireRim,
      2.0
    );

    const prev = armCtrl[armCtrl.length - 2];
    const dir = Math.atan2(wristLocal[1] - prev[1], (wristLocal[0] - prev[0]) * side);

    if (role === 'carver') {
      // pinched sharp translucent quartz burin flake carving into the Ishango bone
      const drawQuartz = () => {
        const qz = map([
          [4, -18],
          [20, -10],
          [34, 24],
          [16, 14],
        ]);
        p.lay(qz, [C.ivory, '#bcd3dc'], { w: Math.max(1.5, 2.8 * scale), p: 0.9, angle: 52, maxRows: 6 });
        p.gel(map([[10, -12], [28, 18]]), C.white, { w: clamp(1.6 * scale, 0.9, 2.4), p: 0.95, hand: 0.08 });
        p.outline(qz, { ink: '#465464', w: clamp(1.5 * scale, 0.85, 2.2), p: 0.86 });
      };
      drawCraftedHand(
        p,
        at(...wristLocal),
        dir,
        14 * scale,
        skin,
        'pinch',
        side,
        scale,
        () => p.at({ x: at(...wristLocal)[0] - at(0, 0)[0], y: at(...wristLocal)[1] - at(0, 0)[1] }, () => {})
      );
      // place quartz burin cleanly at carver's pinch tip
      const [wx, wy] = wristLocal;
      const qPoly = map([
        [wx + 2, wy - 16],
        [wx + 17, wy - 9],
        [wx + 28, wy + 24],
        [wx + 11, wy + 13],
      ]);
      p.lay(qPoly, [C.ivory, '#b9d2dc'], { w: Math.max(1.5, 2.8 * scale), p: 0.92, angle: 52, maxRows: 6 });
      p.gel(map([[wx + 9, wy - 10], [wx + 24, wy + 18]]), C.white, {
        w: clamp(1.5 * scale, 0.85, 2.2),
        p: 0.94,
        hand: 0.08,
      });
      p.outline(qPoly, { ink: '#465464', w: clamp(1.45 * scale, 0.85, 2.1), p: 0.86 });
      // thumb tip overlapping quartz grip
      const thumbOver = ellipse(...at(wx + 7, wy - 2), 6.5 * scale, 4.5 * scale, 12);
      crayonSkin(p, thumbOver, skin, scale, { edge: 1.4, maxRows: 5, shadow: false, seed: 'cvth' });
      void drawQuartz;
    } else if (isChild) {
      // child's raised finger-counting hand with distinct open digits!
      drawCraftedHand(p, at(...wristLocal), -Math.PI * 0.42, 13.5 * scale, skin, 'count', side, scale);
    } else {
      drawCraftedHand(p, at(...wristLocal), -Math.PI * 0.52, 13.5 * scale, skin, 'grip', side, scale);
    }
  });

  // ---------------------------------------------------------------- fisher's 3 Lake Edward fish catch
  if (standing) {
    p.bind(rig.rigid(wind), () => {
      for (let i = 0; i < 3; i++) {
        const fx = -102 - i * 23;
        const fy = -118 + 12 * Math.sin(i * 2);
        penLine([[fx, -184 - i * 2], [fx, fy - 24]], '#4d3320', 1.7, 0.12);
        // dorsal fin
        const dorsal = map([
          [fx + 10, fy - 10],
          [fx + 20, fy + 2],
          [fx + 10, fy + 12],
        ]);
        crayonCloth(p, dorsal, C.ochre, scale, { edge: 1.3, maxRows: 5, hatch: false, seed: `dfin${i}` });
        const fishBody = smooth(
          map([
            [fx, fy - 25],
            [fx + 14, fy - 2],
            [fx, fy + 26],
            [fx + 10, fy + 40],
            [fx - 11, fy + 39],
            [fx, fy + 25],
            [fx - 13, fy - 2],
          ]),
          true,
          1
        );
        const fishCol = i === 1 ? C.teal : C.cerulean;
        crayonCloth(p, fishBody, fishCol, scale, { edge: 1.65, maxRows: 9, hatch: false, seed: `fish${i}` });
        // silver belly gleam, gill arc, and bright eye
        pencilLine([[fx - 6, fy - 12], [fx - 7, fy + 14]], C.ivory, 2.2);
        penLine([[fx - 7, fy - 9], [fx, fy - 6], [fx + 7, fy - 9]], clothInkOf(fishCol), 1.2, 0.1);
        p.dot(...at(fx - 2, fy - 15), Math.max(1.2, 2.4 * scale), '#1c1824', 0.95);
        p.dot(...at(fx - 3, fy - 16), Math.max(0.6, 0.9 * scale), C.ivory, 0.95);
      }
    });
  }

  // ---------------------------------------------------------------- live 60fps rig animation
  p.tick((t, env) => {
    const pulse = env.poked(role);
    const phase = t * 1.7 + x;
    const carve = Math.sin(phase * 2.2);
    rig.set(torso, { rot: 0.021 * Math.sin(phase), sy: 1 + 0.012 * Math.cos(phase) });
    rig.set(head, {
      rot: side * (0.045 * Math.sin(phase - 0.5) + (isChild ? -0.06 : standing ? 0 : 0.24) - pulse * 0.36),
    });
    rig.set(eyes, { sy: 1 - 0.93 * Math.pow(Math.max(0, Math.sin(phase * 0.94)), 170) });
    rig.set(arm, { rot: standing ? 0 : (isChild ? -0.13 : 0.09) * carve - pulse * 0.36 });
    rig.set(wind, { rot: 0.14 * Math.sin(phase * 1.6) });
  });
}
