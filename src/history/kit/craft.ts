import { bbox, ellipse, lerpPt, shrink, smooth, spans, thicken, type Pt } from '../engine/geom';
import { C, hexToRgb, mix, shade } from '../engine/palette';
import type { Painter } from '../engine/painter';
import { clamp, lerp } from '../engine/rng';

export type HandPose = 'pinch' | 'point' | 'grip' | 'open' | 'count' | 'rest' | 'edge';

export type ShoeKind =
  | 'bare'
  | 'sandal'
  | 'khuff'
  | 'turnshoe'
  | 'buckled'
  | 'victorian'
  | 'oxford'
  | 'sneaker';

export function skinInkOf(skin: string): string {
  return mix(shade(skin, -0.54), '#3b2126', 0.42);
}

export function clothInkOf(cloth: string): string {
  return mix(shade(cloth, -0.56), '#222d5c', 0.38);
}

export function hairInkOf(hair: string): string {
  return mix(shade(hair, -0.56), '#20192b', 0.44);
}

/** Shifts a polygon toward one horizontal side inside a clip to build directional light/shadow planes. */
function sidePlane(shape: Pt[], dirX: number, dirY: number, pull = 0.46): Pt[] {
  const b = bbox(shape);
  const targetX = dirX >= 0 ? b.x1 + (b.x1 - b.x0) * 0.12 : b.x0 - (b.x1 - b.x0) * 0.12;
  const targetY = dirY >= 0 ? b.y1 + (b.y1 - b.y0) * 0.08 : b.y0 - (b.y1 - b.y0) * 0.08;
  return shape.map(([x, y]) => [lerp(x, targetX, pull), lerp(y, targetY, pull * 0.32)] as Pt);
}

/**
 * Lays a warm paper-tinted opaque ground inside a shape before wax crayon coats,
 * blocking dark scenery behind characters while letting wax tooth pits show warm paper.
 */
function paperGround(p: Painter, shape: Pt[], baseColor: string, maxBands = 8): void {
  const b = bbox(shape);
  const h = b.y1 - b.y0;
  const wSpan = b.x1 - b.x0;
  if (h < 0.8 || wSpan < 0.8) return;
  const bands = clamp(Math.round(h / 14), 3, maxBands);
  const step = h / bands;
  const strokeW = step * 1.42;
  p.clip(shape, () => {
    for (let i = 0; i < bands; i++) {
      const y = b.y0 + step * (i + 0.5);
      for (const [x0, x1] of spans(shape, y)) {
        if (x1 - x0 < 0.5) continue;
        p.gel(
          [
            [x0 - strokeW * 0.35, y],
            [x1 + strokeW * 0.35, y],
          ],
          baseColor,
          { w: strokeW, p: 1.0, alpha: 0.96, hand: 0.06, boil: 0.35 }
        );
      }
    }
  });
}

/**
 * Multi-layer wax crayon cloth surface with breathable cold-press tooth,
 * cool indigo-shifted shadow hatching, warm sunlit rim, and tinted double contour.
 */
export function crayonCloth(
  p: Painter,
  shape: Pt[],
  color: string,
  s: number,
  o: {
    edge?: number;
    angle?: number;
    maxRows?: number;
    hatch?: boolean;
    seed?: string | number;
    ink?: string;
    open?: Pt[];
    whisper?: boolean;
  } = {}
): void {
  if (shape.length < 3) return;
  const w = clamp(5.0 * s, 2.5, 11.8);
  const rows = o.maxRows ?? 18;
  const ang = o.angle ?? 24;
  const [r, g, b] = hexToRgb(color);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const pale = luma > 212;
  paperGround(p, shape, mix(color, '#faf2e1', luma > 150 ? 0.34 : 0.18), Math.min(9, Math.max(4, Math.round(rows * 0.45))));
  p.scribble(shape, {
    color,
    w,
    p: 0.86,
    angle: ang,
    gap: 0.54,
    register: clamp(1.5 * s, 0.7, 2.8),
    maxRows: rows,
    seed: o.seed,
  });
  const [lx, ly] = p.lightDir;
  const lightX = lx <= 0 ? -1 : 1;
  p.clip(shape, () => {
    const shPoly = sidePlane(shape, -lightX, -ly, 0.48);
    const shCol = pale ? mix(color, '#c9c2d6', 0.36) : mix(shade(color, -0.24), '#232e66', 0.22);
    p.scribble(shPoly, {
      color: shCol,
      w: w * 0.84,
      p: pale ? 0.52 : 0.6,
      alpha: pale ? 0.58 : 0.74,
      angle: ang + 44,
      gap: 0.72,
      maxRows: Math.max(8, Math.round(rows * 0.6)),
      register: 1.4,
      seed: `${o.seed ?? ''}sh`,
    });
    if (o.hatch !== false) {
      p.hatch(shPoly, {
        tool: 'pencil',
        ink: pale ? mix(color, '#8f88a8', 0.55) : shade(color, -0.44),
        angle: lightX < 0 ? 54 : 126,
        gap: clamp(6.4 * s, 4.4, 10),
        w: clamp(1.2 * s, 0.85, 1.85),
        p: pale ? 0.36 : 0.44,
        curve: 0.05,
        seed: `${o.seed ?? ''}ht`,
      });
    }
    const litPoly = sidePlane(shape, lightX, ly, 0.66);
    p.scribble(litPoly, {
      color: mix(color, '#fff5dc', pale ? 0.45 : 0.28),
      w: w * 0.72,
      p: 0.5,
      alpha: 0.6,
      angle: ang - 22,
      gap: 0.78,
      maxRows: Math.max(6, Math.round(rows * 0.45)),
      register: 1.2,
      seed: `${o.seed ?? ''}lt`,
    });
  });

  const edge = o.edge ?? 2.15;
  if (edge > 0) {
    const inkCol = o.ink ?? clothInkOf(color);
    const lineW = clamp(edge * s, 1.05, 3.4);
    if (o.open) {
      p.pen(o.open, { ink: inkCol, w: lineW, p: 0.85, hand: 0.26, dots: false, seed: o.seed });
    } else {
      p.outline(shape, { ink: inkCol, w: lineW, p: 0.85, hand: 0.26, dots: false, seed: o.seed });
    }
    if (o.whisper !== false && shape.length >= 6) {
      const span = shape.slice(0, Math.max(3, Math.ceil(shape.length * 0.48)));
      p.pencil(span, shade(color, -0.38), {
        w: lineW * 0.78,
        p: 0.44,
        hand: 0.48,
        seed: `${o.seed ?? ''}wp`,
      });
    }
  }
}

