/**
 * Living creatures and atmospheric micro-life powered by 12fps live() stroke layers
 * and 60fps 32-bone GPU Rigs (butterflies with 3D wing foreshortening, twinkling
 * fireflies and sunbeam motes, rising curling steam/smoke, articulated birds, cats, rabbits).
 */
import { Pt, ellipse, smooth, tube } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, lerp, rng } from '../engine/rng';
import { castShadow } from './paint';

type Region = { x0: number; x1: number; y0: number; y1: number };

/** A butterfly redrawn at 12fps with true 3D wing foreshortening along a wandering harmonic path. */
export function butterfly(
  p: Painter,
  name: string,
  x: number,
  y: number,
  s: number,
  o: { color?: string; spot?: string; rho?: number; range?: [number, number]; period?: number; phase?: number } = {}
): void {
  const R = rng('butterfly', name);
  const ph = (o.phase ?? R()) * TAU;
  const [ax, ay] = o.range ?? [s * 7, s * 3];
  const per = o.period ?? 16 + R() * 8;
  const color = o.color ?? C.marigold;
  const spot = o.spot ?? shade(color, -0.35);

  p.live(name, { rho: o.rho ?? 1, anim: { pivot: [x, y], rot: [0.02, 8, 0] } }, (lp, t) => {
    const w = (TAU * t) / per + ph;
    const bx = x + ax * (0.62 * Math.sin(w) + 0.38 * Math.sin(w * 1.73 + 1.1));
    const by = y + ay * (0.58 * Math.cos(w * 0.87 + 0.5) + 0.42 * Math.sin(w * 2.13));
    const flap = Math.max(0.18, Math.abs(Math.cos(t * 8.5 + ph)));
    const tilt = Math.sin(w * 1.1) * 0.25;
    for (const side of [-1, 1]) {
      const fx = bx + side * s * 0.52 * flap;
      const fy = by - s * 0.26 + side * tilt * s * 0.2;
      const fore = ellipse(fx, fy, s * 0.56 * flap, s * 0.4, 10, side * -0.45);
      const hind = ellipse(bx + side * s * 0.36 * flap, by + s * 0.28, s * 0.34 * flap, s * 0.28, 8, side * 0.35);
      lp.scribble(hind, { color: shade(color, -0.1), w: Math.max(2.4, s * 0.22), p: 0.88, angle: 40, maxRows: 5, hand: 0.25, boil: 0.35 });
      lp.scribble(fore, { color, w: Math.max(2.6, s * 0.24), p: 0.94, angle: 40, maxRows: 6, hand: 0.25, boil: 0.35 });
      if (flap > 0.45) lp.dot(fx + side * s * 0.1 * flap, fy - s * 0.06, Math.max(1.2, s * 0.12), spot, 0.9);
      lp.liner(fore, 'dark', { w: 1.0, p: 0.78, closed: true, hand: 0.2, boil: 0.35 });
    }
    lp.wax([[bx, by - s * 0.32], [bx, by + s * 0.4]], C.night, { w: Math.max(1.8, s * 0.15), p: 1, hand: 0.15, boil: 0.3 });
  });
}

/** 12fps live fireflies: twinkling gel points with delicate pencil star rays (zero digital light()). */
export function fireflies(p: Painter, name: string, region: Region, n: number, o: { rho?: number; color?: string; groups?: number } = {}): void {
  const R = rng('fireflies', name);
  const color = o.color ?? '#ffe27a';
  const bugs = Array.from({ length: n }, () => ({
    x: lerp(region.x0, region.x1, R()),
    y: lerp(region.y0, region.y1, R()),
    ax: 18 + R() * 26,
    ay: 12 + R() * 18,
    sp: 0.35 + R() * 0.45,
    ph: R() * TAU,
    blinkSp: 1.4 + R() * 1.8,
  }));
  const cx = (region.x0 + region.x1) * 0.5;
  const cy = (region.y0 + region.y1) * 0.5;
  p.live(name, { rho: o.rho ?? 1, anim: { pivot: [cx, cy], pulse: [6, 0, 0.85] } }, (lp, t) => {
    for (const b of bugs) {
      const glow = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * b.blinkSp + b.ph), 2);
      const bx = b.x + Math.sin(t * b.sp + b.ph) * b.ax + Math.cos(t * b.sp * 1.7) * b.ax * 0.3;
      const by = b.y + Math.cos(t * b.sp * 0.83 + b.ph) * b.ay;
      if (glow > 0.35) {
        const r = 5 + glow * 8;
        lp.pencil([[bx - r, by], [bx + r, by]], color, { w: 1.4, p: glow * 0.6, alpha: glow * 0.65, hand: 0.2, boil: 0.3 });
        lp.pencil([[bx, by - r], [bx, by + r]], color, { w: 1.4, p: glow * 0.6, alpha: glow * 0.65, hand: 0.2, boil: 0.3 });
      }
      lp.dot(bx, by, 1.8 + glow * 1.6, '#fff8d4', 0.45 + glow * 0.55);
    }
  });
}

