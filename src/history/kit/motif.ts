/**
 * What runs through every drawing: a small snail whose shell is a logarithmic
 * spiral, the same shape at every size, like the zoom itself; and five notches cut
 * side by side, as on the Ishango bone. Each drawing hides both somewhere.
 */
import { Pt, ellipse, smooth } from '../engine/geom';
import { C, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, hashKeys, seeded } from '../engine/rng';
import { castShadow } from './paint';

/** Name of the layers and of the tap group the snail is drawn in. */
export const SNAIL = 'snail';
/** Name of the layer of the notches. */
export const TALLY = 'tally';

export function snail(p: Painter, x: number, y: number, s: number, o: { f?: 1 | -1; rho?: number; shell?: string; body?: string } = {}): void {
  const prev = p.layerName;
  const f = o.f ?? 1;
  const rho = o.rho ?? 1;
  const R = seeded(hashKeys(['snail', x, y]));
  const crawl: [number, number, number, number] = [s * 0.5, s * 0.04, 90, R()];
  const body = o.body ?? '#c9b48a';
  const shellC = o.shell ?? C.ochre;
  const cx = x - f * s * 0.15;
  const cy = y - s * 1.05;

  p.layer(`${SNAIL}:body`, { rho, anim: { pivot: [x, y], wander: crawl, group: SNAIL, shy: true } });
  const foot = smooth(
    [
      [x - f * s * 1.25, y],
      [x - f * s * 1.0, y - s * 0.32],
      [x + f * s * 0.9, y - s * 0.42],
      [x + f * s * 1.35, y - s * 0.75],
      [x + f * s * 1.7, y - s * 0.6],
      [x + f * s * 1.75, y - s * 0.12],
      [x + f * s * 1.5, y + s * 0.02],
    ],
    true,
    2
  );
  castShadow(p, x + f * s * 0.2, y + s * 0.08, s * 1.65, s * 0.18, { p: 0.35 });
  p.lay(foot, [body, shade(body, -0.18)], { w: Math.max(2.2, s * 0.18), p: 0.92, angle: 12 });
  p.pencil([[x - f * s * 1.3, y + s * 0.02], [x - f * s * 3.4, y + s * 0.06]], C.mist, { w: Math.max(2, s * 0.14), p: 0.48, hand: 0.3 });
  p.outline(foot, { ink: 'sepia', w: Math.max(1, s * 0.075), p: 0.82 });

  const hx = x + f * s * 1.45;
  const hy = y - s * 0.7;
  p.layer(`${SNAIL}:eyes`, { rho, anim: { pivot: [hx, hy], wander: crawl, group: SNAIL, shy: true, look: { at: [hx, hy - s * 0.8], r: s * 0.2 } } });
  for (const k of [-0.18, 0.22]) {
    const tip: Pt = [hx + f * s * (0.35 + k), hy - s * (0.95 - Math.abs(k) * 0.4)];
    p.liner([[hx + f * s * k * 0.3, hy], tip], shade(body, -0.4), { w: Math.max(1, s * 0.09), p: 0.9, hand: 0.15 });
    p.dot(tip[0], tip[1], Math.max(1, s * 0.09), 'dark', 0.95);
  }

  p.layer(SNAIL, { rho, anim: { pivot: [x, y], wander: crawl, group: SNAIL, shy: false } });
  const turns = 3.2;
  const b = Math.log(2.6) / TAU;
  const r1 = s;
  const pts: Pt[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * turns * TAU;
    const r = r1 * Math.exp(b * (th - turns * TAU));
    pts.push([cx + f * Math.cos(th + Math.PI) * r, cy + Math.sin(th + Math.PI) * r * 0.95]);
  }
  const outer = ellipse(cx, cy, s * 1.02, s * 0.97, 24);
  p.lay(outer, [shellC, shade(shellC, -0.22)], { w: Math.max(2.2, s * 0.2), p: 0.92, angle: 36 });
  p.gel([[cx - f * s * 0.35, cy - s * 0.42], [cx - f * s * 0.12, cy - s * 0.56]], C.ivory, { w: Math.max(1.2, s * 0.12), p: 0.75 });
  p.liner(pts, shade(shellC, -0.58), { w: Math.max(1, s * 0.095), p: 0.92, hand: 0.2 });
  p.outline(outer, { ink: 'sepia', w: Math.max(1, s * 0.08), p: 0.84 });
  p.hot(SNAIL, ellipse(x + f * s * 0.2, y - s * 0.7, s * 2.4, s * 1.4, 16));
  p.layer(prev);
}

/** Five notches cut side by side, about h long, turned by rot (radians). */
export function tally(p: Painter, x: number, y: number, h: number, o: { rot?: number; ink?: string; rho?: number } = {}): void {
  const prev = p.layerName;
  p.layer(TALLY, { rho: o.rho ?? 1 });
  const rot = o.rot ?? 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const R = seeded(hashKeys(['tally', x, y]));
  const gap = h * 0.22;
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * gap;
    const len = h * (0.88 + R() * 0.24);
    const a: Pt = [x + u * c + (len / 2) * s, y + u * s - (len / 2) * c];
    const e: Pt = [x + u * c - (len / 2) * s + (R() - 0.5) * h * 0.06, y + u * s + (len / 2) * c];
    p.liner([a, e], o.ink ?? 'dark', { w: Math.max(1.2, h * 0.075), p: 0.88, hand: 0.25 });
  }
  p.layer(prev);
}