/**
 * Warm subsurface wax crayon skin surface that preserves rich chroma across all skin tones
 * without chalky grey highlights, finished with sepia-mahogany contour ink.
 */
export function crayonSkin(
  p: Painter,
  shape: Pt[],
  skin: string,
  s: number,
  o: {
    edge?: number;
    angle?: number;
    maxRows?: number;
    seed?: string | number;
    open?: Pt[];
    shadow?: boolean;
  } = {}
): void {
  if (shape.length < 3) return;
  const w = clamp(4.6 * s, 2.3, 10.2);
  const rows = o.maxRows ?? 17;
  const ang = o.angle ?? 36;
  const [sr, sg, sb] = hexToRgb(skin);
  const sLuma = 0.299 * sr + 0.587 * sg + 0.114 * sb;
  const underWarm =
    sLuma < 145
      ? mix(skin, '#d6784e', 0.1)
      : mix(mix(skin, '#e88c64', 0.12), '#faf1df', 0.18);
  paperGround(p, shape, underWarm, Math.min(9, Math.max(4, Math.round(rows * 0.5))));
  p.scribble(shape, {
    color: skin,
    w,
    p: 0.9,
    angle: ang,
    gap: 0.48,
    register: clamp(1.1 * s, 0.45, 2.0),
    maxRows: rows,
    seed: o.seed,
  });

  if (o.shadow !== false) {
    const [lx, ly] = p.lightDir;
    const lightX = lx <= 0 ? -1 : 1;
    p.clip(shape, () => {
      // soft narrow crescent shadow hugging only the outer rim away from light (never splitting a face in half)
      const shPoly = sidePlane(shape, -lightX, -ly, 0.74);
      p.scribble(shPoly, {
        color: mix(shade(skin, -0.14), '#8c3b2b', 0.16),
        w: w * 0.72,
        p: 0.46,
        alpha: 0.44,
        angle: ang + 36,
        gap: 0.72,
        maxRows: Math.max(5, Math.round(rows * 0.42)),
        seed: `${o.seed ?? ''}sks`,
      });
      const rimPoly = sidePlane(shape, lightX, ly, 0.76);
      p.scribble(rimPoly, {
        color: mix(skin, '#ffe4bc', 0.22),
        w: w * 0.62,
        p: 0.44,
        alpha: 0.48,
        angle: ang - 18,
        gap: 0.78,
        maxRows: Math.max(4, Math.round(rows * 0.36)),
        seed: `${o.seed ?? ''}skl`,
      });
    });
  }

  const edge = o.edge ?? 1.95;
  if (edge > 0) {
    const inkCol = skinInkOf(skin);
    const lineW = clamp(edge * s, 0.95, 3.0);
    if (o.open) {
      p.pen(o.open, { ink: inkCol, w: lineW, p: 0.82, hand: 0.22, dots: false, seed: o.seed });
    } else {
      p.outline(shape, { ink: inkCol, w: lineW, p: 0.82, hand: 0.22, dots: false, seed: o.seed });
    }
  }
}