/** 12fps live dust or chalk motes drifting slowly through a sunbeam or room. */
export function motes(p: Painter, name: string, region: Region | Pt[], n: number, o: { rho?: number; color?: string; groups?: number; size?: number } = {}): void {
  const R = rng('motes', name);
  const color = o.color ?? C.ivory;
  const size = o.size ?? 2.2;
  const pick = (): Pt => {
    if (Array.isArray(region)) {
      const [a, b, c, d] = region;
      const u = R();
      const v = R();
      const top: Pt = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const bot: Pt = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
      return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
    }
    return [region.x0 + R() * (region.x1 - region.x0), region.y0 + R() * (region.y1 - region.y0)];
  };
  const specks = Array.from({ length: n }, () => {
    const [x, y] = pick();
    return { x, y, r: size * (0.55 + R() * 0.75), ph: R() * TAU, sp: 0.3 + R() * 0.45 };
  });
  const cx = specks.reduce((s, q) => s + q.x, 0) / Math.max(1, specks.length);
  const cy = specks.reduce((s, q) => s + q.y, 0) / Math.max(1, specks.length);
  p.live(name, { rho: o.rho ?? 1, anim: { pivot: [cx, cy], pulse: [8, 0, 0.9] } }, (lp, t) => {
    for (const m of specks) {
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.9 + m.ph));
      const mx = m.x + Math.sin(t * m.sp + m.ph) * 9;
      const my = m.y + Math.cos(t * m.sp * 0.7 + m.ph) * 12;
      lp.dot(mx, my, m.r, color, a * 0.85);
    }
  });
}

/** 12fps live curling steam or incense smoke rising continuously. */
export function steam(p: Painter, name: string, x: number, y: number, h: number, o: { rho?: number; color?: string } = {}): void {
  const R = rng('steam', name);
  const color = o.color ?? C.ivory;
  const ph0 = R() * TAU;
  p.live(name, { rho: o.rho ?? 1, anim: { pivot: [x, y], rot: [0.02, 7, 0] } }, (lp, t) => {
    for (let k = 0; k < 2; k++) {
      const dx = (k - 0.5) * h * 0.22;
      const pts: Pt[] = [];
      for (let i = 0; i <= 7; i++) {
        const f = i / 7;
        const curl = Math.sin(f * 5.6 - t * 2.2 + ph0 + k * 2.1) * h * 0.1 * (0.35 + f);
        pts.push([x + dx + curl, y - f * h]);
      }
      lp.pencil(smooth(pts, false, 1), color, {
        w: Math.max(2.6, h * 0.075),
        p: 0.45 - k * 0.1,
        alpha: 0.52 - k * 0.12,
        hand: 0.35,
        boil: 0.4,
      });
    }
  });
}

