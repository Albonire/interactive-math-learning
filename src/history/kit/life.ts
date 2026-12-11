/**
 * Living creatures and atmospheric micro-life powered by 12fps live() stroke layers
 * and 60fps 32-bone GPU Rigs (butterflies with 3D wing foreshortening, twinkling
 * fireflies and sunbeam motes, rising curling steam/smoke, articulated birds, cats, rabbits).
 */
import { Pt, ellipse, smooth, tube } from '../engine/geom';
import { C, shade } from '../engine/palette';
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
  p.bind(rig.rigid(body), () => {
    const torso = ellipse(x, y - s * 0.36, s * 0.72, s * 0.4, 18);
    p.lay(torso, [col, shade(col, -0.18)], { w: Math.max(4, s * 0.24), p: 0.9, angle: 16 });
    p.outline(torso, { ink: 'dark', w: 1.5, p: 0.8 });
  });
  p.bind(rig.rigid(head), () => {
    const hx = x + f * s * 0.62;
    const hy = y - s * 0.56;
    const hd = ellipse(hx, hy, s * 0.34, s * 0.3, 16);
    p.lay(hd, [col, shade(col, 0.1)], { w: Math.max(3.5, s * 0.2), p: 0.9 });
    for (const side of [-1, 1]) {
      const ear: Pt[] = [
        [hx + side * s * 0.12, hy - s * 0.22],
        [hx + side * s * 0.26, hy - s * 0.46],
        [hx + side * s * 0.3, hy - s * 0.14],
      ];
      p.scribble(ear, { color: col, w: Math.max(2.5, s * 0.14), p: 0.9 });
      p.outline(ear, { ink: 'dark', w: 1.3, p: 0.8 });
    }
    p.outline(hd, { ink: 'dark', w: 1.5, p: 0.82 });
    // closed happy eyes
    p.liner([[hx + f * s * 0.04, hy - s * 0.02], [hx + f * s * 0.16, hy - s * 0.04]], 'dark', { w: 1.2 });
  });
  p.bind(rig.chain(tail), () => {
    const tTube = tube([
      [x - f * s * 0.58, y - s * 0.28, s * 0.12],
      [x - f * s * 1.02, y - s * 0.42, s * 0.1],
      [x - f * s * 1.32, y - s * 0.72, s * 0.08],
    ]);
    p.scribble(tTube.poly, { color: shade(col, -0.14), w: Math.max(3, s * 0.15), p: 0.9 });
    p.outline(tTube.poly, { ink: 'dark', w: 1.35, p: 0.8 });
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
  const { rig } = p.puppet(name, { rho: o.rho ?? 0.85, anim: { pivot: [x, y], group: name } });
  const body = rig.bone('body', { at: [x, y] });
  const wingL = rig.bone('wingL', { parent: body, at: [x - f * s * 0.1, y - s * 0.08] });
  const wingR = rig.bone('wingR', { parent: body, at: [x + f * s * 0.1, y - s * 0.08] });

  p.bind(rig.rigid(wingL), () => {
    const wPoly: Pt[] = [
      [x - f * s * 0.1, y - s * 0.08],
      [x - f * s * 0.75, y - s * 0.58],
      [x - f * s * 1.15, y - s * 0.22],
      [x - f * s * 0.42, y + s * 0.08],
    ];
    p.scribble(wPoly, { color: wingC, w: Math.max(3, s * 0.18), p: 0.88, maxRows: 6 });
    p.outline(wPoly, { ink: 'dark', w: 1.3, p: 0.8 });
  });
  p.bind(rig.rigid(body), () => {
    const bPoly = ellipse(x, y, s * 0.52, s * 0.2, 14);
    p.scribble(bPoly, { color: col, w: Math.max(3, s * 0.18), p: 0.92, maxRows: 5 });
    p.outline(bPoly, { ink: 'dark', w: 1.35, p: 0.82 });
    p.liner([[x + f * s * 0.48, y - s * 0.04], [x + f * s * 0.72, y + s * 0.04]], C.marigold, { w: 2.0 });
  });
  p.bind(rig.rigid(wingR), () => {
    const wPoly: Pt[] = [
      [x + f * s * 0.1, y - s * 0.08],
      [x + f * s * 0.65, y - s * 0.68],
      [x + f * s * 1.05, y - s * 0.28],
      [x + f * s * 0.36, y + s * 0.06],
    ];
    p.scribble(wPoly, { color: col, w: Math.max(3, s * 0.18), p: 0.92, maxRows: 6 });
    p.outline(wPoly, { ink: 'dark', w: 1.3, p: 0.8 });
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
  const { rig } = p.puppet(name, { rho: o.rho ?? 1, anim: { pivot: [x, y], group: name } });
  const body = rig.bone('body', { at: [x, y - s * 0.35] });
  const head = rig.bone('head', { parent: body, at: [x + f * s * 0.45, y - s * 0.68] });
  const ear = rig.bone('ear', { parent: head, at: [x + f * s * 0.36, y - s * 0.9] });

  castShadow(p, x, y + s * 0.04, s * 0.68, s * 0.16);
  p.bind(rig.rigid(body), () => {
    const bPoly = ellipse(x, y - s * 0.38, s * 0.56, s * 0.38, 16);
    p.lay(bPoly, [col, shade(col, -0.14)], { w: Math.max(3, s * 0.2), p: 0.9 });
    p.outline(bPoly, { ink: 'sepia', w: 1.4, p: 0.8 });
    p.spot(x - f * s * 0.56, y - s * 0.3, s * 0.16, C.ivory, 0.95);
  });
  p.bind(rig.rigid(head), () => {
    const hd = ellipse(x + f * s * 0.46, y - s * 0.7, s * 0.28, s * 0.24, 14);
    p.scribble(hd, { color: col, w: Math.max(3, s * 0.16), p: 0.92 });
    p.outline(hd, { ink: 'sepia', w: 1.35, p: 0.82 });
    p.dot(x + f * s * 0.56, y - s * 0.74, Math.max(1.4, s * 0.06), 'dark', 0.95);
  });
  p.bind(rig.rigid(ear), () => {
    const ePoly = ellipse(x + f * s * 0.32, y - s * 1.15, s * 0.1, s * 0.32, 12, -f * 0.22);
    p.scribble(ePoly, { color: shade(col, -0.06), w: Math.max(2.5, s * 0.12), p: 0.9 });
    p.outline(ePoly, { ink: 'sepia', w: 1.2, p: 0.8 });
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