/** Layered crayon hair mass with directional strand pencil/pen texture and crown sheen. */
export function crayonHair(
  p: Painter,
  shape: Pt[],
  hair: string,
  s: number,
  o: {
    edge?: number;
    angle?: number;
    maxRows?: number;
    seed?: string | number;
    sheenPt?: Pt;
    sheenRx?: number;
    sheenRy?: number;
  } = {}
): void {
  if (shape.length < 3) return;
  const w = clamp(4.5 * s, 2.2, 10);
  const rows = o.maxRows ?? 16;
  const ang = o.angle ?? 68;
  paperGround(p, shape, mix(shade(hair, -0.06), '#efe4cf', 0.14), Math.min(8, Math.max(4, Math.round(rows * 0.45))));
  p.scribble(shape, {
    color: hair,
    w,
    p: 0.9,
    angle: ang,
    gap: 0.48,
    register: clamp(1.3 * s, 0.6, 2.4),
    maxRows: rows,
    seed: o.seed,
  });

  const b = bbox(shape);
  p.clip(shape, () => {
    p.hatch(shape, {
      tool: 'pencil',
      ink: shade(hair, -0.38),
      angle: ang + 6,
      gap: clamp(4.6 * s, 3.2, 7.8),
      w: clamp(1.3 * s, 0.85, 2.0),
      p: 0.52,
      curve: 0.06,
      seed: `${o.seed ?? ''}hstr`,
    });
    const sx = o.sheenPt ? o.sheenPt[0] : lerp(b.x0, b.x1, 0.56);
    const sy = o.sheenPt ? o.sheenPt[1] : lerp(b.y0, b.y1, 0.26);
    const srx = o.sheenRx ?? (b.x1 - b.x0) * 0.28;
    const sry = o.sheenRy ?? Math.max(2.5 * s, (b.y1 - b.y0) * 0.12);
    p.scribble(ellipse(sx, sy, srx, sry, 14), {
      color: mix(hair, '#fff1d4', 0.3),
      w: clamp(3.2 * s, 1.8, 6.5),
      p: 0.58,
      alpha: 0.68,
      angle: ang - 45,
      gap: 0.72,
      maxRows: 7,
      seed: `${o.seed ?? ''}hsh`,
    });
  });

  const edge = o.edge ?? 2.0;
  if (edge > 0) {
    p.outline(shape, {
      ink: hairInkOf(hair),
      w: clamp(edge * s, 1.0, 3.1),
      p: 0.84,
      hand: 0.28,
      dots: false,
      seed: o.seed,
    });
  }
}

/** Expressive 3/4 storybook eye with warm sclera, rich iris, upper lash arc, and gel catchlight. */
export function drawCraftedEye(
  p: Painter,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  side: 1 | -1,
  s: number,
  o: { iris?: string; lashes?: boolean; skin?: string } = {}
): void {
  // snug warm ivory sclera almond so gaze feels warm and calm, never wide-eyed
  const sclera = ellipse(cx, cy + ry * 0.04, rx * 1.12, ry * 0.94, 14);
  p.scribble(sclera, {
    color: C.ivory,
    w: Math.max(1.8, ry * 0.68),
    p: 0.95,
    angle: 12,
    gap: 0.42,
    maxRows: 6,
  });

  const ix = cx + side * rx * 0.1;
  const irisCol = o.iris ?? '#38231b';
  const iris = ellipse(ix, cy + ry * 0.05, rx * 0.88, ry * 0.92, 14);
  p.scribble(iris, {
    color: irisCol,
    w: Math.max(1.6, ry * 0.58),
    p: 0.98,
    angle: 65,
    gap: 0.4,
    maxRows: 6,
  });
  // warm lower-iris amber bounce
  p.wax(
    [
      [ix - rx * 0.38, cy + ry * 0.42],
      [ix + rx * 0.38, cy + ry * 0.4],
    ],
    mix(irisCol, '#d88b4b', 0.38),
    { w: Math.max(0.95, ry * 0.3), p: 0.82, hand: 0.08 }
  );
  // deep pupil core
  p.dot(ix + side * rx * 0.04, cy + ry * 0.03, Math.max(0.95, rx * 0.52), '#17131f', 0.98);

  // softly arched upper eyelid / lash liner hugging the iris top
  const lidPts: Pt[] = smooth(
    [
      [cx - rx * 1.18, cy + ry * 0.06],
      [cx - rx * 0.48, cy - ry * 0.88],
      [cx + rx * 0.5, cy - ry * 0.86],
      [cx + rx * 1.16, cy + ry * 0.05],
    ],
    false,
    1
  );
  p.liner(lidPts, '#221722', { w: clamp(2.1 * s, 1.05, 3.2), p: 0.94, hand: 0.12 });
  if (o.lashes) {
    const outerX = cx - side * rx * 1.12;
    p.liner(
      [
        [outerX, cy - ry * 0.02],
        [outerX - side * rx * 0.42, cy - ry * 0.42],
      ],
      '#221722',
      { w: clamp(1.5 * s, 0.85, 2.3), p: 0.88, hand: 0.08 }
    );
  }
  if (o.skin) {
    p.pencil(
      [
        [cx - rx * 0.88, cy + ry * 0.94],
        [cx, cy + ry * 1.06],
        [cx + rx * 0.86, cy + ry * 0.9],
      ],
      skinInkOf(o.skin),
      { w: clamp(1.05 * s, 0.68, 1.6), p: 0.42, hand: 0.14 }
    );
  }

  // dual catchlight: bright primary gleam + tiny secondary spark
  p.dot(ix - side * rx * 0.22, cy - ry * 0.32, Math.max(0.75, rx * 0.3), C.ivory, 0.98);
  if (rx >= 2.6) {
    p.dot(ix + side * rx * 0.25, cy + ry * 0.3, Math.max(0.42, rx * 0.15), C.ivory, 0.72);
  }
}