/** A sleeping or resting cat articulated with a 60fps GPU Rig (breathing body, wagging tail, ears). */
export function catRig(
  p: Painter,
  name: string,
  x: number,
  y: number,
  s: number,
  o: { color?: string; rho?: number; f?: 1 | -1 } = {}
): void {
  const prev = p.layerName;
  const f = o.f ?? 1;
  const col = o.color ?? C.tangerine;
  const { rig } = p.puppet(name, { rho: o.rho ?? 1, anim: { pivot: [x, y], group: name } });
  const body = rig.bone('body', { at: [x, y - s * 0.35] });
  const head = rig.bone('head', { parent: body, at: [x + f * s * 0.62, y - s * 0.52] });
  const tail = rig.chainBones('tail', [
    [x - f * s * 0.6, y - s * 0.28],
    [x - f * s * 1.05, y - s * 0.42],
    [x - f * s * 1.32, y - s * 0.72],
  ], body);

  castShadow(p, x, y + s * 0.06, s * 0.95, s * 0.22);
  const darkCat = col === C.charcoal;
  const lineInk = darkCat ? C.night : shade(col, -0.52);
  p.bind(rig.rigid(body), () => {
    // sculpted loafing cat torso with rounded hind haunch & tucked front paws
    const torso = smooth(
      [
        [x - f * s * 0.72, y - s * 0.08],
        [x - f * s * 0.76, y - s * 0.44],
        [x - f * s * 0.36, y - s * 0.74],
        [x + f * s * 0.28, y - s * 0.68],
        [x + f * s * 0.58, y - s * 0.38],
        [x + f * s * 0.66, y - s * 0.06],
        [x + f * s * 0.24, y - s * 0.02],
        [x - f * s * 0.34, y - s * 0.02],
      ],
      true,
      2
    );
    p.lay(torso, [col, shade(col, darkCat ? 0.12 : -0.18)], { w: Math.max(3.5, s * 0.22), p: 0.92, angle: 16 });
    if (!darkCat) {
      p.clip(torso, () => {
        for (let i = 0; i < 3; i++) {
          const sx = x - f * s * (0.34 - i * 0.22);
          p.pen(
            smooth(
              [
                [sx, y - s * 0.72],
                [sx - f * s * 0.06, y - s * 0.46],
                [sx + f * s * 0.02, y - s * 0.28],
              ],
              false,
              1
            ),
            { ink: shade(col, -0.32), w: Math.max(1.4, s * 0.055), p: 0.72, dots: false }
          );
        }
      });
    }
    p.outline(torso, { ink: lineInk, w: 1.45, p: 0.82 });
    // hind haunch fold & tucked front paw
    p.pen(
      smooth(
        [
          [x - f * s * 0.22, y - s * 0.05],
          [x - f * s * 0.16, y - s * 0.34],
          [x - f * s * 0.46, y - s * 0.42],
        ],
        false,
        1
      ),
      { ink: lineInk, w: 1.2, p: 0.72, dots: false }
    );
    const paw = ellipse(x + f * s * 0.58, y - s * 0.06, s * 0.13, s * 0.07, 10);
    p.scribble(paw, { color: darkCat ? shade(col, 0.22) : mix(col, C.ivory, 0.35), w: Math.max(2, s * 0.09), p: 0.9, maxRows: 4 });
    p.outline(paw, { ink: lineInk, w: 1.15, p: 0.76 });
  });
  p.bind(rig.rigid(head), () => {
    const hx = x + f * s * 0.62;
    const hy = y - s * 0.56;
    const hd = smooth(
      [
        [hx - s * 0.34, hy + s * 0.02],
        [hx - s * 0.28, hy - s * 0.22],
        [hx + f * s * 0.04, hy - s * 0.3],
        [hx + s * 0.3, hy - s * 0.2],
        [hx + s * 0.36, hy + s * 0.04],
        [hx + s * 0.22, hy + s * 0.22],
        [hx, hy + s * 0.26],
        [hx - s * 0.22, hy + s * 0.2],
      ],
      true,
      2
    );
    for (const side of [-1, 1]) {
      const ear: Pt[] = [
        [hx + side * s * 0.11, hy - s * 0.22],
        [hx + side * s * 0.27, hy - s * 0.5],
        [hx + side * s * 0.32, hy - s * 0.12],
      ];
      p.scribble(ear, { color: col, w: Math.max(2.2, s * 0.13), p: 0.92, maxRows: 5 });
      const inner: Pt[] = [
        [hx + side * s * 0.15, hy - s * 0.21],
        [hx + side * s * 0.25, hy - s * 0.41],
        [hx + side * s * 0.28, hy - s * 0.16],
      ];
      p.scribble(inner, { color: C.blush, w: Math.max(1.6, s * 0.08), p: 0.85, maxRows: 4 });
      p.outline(ear, { ink: lineInk, w: 1.3, p: 0.82 });
    }
    p.lay(hd, [col, shade(col, darkCat ? 0.14 : 0.1)], { w: Math.max(3, s * 0.18), p: 0.92 });
    p.outline(hd, { ink: lineInk, w: 1.45, p: 0.84 });
    // peaceful curved sleeping eye, blush nose, and fine whiskers
    p.pen(
      smooth(
        [
          [hx + f * s * 0.02, hy - s * 0.03],
          [hx + f * s * 0.12, hy + s * 0.02],
          [hx + f * s * 0.21, hy - s * 0.03],
        ],
        false,
        1
      ),
      { ink: darkCat ? C.ivory : 'dark', w: 1.3, p: 0.85, dots: false }
    );
    p.dot(hx + f * s * 0.26, hy + s * 0.07, Math.max(1.3, s * 0.042), C.blush, 0.95);
    for (const dy of [-0.02, 0.04]) {
      p.pen(
        [
          [hx + f * s * 0.22, hy + s * (0.1 + dy)],
          [hx + f * s * 0.48, hy + s * (0.07 + dy * 1.8)],
        ],
        { ink: darkCat ? C.ash : 'sepia', w: 0.9, p: 0.6, dots: false, wobble: 0 }
      );
    }
  });
  p.bind(rig.chain(tail), () => {
    const tTube = tube([
      [x - f * s * 0.58, y - s * 0.24, s * 0.115],
      [x - f * s * 1.02, y - s * 0.38, s * 0.095],
      [x - f * s * 1.3, y - s * 0.7, s * 0.075],
    ]);
    p.scribble(tTube.poly, { color: shade(col, darkCat ? 0.08 : -0.14), w: Math.max(2.6, s * 0.14), p: 0.92, maxRows: 6 });
    p.outline(tTube.poly, { ink: lineInk, w: 1.3, p: 0.8 });
  });
  p.hot(name, ellipse(x, y - s * 0.4, s * 1.2, s * 0.7, 14));
  p.tick((t, env) => {
    const pk = env.poked(name);
    const breath = 1 + 0.045 * Math.sin(t * 2.1);
    rig.set(body, { sy: breath, ty: -pk * s * 0.12 });
    rig.set(head, { rot: 0.06 * Math.sin(t * 1.3) + pk * 0.22 * Math.sin(t * 14) });
    rig.set(tail[0], { rot: 0.14 * Math.sin(t * 1.8) + pk * 0.35 * Math.sin(t * 12) });
    rig.set(tail[1], { rot: 0.22 * Math.sin(t * 1.8 - 0.7) });
    rig.set(tail[2], { rot: 0.26 * Math.sin(t * 1.8 - 1.4) });
  });
  p.layer(prev);
}

/** Articulated bird (eagle, ibis, macaw, seagull) with 60fps GPU Rig wingbeat. */
export function birdRig(
  p: Painter,
  name: string,
  x: number,
  y: number,
  s: number,
  o: { color?: string; wing?: string; rho?: number; f?: 1 | -1; speed?: number } = {}
): void {
  const prev = p.layerName;
  const f = o.f ?? 1;
  const col = o.color ?? C.ivory;
  const wingC = o.wing ?? shade(col, -0.2);
  const sp = o.speed ?? 3.6;
  const isMacaw = name.startsWith('macaw');
  const isIbis = name === 'ibis';
  const isRaptor = name === 'osprey' || col === C.midnight;
  const outlineInk = isRaptor ? '#141222' : 'dark';
  const rimCol = '#f7af52';

  const { rig } = p.puppet(name, { rho: o.rho ?? 0.85, anim: { pivot: [x, y], group: name } });
  const body = rig.bone('body', { at: [x, y] });
  const wingL = rig.bone('wingL', { parent: body, at: [x - f * s * 0.08, y - s * 0.06] });
  const wingR = rig.bone('wingR', { parent: body, at: [x + f * s * 0.08, y - s * 0.06] });

  const B = (u: number, v: number): Pt => [x + f * u * s, y + v * s];

  // 1. far wing: cambered leading wrist bend + fanned primary flight-feather tips
  p.bind(rig.rigid(wingL), () => {
    const farWing = smooth(
      [
        B(-0.08, -0.05),
        B(-0.42, -0.44),
        B(-0.84, -0.62),
        B(-1.16, -0.44),
        B(-1.02, -0.31),
        B(-1.14, -0.22),
        B(-0.94, -0.15),
        B(-1.02, -0.06),
        B(-0.56, 0.04),
        B(-0.22, 0.07),
      ],
      true,
      1
    );
    const farBase = isMacaw ? wingC : isRaptor ? '#27233a' : shade(wingC, -0.08);
    p.scribble(farWing, { color: farBase, w: Math.max(2.4, s * 0.15), p: 0.9, maxRows: 7 });
    if (isMacaw) {
      const covert = smooth([B(-0.1, -0.05), B(-0.42, -0.38), B(-0.74, -0.36), B(-0.34, 0.03)], true, 1);
      p.scribble(covert, { color: C.marigold, w: Math.max(2, s * 0.12), p: 0.9, maxRows: 5 });
    } else if (isRaptor) {
      p.pencil([B(-0.12, -0.08), B(-0.44, -0.43), B(-0.86, -0.6)], rimCol, { w: 1.35, p: 0.72, hand: 0.1 });
    }
    p.outline(farWing, { ink: outlineInk, w: 1.25, p: 0.82 });
  });

  // 2. sculpted avian body, species tail/trailing legs, distinct head, eye gleam & authentic bill
  p.bind(rig.rigid(body), () => {
    if (isMacaw) {
      // long streaming scarlet & cobalt macaw tail feathers
      p.wax([B(-0.38, 0.04), B(-0.92, 0.14), B(-1.42, 0.24)], wingC, { w: Math.max(2.2, s * 0.1), p: 0.94, hand: 0.1 });
      p.wax([B(-0.36, 0.01), B(-0.86, 0.07), B(-1.28, 0.13)], col, { w: Math.max(2.4, s * 0.11), p: 0.95, hand: 0.1 });
      p.liner([B(-0.38, 0.04), B(-1.4, 0.24)], outlineInk, { w: 1.05, p: 0.75 });
    } else {
      // fanned tail feathers (+ trailing black legs on sacred ibis)
      const tailLen = isRaptor ? -0.88 : -0.78;
      const tailSpread = isRaptor ? 0.2 : 0.16;
      const tailPoly = smooth(
        [
          B(-0.34, -0.04),
          B(tailLen, -tailSpread),
          B(tailLen - 0.06, 0.02),
          B(tailLen + 0.02, tailSpread),
          B(-0.34, 0.09),
        ],
        true,
        1
      );
      p.scribble(tailPoly, {
        color: isRaptor ? '#2a243b' : isIbis ? C.ivory : mix(col, wingC, 0.25),
        w: Math.max(2, s * 0.12),
        p: 0.9,
        maxRows: 5,
      });
      p.outline(tailPoly, { ink: outlineInk, w: 1.15, p: 0.8 });
      if (isIbis) {
        p.liner([B(-0.38, 0.08), B(-0.96, 0.16)], C.charcoal, { w: Math.max(1.3, s * 0.055), p: 0.9 });
        p.liner([B(-0.38, 0.11), B(-0.92, 0.2)], C.charcoal, { w: Math.max(1.2, s * 0.05), p: 0.88 });
      }
    }

    // streamlined breast-to-tail teardrop torso
    const torsoPoly = smooth(
      [
        B(-0.46, 0.02),
        B(-0.18, -0.17),
        B(0.24, -0.18),
        B(0.5, -0.08),
        B(0.42, 0.14),
        B(0.08, 0.21),
        B(-0.28, 0.13),
      ],
      true,
      2
    );
    const bodyCol = isRaptor ? '#1f1c30' : col;
    p.scribble(torsoPoly, { color: bodyCol, w: Math.max(2.5, s * 0.16), p: 0.94, maxRows: 7 });
    p.clip(torsoPoly, () => {
      p.scribble(ellipse(...B(0.06, 0.14), s * 0.36, s * 0.11, 12), {
        color: isRaptor ? '#3a2c44' : shade(bodyCol, -0.15),
        w: Math.max(2, s * 0.11),
        p: 0.72,
        alpha: 0.65,
        maxRows: 4,
      });
    });
    if (isRaptor) {
      p.pencil([B(-0.36, -0.08), B(0.04, -0.18), B(0.44, -0.1)], rimCol, { w: 1.35, p: 0.75, hand: 0.1 });
    }
    p.outline(torsoPoly, { ink: outlineInk, w: 1.3, p: 0.84 });

    if (isIbis) {
      // slender extended black S-neck, bare head, and downward sickle bill
      const neckPts = smooth([B(0.38, -0.06), B(0.62, -0.11), B(0.82, -0.08)], false, 1);
      p.wax(neckPts, C.charcoal, { w: Math.max(2.6, s * 0.12), p: 0.96, hand: 0.06 });
      const hd = ellipse(...B(0.86, -0.08), s * 0.13, s * 0.11, 12);
      p.scribble(hd, { color: C.charcoal, w: Math.max(1.8, s * 0.09), p: 0.95, maxRows: 4 });
      const bill = smooth([B(0.95, -0.11), B(1.2, -0.04), B(1.34, 0.13), B(1.16, 0.01), B(0.93, -0.04)], true, 1);
      p.scribble(bill, { color: '#1b1a24', w: Math.max(1.5, s * 0.07), p: 0.96, maxRows: 4 });
      p.dot(...B(0.88, -0.1), Math.max(0.9, s * 0.032), C.ivory, 0.92);
    } else {
      // sculpted avian head + species bill & eye catchlight
      const hx = 0.56;
      const hy = -0.11;
      const hd = ellipse(...B(hx, hy), s * 0.18, s * 0.155, 14);
      const headCol = isRaptor ? '#232036' : col;
      p.scribble(hd, { color: headCol, w: Math.max(2, s * 0.11), p: 0.95, maxRows: 5 });
      if (isMacaw) {
        // bare creamy-white macaw cheek patch
        const cheek = ellipse(...B(hx + 0.05, hy + 0.02), s * 0.1, s * 0.08, 10);
        p.scribble(cheek, { color: C.ivory, w: Math.max(1.4, s * 0.07), p: 0.95, maxRows: 4 });
        // curved hooked ivory maxilla + dark lower mandible
        const maxilla = smooth([B(hx + 0.13, hy - 0.07), B(hx + 0.31, hy - 0.01), B(hx + 0.27, hy + 0.12), B(hx + 0.13, hy + 0.02)], true, 1);
        p.scribble(maxilla, { color: C.ivory, w: Math.max(1.4, s * 0.07), p: 0.95, maxRows: 4 });
        p.outline(maxilla, { ink: outlineInk, w: 1.1, p: 0.84 });
        p.dot(...B(hx + 0.16, hy + 0.05), Math.max(1.1, s * 0.045), C.charcoal, 0.95);
      } else if (isRaptor) {
        // hooked raptor beak + golden sun-rim on crown + keen amber eye
        p.pencil([B(hx - 0.1, hy - 0.14), B(hx + 0.12, hy - 0.13)], rimCol, { w: 1.25, p: 0.78, hand: 0.08 });
        const hook = smooth([B(hx + 0.14, hy - 0.05), B(hx + 0.32, hy - 0.01), B(hx + 0.28, hy + 0.1), B(hx + 0.14, hy + 0.03)], true, 1);
        p.scribble(hook, { color: '#dca048', w: Math.max(1.4, s * 0.07), p: 0.95, maxRows: 4 });
        p.outline(hook, { ink: outlineInk, w: 1.05, p: 0.85 });
      } else {
        // tapered yellow-orange gull bill with slight gonydeal tip
        const bill = smooth([B(hx + 0.14, hy - 0.04), B(hx + 0.38, hy), B(hx + 0.34, hy + 0.06), B(hx + 0.13, hy + 0.04)], true, 1);
        p.scribble(bill, { color: C.marigold, w: Math.max(1.4, s * 0.07), p: 0.96, maxRows: 4 });
        p.outline(bill, { ink: shade(C.marigold, -0.5), w: 1.0, p: 0.8 });
      }
      p.outline(hd, { ink: outlineInk, w: 1.25, p: 0.82 });
      p.dot(...B(hx + 0.05, hy - 0.02), Math.max(1.1, s * 0.042), isRaptor ? C.marigold : 'dark', 0.96);
      p.dot(...B(hx + 0.06, hy - 0.035), Math.max(0.55, s * 0.018), C.ivory, 0.92);
    }
  });

  // 3. near wing: cambered covert shoulder, carpal bend, and fanned primary flight feathers
  p.bind(rig.rigid(wingR), () => {
    const nearWing = smooth(
      [
        B(0.12, -0.05),
        B(0.32, -0.48),
        B(0.68, -0.74),
        B(1.02, -0.56),
        B(0.88, -0.41),
        B(1.0, -0.31),
        B(0.8, -0.22),
        B(0.88, -0.12),
        B(0.42, 0.02),
        B(0.02, 0.06),
      ],
      true,
      1
    );
    const nearMain = isMacaw ? wingC : isRaptor ? '#231f35' : isIbis ? C.ivory : wingC;
    p.scribble(nearWing, { color: nearMain, w: Math.max(2.4, s * 0.15), p: 0.92, maxRows: 7 });

    p.clip(nearWing, () => {
      if (isMacaw) {
        // scarlet shoulder + bright gold median wing band above cobalt flight primaries
        p.scribble(smooth([B(0.14, -0.02), B(0.36, -0.44), B(0.66, -0.46), B(0.34, 0.04)], true, 1), {
          color: C.marigold,
          w: Math.max(2, s * 0.12),
          p: 0.94,
          maxRows: 5,
        });
        p.scribble(ellipse(...B(0.2, -0.14), s * 0.2, s * 0.15, 10), {
          color: col,
          w: Math.max(1.8, s * 0.1),
          p: 0.92,
          maxRows: 4,
        });
      } else if (!isRaptor) {
        // dark charcoal primary wingtips on ibis & Mediterranean gulls
        p.scribble(smooth([B(0.58, -0.68), B(1.05, -0.6), B(0.95, -0.1), B(0.56, -0.34)], true, 1), {
          color: C.charcoal,
          w: Math.max(2, s * 0.12),
          p: 0.92,
          maxRows: 5,
        });
      } else {
        // subtle lighter under-wing flight band & golden sunlit leading edge on osprey
        p.scribble(smooth([B(0.14, -0.02), B(0.52, -0.34), B(0.82, -0.22), B(0.32, 0.04)], true, 1), {
          color: '#3a334e',
          w: Math.max(2, s * 0.12),
          p: 0.78,
          maxRows: 5,
        });
      }
    });

    if (isRaptor) {
      p.pencil([B(0.14, -0.08), B(0.34, -0.48), B(0.69, -0.73)], rimCol, { w: 1.4, p: 0.78, hand: 0.1 });
    }
    // primary feather shaft lines
    for (const [u0, v0, u1, v1] of [
      [0.48, -0.38, 0.88, -0.42],
      [0.42, -0.24, 0.82, -0.23],
    ] as const) {
      p.pen([B(u0, v0), B(u1, v1)], {
        ink: isRaptor ? '#4b4362' : shade(nearMain, -0.38),
        w: 0.95,
        p: 0.65,
        dots: false,
      });
    }
    p.outline(nearWing, { ink: outlineInk, w: 1.3, p: 0.84 });
  });

  p.tick((t) => {
    const flap = Math.sin(t * sp);
    rig.set(body, { tx: Math.sin(t * 0.45) * s * 1.8, ty: Math.cos(t * 0.7) * s * 0.55 - flap * s * 0.14 });
    rig.set(wingL, { rot: flap * 0.42 });
    rig.set(wingR, { rot: -flap * 0.46 });
  });
  p.layer(prev);
}