/**
 * Pose-articulated hand-crafted crayon hand with palm volume, opposable thumb,
 * articulated fingers, knuckle blush, and optional split callback so held tools
 * sit naturally between palm/fingers and thumb.
 */
export function drawCraftedHand(
  p: Painter,
  wrist: Pt,
  dir: number,
  radius: number,
  skin: string,
  pose: HandPose,
  side: 1 | -1,
  s: number,
  between?: () => void
): void {
  const ca = Math.cos(dir);
  const sa = Math.sin(dir);
  // keep thumb (-v normal) upward on horizontal/raised arms and forward/inward on vertical arms for both facings
  const flip = ca * side >= -0.22 ? side : -side;
  const L = (u: number, v: number): Pt => [
    wrist[0] + (u * ca - v * flip * sa) * radius,
    wrist[1] + (u * sa + v * flip * ca) * radius,
  ];
  const inkCol = skinInkOf(skin);
  const lw = clamp(1.65 * s, 0.9, 2.5);
  const nailCol = mix(skin, C.ivory, 0.46);

  if (pose === 'edge') {
    // edge-wrapping grip for books, tablets, cards: thumb hooks inner margin while four fingers curl around outer edge
    if (between) between();
    const thumbHook = smooth(
      thicken([L(-0.18, -0.16), L(0.24, -0.52), L(0.62, -0.34)], [radius * 0.42, radius * 0.36, radius * 0.28]),
      true,
      1
    );
    crayonSkin(p, thumbHook, skin, s, { edge: 1.55, maxRows: 7, shadow: false, seed: 'edgth' });
    for (let i = 0; i < 4; i++) {
      const vy = -0.12 + i * 0.24;
      const reach = 1.72 - Math.abs(i - 1.2) * 0.1;
      const tip = smooth(
        thicken(
          [L(reach + 0.16, vy + 0.04), L(reach - 0.18, vy)],
          [radius * (0.27 - i * 0.015), radius * (0.31 - i * 0.015)]
        ),
        true,
        1
      );
      crayonSkin(p, tip, i >= 2 ? shade(skin, -0.05) : skin, s, {
        edge: 1.45,
        maxRows: 5,
        shadow: false,
        seed: `edgf${i}`,
      });
    }
    return;
  }

  if (pose === 'count') {
    // open counting palm with sculpted metacarpals, four distinct tapered digits, and opposable thumb
    const palm = smooth(
      [L(-0.24, 0.44), L(0.62, 0.54), L(0.78, 0.06), L(0.62, -0.46), L(-0.2, -0.4)],
      true,
      2
    );
    crayonSkin(p, palm, skin, s, { edge: 0, maxRows: 10, seed: 'hpalm' });
    const spreads: Array<[number, number, number]> = [
      [-0.45, 1.58, 0.26],
      [-0.14, 1.78, 0.27],
      [0.17, 1.68, 0.26],
      [0.46, 1.42, 0.23],
    ];
    for (let i = 0; i < spreads.length; i++) {
      const [vy, len, fw] = spreads[i];
      const base = L(0.52, vy * 0.84);
      const mid = L(lerp(0.52, len, 0.54), vy * 1.08);
      const tip = L(len, vy * 1.28);
      const digit = smooth(thicken([base, mid, tip], [fw * radius * 1.15, fw * radius, fw * radius * 0.78]), true, 1);
      crayonSkin(p, digit, i === 3 ? shade(skin, -0.05) : skin, s, {
        edge: 0,
        maxRows: 7,
        shadow: false,
        seed: `cnt${i}`,
      });
      // open-base arch outline so digits fuse cleanly into the palm without sausage rings
      const hw = fw * 0.52;
      p.pen(
        smooth(
          [
            L(0.56, vy * 0.84 - hw),
            L(lerp(0.56, len, 0.6), vy * 1.1 - hw * 0.9),
            L(len + fw * 0.34, vy * 1.28),
            L(lerp(0.56, len, 0.6), vy * 1.1 + hw * 0.9),
            L(0.56, vy * 0.84 + hw),
          ],
          false,
          1
        ),
        { ink: inkCol, w: lw * 0.76, p: 0.82, dots: false, hand: 0.12 }
      );
    }
    p.pen(smooth([L(-0.22, -0.38), L(-0.24, 0.42), L(0.58, 0.52)], false, 1), {
      ink: inkCol,
      w: lw * 0.82,
      p: 0.82,
      dots: false,
    });
    // palm heart & thenar life-line creases
    p.pencil(smooth([L(0.46, -0.26), L(0.38, 0.08), L(0.44, 0.38)], false, 1), inkCol, {
      w: lw * 0.48,
      p: 0.45,
      hand: 0.14,
    });
    const thBase = L(0.14, -0.3);
    const thMid = L(0.48, -0.74);
    const thTip = L(0.84, -1.08);
    const thumb = smooth(thicken([thBase, thMid, thTip], [radius * 0.38, radius * 0.3, radius * 0.23]), true, 1);
    if (between) between();
    crayonSkin(p, thumb, skin, s, { edge: 0, maxRows: 7, shadow: false, seed: 'cntth' });
    p.pen(smooth([L(-0.18, -0.38), L(0.18, -0.52), L(0.78, -1.16), L(0.92, -1.0), L(0.46, -0.44)], false, 1), {
      ink: inkCol,
      w: lw * 0.78,
      p: 0.82,
      dots: false,
    });
    return;
  }

  if (pose === 'point') {
    // three stepped curled fingers tucked beneath the extended index finger
    const curled = smooth(
      [
        L(-0.24, 0.38),
        L(0.42, 0.52),
        L(0.88, 0.46),
        L(0.98, 0.28),
        L(1.04, 0.12),
        L(0.98, -0.06),
        L(0.56, -0.26),
        L(-0.2, -0.28),
      ],
      true,
      1
    );
    crayonSkin(p, curled, shade(skin, -0.06), s, { edge: 1.55, maxRows: 9, seed: 'ptf' });
    p.pen([L(0.52, 0.14), L(0.96, 0.1)], { ink: inkCol, w: lw * 0.62, p: 0.68, dots: false });
    p.pen([L(0.48, 0.31), L(0.9, 0.28)], { ink: inkCol, w: lw * 0.58, p: 0.64, dots: false });

    if (between) between();

    // unified dorsum flowing seamlessly into 2-joint extended index finger
    const dorsumIndex = smooth(
      [
        L(-0.24, 0.08),
        L(0.38, 0.02),
        L(0.58, -0.04),
        L(1.22, -0.06),
        L(1.86, -0.14),
        L(1.88, -0.34),
        L(1.2, -0.38),
        L(0.52, -0.42),
        L(-0.22, -0.34),
      ],
      true,
      1
    );
    crayonSkin(p, dorsumIndex, skin, s, { edge: 1.6, maxRows: 9, seed: 'pti' });
    // warm knuckle blush & fingernail hint
    p.scribble(ellipse(...L(0.54, -0.22), radius * 0.22, radius * 0.14, 10), {
      color: C.coral,
      w: Math.max(1.4, 2 * s),
      p: 0.38,
      alpha: 0.38,
      maxRows: 4,
    });
    if (radius >= 11) {
      p.pen([L(1.66, -0.31), L(1.82, -0.29), L(1.8, -0.19)], {
        ink: nailCol,
        w: lw * 0.52,
        p: 0.72,
        dots: false,
      });
    }
    // opposable thumb locking over curled middle phalange
    const thShape = smooth(
      thicken([L(0.08, -0.16), L(0.58, -0.5), L(0.96, -0.24)], [radius * 0.38, radius * 0.31, radius * 0.24]),
      true,
      1
    );
    crayonSkin(p, thShape, skin, s, { edge: 1.5, maxRows: 7, shadow: false, seed: 'ptt' });
    return;
  }

  if (pose === 'pinch') {
    // stepped curled middle & ring tripod shelf underneath, then instrument shaft, then arched index & pinching thumb
    const tripodShelf = smooth(
      [
        L(-0.26, 0.36),
        L(0.36, 0.52),
        L(0.9, 0.44),
        L(1.12, 0.2),
        L(1.16, -0.02),
        L(0.74, -0.22),
        L(-0.22, -0.28),
      ],
      true,
      1
    );
    crayonSkin(p, tripodShelf, shade(skin, -0.06), s, { edge: 1.55, maxRows: 9, seed: 'pnb' });
    p.pen([L(0.54, 0.24), L(1.0, 0.18)], { ink: inkCol, w: lw * 0.6, p: 0.66, dots: false });
    p.pen([L(0.46, 0.38), L(0.86, 0.35)], { ink: inkCol, w: lw * 0.56, p: 0.6, dots: false });

    if (between) between();

    // continuous dorsum arching through MCP & PIP joints down onto the writing shaft
    const dorsumIdx = smooth(
      [
        L(-0.24, 0.04),
        L(0.32, -0.04),
        L(0.78, -0.22),
        L(1.24, 0.04),
        L(1.36, -0.12),
        L(0.88, -0.48),
        L(0.36, -0.44),
        L(-0.22, -0.32),
      ],
      true,
      1
    );
    crayonSkin(p, dorsumIdx, skin, s, { edge: 1.55, maxRows: 8, seed: 'pni' });
    // opposable thumb + plump thenar pad pinching up against the shaft
    const thm = smooth(
      thicken([L(0.02, -0.06), L(0.56, -0.44), L(1.12, -0.14)], [radius * 0.4, radius * 0.33, radius * 0.25]),
      true,
      1
    );
    crayonSkin(p, thm, skin, s, { edge: 1.5, maxRows: 7, shadow: false, seed: 'pnt' });
    p.scribble(ellipse(...L(0.52, -0.28), radius * 0.22, radius * 0.14, 10), {
      color: C.coral,
      w: Math.max(1.4, 2 * s),
      p: 0.4,
      alpha: 0.4,
      maxRows: 4,
    });
    return;
  }

  if (pose === 'open') {
    // graceful 3/4 open gesture (listening, typing, cradling prism): stepped fanned digits + raised opposable thumb
    const fanHand = smooth(
      [
        L(-0.24, 0.36),
        L(0.34, 0.48),
        L(1.16, 0.44),
        L(1.38, 0.26),
        L(1.54, 0.04),
        L(1.48, -0.22),
        L(0.74, -0.34),
        L(0.86, -0.74),
        L(0.64, -0.88),
        L(0.28, -0.62),
        L(0.04, -0.36),
        L(-0.22, -0.32),
      ],
      true,
      1
    );
    crayonSkin(p, fanHand, skin, s, { edge: 1.6, maxRows: 10, seed: 'hndopen' });
    p.scribble(ellipse(...L(0.64, -0.02), radius * 0.25, radius * 0.17, 10), {
      color: C.coral,
      w: Math.max(1.4, 2.1 * s),
      p: 0.38,
      alpha: 0.36,
      maxRows: 4,
    });
    for (const [uTip, vTip, vBase] of [
      [1.46, -0.09, -0.11],
      [1.42, 0.14, 0.11],
      [1.24, 0.33, 0.29],
    ] as const) {
      p.pen([L(uTip, vTip), L(0.66, vBase)], {
        ink: inkCol,
        w: lw * 0.58,
        p: 0.66,
        dots: false,
        hand: 0.12,
      });
    }
    p.pen([L(0.52, -0.32), L(0.26, -0.06)], { ink: inkCol, w: lw * 0.5, p: 0.48, dots: false });
    if (between) between();
    return;
  }

  if (pose === 'grip') {
    // wrapped fist grip: inner palm heel behind the tool/handle, four scalloped curled fingers & locking thumb in front
    const heel = smooth(
      [L(-0.26, 0.34), L(0.36, 0.42), L(0.52, -0.02), L(0.34, -0.36), L(-0.24, -0.3)],
      true,
      1
    );
    crayonSkin(p, heel, shade(skin, -0.06), s, { edge: 1.5, maxRows: 7, shadow: false, seed: 'grphl' });

    if (between) between();

    const fingers = smooth(
      [
        L(0.08, 0.42),
        L(0.76, 0.48),
        L(1.06, 0.34),
        L(1.16, 0.14),
        L(1.2, -0.08),
        L(1.12, -0.3),
        L(0.56, -0.36),
        L(-0.08, -0.24),
      ],
      true,
      1
    );
    crayonSkin(p, fingers, skin, s, { edge: 1.6, maxRows: 9, seed: 'grpfg' });
    p.scribble(ellipse(...L(0.66, 0.04), radius * 0.24, radius * 0.18, 10), {
      color: C.coral,
      w: Math.max(1.4, 2 * s),
      p: 0.38,
      alpha: 0.38,
      maxRows: 4,
    });
    for (const k of [-0.1, 0.1, 0.28]) {
      p.pen([L(1.14, k), L(0.54, k + 0.03)], {
        ink: inkCol,
        w: lw * 0.6,
        p: 0.68,
        dots: false,
        hand: 0.12,
      });
    }
    const lockThumb = smooth(
      thicken([L(-0.04, -0.2), L(0.46, -0.56), L(0.92, -0.28)], [radius * 0.38, radius * 0.32, radius * 0.25]),
      true,
      1
    );
    crayonSkin(p, lockThumb, skin, s, { edge: 1.5, maxRows: 6, shadow: false, seed: 'grpth' });
    return;
  }

  // 'rest': relaxed hanging or lap-resting hand with staggered gently curved fingers and soft thumb along index
  const restHand = smooth(
    [
      L(-0.24, 0.34),
      L(0.32, 0.44),
      L(0.98, 0.38),
      L(1.24, 0.18),
      L(1.36, -0.04),
      L(1.3, -0.26),
      L(0.72, -0.34),
      L(0.86, -0.62),
      L(0.66, -0.74),
      L(0.28, -0.54),
      L(0.04, -0.34),
      L(-0.22, -0.3),
    ],
    true,
    1
  );
  crayonSkin(p, restHand, skin, s, { edge: 1.6, maxRows: 10, seed: 'hndrest' });
  p.scribble(ellipse(...L(0.62, -0.02), radius * 0.24, radius * 0.16, 10), {
    color: C.coral,
    w: Math.max(1.4, 2 * s),
    p: 0.36,
    alpha: 0.35,
    maxRows: 4,
  });
  for (const [uTip, k] of [
    [1.3, -0.1],
    [1.22, 0.09],
    [1.06, 0.26],
  ] as const) {
    p.pen([L(uTip, k), L(0.62, k + 0.03)], {
      ink: inkCol,
      w: lw * 0.56,
      p: 0.62,
      dots: false,
      hand: 0.12,
    });
  }
  p.pen([L(0.5, -0.3), L(0.26, -0.08)], { ink: inkCol, w: lw * 0.48, p: 0.46, dots: false });
  if (between) between();
}

/** Era-authentic hand-crafted footwear: bare feet, ancient sandals, slippers, turnshoes, buckled shoes, oxfords, or sneakers. */
export function drawCraftedShoe(
  p: Painter,
  ankle: Pt,
  groundY: number,
  side: 1 | -1,
  s: number,
  kind: ShoeKind,
  o: { skin: string; main: string; accent: string; seed?: string }
): void {
  const X = (dx: number) => ankle[0] + side * dx * s;
  const Y = (dy: number) => groundY + dy * s;

  if (kind === 'bare' || kind === 'sandal') {
    const footPoly = smooth(
      [
        [X(-15), Y(-22)],
        [X(10), Y(-22)],
        [X(28), Y(-11)],
        [X(42), Y(-5)],
        [X(38), Y(0)],
        [X(-16), Y(0)],
        [X(-19), Y(-10)],
      ],
      true,
      2
    );
    crayonSkin(p, footPoly, o.skin, s, { edge: 1.75, maxRows: 9, seed: o.seed });
    // toe division lines
    for (let i = 0; i < 3; i++) {
      p.pen(
        [
          [X(28 + i * 3.5), Y(-6 + i * 0.6)],
          [X(36 + i * 3), Y(-2 + i * 0.5)],
        ],
        { ink: skinInkOf(o.skin), w: clamp(1.1 * s, 0.7, 1.6), p: 0.65, dots: false }
      );
    }
    if (kind === 'sandal') {
      const leather = '#7a4528';
      const leatherInk = shade(leather, -0.5);
      // tanned leather sole under the foot
      p.wax([[X(-17), Y(0)], [X(40), Y(0)]], leather, { w: clamp(4.2 * s, 2.0, 6.8), p: 0.95, hand: 0.15 });
      p.liner([[X(-17), Y(1.2)], [X(40), Y(1.2)]], leatherInk, { w: clamp(1.4 * s, 0.8, 2.2), p: 0.85 });
      // criss-cross instep & toe-post straps + ankle wrap
      p.wax([[X(-14), Y(-19)], [X(12), Y(-19)]], leather, { w: clamp(3.4 * s, 1.6, 5.2), p: 0.92, hand: 0.15 });
      p.wax([[X(-8), Y(-18)], [X(22), Y(-2)]], leather, { w: clamp(3.0 * s, 1.5, 4.6), p: 0.92, hand: 0.15 });
      p.wax([[X(10), Y(-18)], [X(-4), Y(-2)]], o.accent, { w: clamp(2.4 * s, 1.2, 3.8), p: 0.88, hand: 0.15 });
      p.pen([[X(26), Y(-9)], [X(31), Y(-1)]], { ink: leatherInk, w: clamp(1.3 * s, 0.8, 2.0), p: 0.8, dots: false });
    }
    return;
  }

  if (kind === 'khuff') {
    // pointed Abbasid / Han / Asian embroidered slipper with slightly upturned toe
    const slipper = smooth(
      [
        [X(-16), Y(-20)],
        [X(11), Y(-20)],
        [X(28), Y(-10)],
        [X(45), Y(-13)],
        [X(42), Y(-2)],
        [X(22), Y(0)],
        [X(-17), Y(0)],
      ],
      true,
      2
    );
    crayonCloth(p, slipper, o.main, s, { edge: 1.8, maxRows: 9, hatch: false, seed: o.seed });
    p.wax([[X(-15), Y(0)], [X(36), Y(0)]], shade(o.main, -0.42), { w: clamp(3.0 * s, 1.5, 4.8), p: 0.94, hand: 0.12 });
    p.wax([[X(6), Y(-16)], [X(24), Y(-9)]], o.accent, { w: clamp(2.6 * s, 1.3, 4.2), p: 0.9, hand: 0.2 });
    return;
  }

  const heeled = kind === 'buckled' || kind === 'victorian';
  const shoePoly = smooth(
    [
      [X(-17), Y(kind === 'victorian' || kind === 'turnshoe' ? -28 : -23)],
      [X(11), Y(kind === 'victorian' ? -28 : -23)],
      [X(25), Y(-13)],
      [X(42), Y(-7)],
      [X(39), Y(0)],
      [X(12), Y(0)],
      [X(3), Y(heeled ? -4 : -1.5)],
      [X(-4), Y(0)],
      [X(-18), Y(0)],
    ],
    true,
    2
  );
  crayonCloth(p, shoePoly, o.main, s, { edge: 1.85, maxRows: 10, hatch: false, seed: o.seed });

  if (kind === 'sneaker') {
    // crisp cream rubber cupsole, toe cap, and side stripe
    p.wax([[X(-17), Y(-1.5)], [X(40), Y(-1.5)]], C.ivory, { w: clamp(4.2 * s, 2.0, 6.8), p: 0.96, hand: 0.1 });
    p.liner([[X(-17), Y(0.5)], [X(40), Y(0.5)]], shade(o.main, -0.5), { w: clamp(1.3 * s, 0.8, 2.0), p: 0.82 });
    p.wax([[X(-4), Y(-14)], [X(18), Y(-8)]], o.accent, { w: clamp(3.0 * s, 1.5, 4.8), p: 0.9, hand: 0.15 });
    for (let i = 0; i < 2; i++) {
      p.pen([[X(11 + i * 6), Y(-19 + i * 3)], [X(16 + i * 6), Y(-15 + i * 3)]], {
        ink: C.ivory,
        w: clamp(1.4 * s, 0.8, 2.2),
        p: 0.9,
        dots: false,
      });
    }
    return;
  }

  // leather sole & heel welt
  p.wax([[X(-17), Y(-0.5)], [X(39), Y(-0.5)]], shade(o.main, -0.45), {
    w: clamp(3.2 * s, 1.6, 5.2),
    p: 0.95,
    hand: 0.12,
  });

  if (kind === 'buckled') {
    const bx = X(15);
    const by = Y(-14);
    const bkl: Pt[] = [
      [bx - 5 * s, by - 4 * s],
      [bx + 5 * s, by - 4 * s],
      [bx + 5 * s, by + 4 * s],
      [bx - 5 * s, by + 4 * s],
    ];
    p.scribble(bkl, { color: C.brass, w: Math.max(1.5, 2.4 * s), p: 0.95, maxRows: 5 });
    p.outline(bkl, { ink: shade(C.brass, -0.5), w: clamp(1.2 * s, 0.75, 1.9), p: 0.85 });
  } else if (kind === 'turnshoe') {
    p.wax([[X(-17), Y(-26)], [X(12), Y(-25)]], shade(o.main, 0.16), {
      w: clamp(3.4 * s, 1.6, 5.2),
      p: 0.88,
      hand: 0.2,
    });
  } else {
    // oxford / victorian laces or button glints + toe sheen
    p.pencil([[X(24), Y(-9)], [X(34), Y(-6)]], mix(o.main, C.ivory, 0.38), {
      w: clamp(2.0 * s, 1.0, 3.2),
      p: 0.62,
      hand: 0.15,
    });
    for (let i = 0; i < 2; i++) {
      p.dot(X(12 + i * 5), Y(-19 + i * 3.5), Math.max(0.9, 1.5 * s), kind === 'victorian' ? C.brass : shade(o.main, 0.35), 0.88);
    }
  }
}

/** Soft layered crayon + colored-pencil collar/border trim clipped or stroked cleanly. */
export function embroiderLine(
  p: Painter,
  pts: Pt[],
  color: string,
  w: number,
  s: number,
  accent?: string
): void {
  if (pts.length < 2) return;
  p.wax(pts, color, { w: w * s, p: 0.9, hand: 0.22 });
  if (accent) {
    p.pencil(pts, accent, { w: Math.max(1.0, w * 0.34 * s), p: 0.74, hand: 0.25 });
  }
}

/** Inset highlight or shadow patch shrunk cleanly inside a parent shape. */
export function innerPatch(shape: Pt[], d: number): Pt[] {
  return shrink(shape, d);
}