/** Articulated rabbit (for Pisa Fibonacci scene) with hopping Rig and twitching ears. */
export function rabbitRig(
  p: Painter,
  name: string,
  x: number,
  y: number,
  s: number,
  o: { color?: string; rho?: number; f?: 1 | -1; phase?: number } = {}
): void {
  const prev = p.layerName;
  const f = o.f ?? 1;
  const col = o.color ?? C.ivory;
  const ph = o.phase ?? 0;
  const lineInk = shade(col, -0.52);
  const { rig } = p.puppet(name, { rho: o.rho ?? 1, anim: { pivot: [x, y], group: name } });
  const body = rig.bone('body', { at: [x, y - s * 0.35] });
  const head = rig.bone('head', { parent: body, at: [x + f * s * 0.45, y - s * 0.68] });
  const ear = rig.bone('ear', { parent: head, at: [x + f * s * 0.36, y - s * 0.9] });

  castShadow(p, x, y + s * 0.04, s * 0.72, s * 0.16);
  p.bind(rig.rigid(body), () => {
    // fluffy cotton tail + sculpted crouched bunny body with rounded hind haunch & paws
    const tailFluff = ellipse(x - f * s * 0.58, y - s * 0.28, s * 0.16, s * 0.15, 12);
    p.scribble(tailFluff, { color: C.ivory, w: Math.max(2, s * 0.1), p: 0.94, maxRows: 5 });
    p.outline(tailFluff, { ink: lineInk, w: 1.15, p: 0.74 });

    const bPoly = smooth(
      [
        [x - f * s * 0.54, y - s * 0.06],
        [x - f * s * 0.58, y - s * 0.44],
        [x - f * s * 0.26, y - s * 0.72],
        [x + f * s * 0.2, y - s * 0.66],
        [x + f * s * 0.42, y - s * 0.42],
        [x + f * s * 0.44, y - s * 0.08],
        [x + f * s * 0.2, y - s * 0.02],
        [x - f * s * 0.24, y - s * 0.02],
      ],
      true,
      2
    );
    p.lay(bPoly, [col, shade(col, -0.14)], { w: Math.max(2.8, s * 0.18), p: 0.92 });
    p.outline(bPoly, { ink: lineInk, w: 1.35, p: 0.82 });
    // hind haunch curve & hind/front paws
    p.pen(
      smooth(
        [
          [x - f * s * 0.08, y - s * 0.04],
          [x - f * s * 0.12, y - s * 0.34],
          [x - f * s * 0.38, y - s * 0.38],
        ],
        false,
        1
      ),
      { ink: lineInk, w: 1.15, p: 0.72, dots: false }
    );
    const paw = ellipse(x + f * s * 0.36, y - s * 0.04, s * 0.14, s * 0.06, 10);
    p.scribble(paw, { color: mix(col, C.ivory, 0.3), w: Math.max(1.8, s * 0.08), p: 0.9, maxRows: 4 });
    p.outline(paw, { ink: lineInk, w: 1.1, p: 0.76 });
  });
  p.bind(rig.rigid(ear), () => {
    // pair of long tapered bunny ears (far ear shaded, near ear showing warm blush inner fold)
    const farEar = ellipse(x + f * s * 0.38, y - s * 1.14, s * 0.09, s * 0.31, 12, -f * 0.08);
    p.scribble(farEar, { color: shade(col, -0.1), w: Math.max(2, s * 0.1), p: 0.9, maxRows: 5 });
    p.outline(farEar, { ink: lineInk, w: 1.15, p: 0.78 });

    const nearEar = ellipse(x + f * s * 0.27, y - s * 1.15, s * 0.105, s * 0.34, 14, -f * 0.26);
    p.scribble(nearEar, { color: col, w: Math.max(2.2, s * 0.11), p: 0.92, maxRows: 5 });
    const innerEar = ellipse(x + f * s * 0.28, y - s * 1.13, s * 0.048, s * 0.21, 10, -f * 0.26);
    p.scribble(innerEar, { color: C.blush, w: Math.max(1.5, s * 0.07), p: 0.86, maxRows: 4 });
    p.outline(nearEar, { ink: lineInk, w: 1.2, p: 0.82 });
  });
  p.bind(rig.rigid(head), () => {
    const hd = smooth(
      [
        [x + f * s * 0.18, y - s * 0.64],
        [x + f * s * 0.22, y - s * 0.88],
        [x + f * s * 0.5, y - s * 0.9],
        [x + f * s * 0.72, y - s * 0.7],
        [x + f * s * 0.64, y - s * 0.54],
        [x + f * s * 0.36, y - s * 0.52],
      ],
      true,
      2
    );
    p.scribble(hd, { color: col, w: Math.max(2.5, s * 0.15), p: 0.94, maxRows: 6 });
    p.outline(hd, { ink: lineInk, w: 1.35, p: 0.84 });
    p.dot(x + f * s * 0.5, y - s * 0.74, Math.max(1.5, s * 0.058), 'dark', 0.96);
    p.dot(x + f * s * 0.515, y - s * 0.758, Math.max(0.6, s * 0.02), C.ivory, 0.92);
    p.dot(x + f * s * 0.69, y - s * 0.67, Math.max(1.1, s * 0.036), C.blush, 0.95);
    for (const dy of [-0.02, 0.03]) {
      p.pen(
        [
          [x + f * s * 0.62, y - s * (0.63 + dy)],
          [x + f * s * 0.86, y - s * (0.65 + dy * 1.8)],
        ],
        { ink: 'sepia', w: 0.85, p: 0.5, dots: false, wobble: 0 }
      );
    }
  });
  p.hot(name, ellipse(x, y - s * 0.5, s * 0.9, s * 0.7, 12));
  p.tick((t, env) => {
    const pk = env.poked(name);
    const hop = Math.max(0, Math.sin(t * 2.4 + ph) - 0.72) / 0.28;
    const bounce = Math.sin(hop * Math.PI) * s * 0.26 + pk * Math.abs(Math.sin(t * 11)) * s * 0.42;
    rig.set(body, { ty: -bounce, rot: f * bounce * 0.008 });
    rig.set(ear, { rot: 0.16 * Math.sin(t * 4.5 + ph) + pk * 0.35 * Math.sin(t * 16) });
  });
  p.layer(prev);
}

/** A sunflower head: seeds laid out on the golden angle, so its spirals count Fibonacci numbers. */
export function sunflowerHead(p: Painter, x: number, y: number, r: number): void {
  const petals = 21;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const tip: Pt = [x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55 * 0.8];
    const side = 0.16;
    const petal = smooth(
      [
        [x + Math.cos(a - side) * r * 0.9, y + Math.sin(a - side) * r * 0.9 * 0.8],
        tip,
        [x + Math.cos(a + side) * r * 0.9, y + Math.sin(a + side) * r * 0.9 * 0.8],
      ],
      true,
      2
    );
    p.scribble(petal, { color: i % 2 ? C.marigold : C.lemon, w: 3, p: 0.94, maxRows: 5 });
    p.outline(petal, { ink: 'sepia', w: 0.9, p: 0.65 });
  }
  const disc = ellipse(x, y, r, r * 0.8, 30);
  p.lay(disc, [C.cocoa, C.bark], { w: 4, p: 0.95 });
  const n = 220;
  for (let i = 1; i < n; i++) {
    const t = Math.sqrt(i / n);
    const a = i * 2.39996323;
    p.spot(x + Math.cos(a) * r * 0.94 * t, y + Math.sin(a) * r * 0.94 * 0.8 * t, 1.3 + 2.2 * t, i % 3 ? C.bark : C.ochre, 0.95);
  }
  p.outline(disc, { ink: 'sepia', w: 1.4, p: 0.82 });
}
