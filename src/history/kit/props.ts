/** Objects of the history of mathematics: tablets, scrolls, books, instruments, machines. */
import { Pt, arc, bbox, circle, ellipse, rect, rotate, smooth, spans } from '../engine/geom';
import { C, mix, shade } from '../engine/palette';
import { Painter } from '../engine/painter';
import { TAU, clamp, lerp, rng } from '../engine/rng';
import { groundShadow } from './build';
import { castShadow, halo } from './paint';

/**
 * Fills a straight-edged panel, frame rail, book board, or screen bezel with
 * axis-aligned wax crayon strokes inset by their own half-width so zero ragged
 * zig-zag turnarounds protrude past the polygon boundary.
 */
export function waxPanel(
  p: Painter,
  shape: Pt[],
  color: string,
  o: { maxBands?: number; p?: number; hand?: number; vertical?: boolean } = {}
): void {
  const b = bbox(shape);
  const wSpan = b.x1 - b.x0;
  const hSpan = b.y1 - b.y0;
  if (wSpan < 1 || hSpan < 1) return;
  const vert = o.vertical ?? hSpan > wSpan * 1.5;
  const workShape: Pt[] = vert ? shape.map(([px, py]) => [py, px] as Pt) : shape;
  const crossSpan = vert ? wSpan : hSpan;
  const bands = clamp(Math.round(crossSpan / 8.5), 2, o.maxBands ?? 20);
  const step = crossSpan / bands;
  const strokeW = step * 1.42;
  const pad = strokeW * 0.47;
  const c0 = vert ? b.x0 : b.y0;
  const c1 = vert ? b.x1 : b.y1;
  const yPad = Math.min(pad, crossSpan * 0.44);

  // a slanted side cuts every row at a different place, and a row's square cut stands
  // past that side in a step: such sides get a flat ground cut exactly to the shape,
  // and the rows stop short of them, so only the ground meets the slant
  const hw = strokeW * 0.5;
  const near = (spanList: Array<[number, number]>, s0: number, s1: number): [number, number] | null => {
    let best: [number, number] | null = null;
    let over = 0;
    for (const sp of spanList) {
      const o2 = Math.min(sp[1], s1) - Math.max(sp[0], s0);
      if (o2 > over) {
        over = o2;
        best = sp;
      }
    }
    return best;
  };
  const rows: Array<{ c: number; a0: number; a1: number }> = [];
  let slanted = false;
  for (let i = 0; i < bands; i++) {
    const c = lerp(c0 + yPad, c1 - yPad, bands === 1 ? 0.5 : i / (bands - 1));
    const up = spans(workShape, c - hw * 0.92);
    const dn = spans(workShape, c + hw * 0.92);
    for (const [s0, s1] of spans(workShape, c)) {
      if (s1 - s0 <= 0.6) continue;
      const u = near(up, s0, s1);
      const d = near(dn, s0, s1);
      const in0 = Math.max(s0, u ? u[0] : s0, d ? d[0] : s0);
      const in1 = Math.min(s1, u ? u[1] : s1, d ? d[1] : s1);
      const slant0 = in0 - s0 > 0.8;
      const slant1 = s1 - in1 > 0.8;
      if (slant0 || slant1) slanted = true;
      // the strokes run on past straight sides and the clip cuts them, like crayon laid
      // up to masking tape; at a slant they end inside, round end tucked under the line
      const a0 = slant0 ? in0 + hw * 0.6 : s0 - pad;
      const a1 = slant1 ? in1 - hw * 0.6 : s1 + pad;
      if (a1 - a0 < hw * 0.5) continue;
      rows.push({ c, a0, a1 });
    }
  }
  if (slanted) p.flat(shape, shade(color, -0.03), 0.96);
  p.clip(shape, () => {
    for (const { c, a0, a1 } of rows) {
      const pts: Pt[] = vert
        ? [
            [c, a0],
            [c, a1],
          ]
        : [
            [a0, c],
            [a1, c],
          ];
      p.wax(pts, color, {
        w: strokeW,
        p: o.p ?? 1.02,
        hand: o.hand ?? 0.04,
      });
    }
  });
}

/** Open scroll or papyrus with woven fiber texture, rolled cylinder ends, and turned wooden finials. */
export function scroll(p: Painter, x: number, y: number, w: number, h: number, o: { color?: string; lines?: string[]; ink?: string; size?: number; rot?: number } = {}): void {
  const color = o.color ?? C.cream;
  const rot = o.rot ?? 0;
  const T = (dx: number, dy: number): Pt => rotate([[x + dx, y + dy]], x, y, rot)[0];

  // soft cast shadow beneath the unrolled papyrus & scroll rods
  p.glaze(
    [T(-w * 0.56, -h * 0.48 + 7), T(w * 0.56, -h * 0.48 + 7), T(w * 0.56, h * 0.58 + 8), T(-w * 0.56, h * 0.58 + 8)],
    C.night,
    0.16
  );

  const sheet = [T(-w / 2, -h / 2), T(w / 2, -h / 2), T(w / 2, h / 2), T(-w / 2, h / 2)];
  p.clip(sheet, () => {
    p.fill(sheet, color, { w: 5.5, p: 1, angle: (rot * 180) / Math.PI + 4, lit: 0.36 });
    // subtle cylindrical shading where the papyrus curls into the left and right rolls
    for (const s of [-1, 1]) {
      const curlShade = [
        T(s * (w * 0.39), -h * 0.52),
        T(s * (w * 0.51), -h * 0.52),
        T(s * (w * 0.51), h * 0.52),
        T(s * (w * 0.39), h * 0.52),
      ];
      p.glaze(curlShade, C.umber, 0.16);
    }
    // delicate crossed papyrus pith fibers
    for (let i = -3; i <= 3; i++) {
      p.pencil([T(-w * 0.45, i * h * 0.13), T(w * 0.45, i * h * 0.13)], shade(color, -0.22), {
        w: 0.9,
        p: 0.35,
        hand: 0.15,
      });
    }
  });
  p.outline(sheet, { ink: 'sepia', w: 1.7, p: 0.82 });

  // rolled papyrus cylinders + turned wooden rod finials at top and bottom
  const rw = Math.max(10, w * 0.095);
  for (const s of [-1, 1]) {
    const cx = (s * w) / 2;
    // wooden scroll rod finials protruding above and below the roll
    for (const ky of [-1, 1]) {
      const fin = [
        T(cx - rw * 0.24, ky * h * 0.55),
        T(cx + rw * 0.24, ky * h * 0.55),
        T(cx + rw * 0.32, ky * h * 0.67),
        T(cx - rw * 0.32, ky * h * 0.67),
      ];
      p.scribble(fin, { color: C.bark, w: 2.2, p: 0.95, maxRows: 4 });
      p.outline(fin, { ink: 'sepia', w: 1.2, p: 0.82 });
    }
    const roll = [
      T(cx - rw * 0.5, -h * 0.56),
      T(cx + rw * 0.5, -h * 0.56),
      T(cx + rw * 0.5, h * 0.56),
      T(cx - rw * 0.5, h * 0.56),
    ];
    p.clip(roll, () => {
      p.fill(roll, shade(color, -0.08), { w: 3.5, p: 1, passes: 1, angle: (rot * 180) / Math.PI + 88 });
      p.glaze(
        [T(cx + s * rw * 0.08, -h * 0.56), T(cx + s * rw * 0.5, -h * 0.56), T(cx + s * rw * 0.5, h * 0.56), T(cx + s * rw * 0.08, h * 0.56)],
        C.umber,
        0.22
      );
      p.pencil([T(cx - s * rw * 0.22, -h * 0.52), T(cx - s * rw * 0.22, h * 0.52)], C.ivory, { w: 1.6, p: 0.7, hand: 0.06 });
    });
    p.outline(roll, { ink: 'sepia', w: 1.55, p: 0.84 });
    // spiral papyrus coil at the top & bottom cut ends of the roll
    const topEnd = ellipse(...T(cx, -h * 0.56), rw * 0.5, Math.max(2.6, rw * 0.22), 12, rot);
    p.scribble(topEnd, { color: shade(color, -0.18), w: 1.8, p: 0.92, maxRows: 4 });
    p.outline(topEnd, { ink: 'sepia', w: 1.15, p: 0.8 });
    p.dot(...T(cx, -h * 0.56), Math.max(1.1, rw * 0.14), C.bark, 0.9);
  }

  if (o.lines) {
    const size = o.size ?? h / (o.lines.length + 1.5);
    o.lines.forEach((ln, i) => {
      const yy = -h / 2 + size * (i + 1.1);
      p.text(ln, ...T(0, yy), { size, ink: o.ink ?? 'sepia', rot });
    });
  } else {
    const R = rng('scroll', x, y);
    for (let i = 0; i < 6; i++) {
      const yy = -h * 0.35 + i * h * 0.13;
      let xx = -w * 0.38;
      while (xx < w * 0.36) {
        const l = 6 + R() * 18;
        p.pen([T(xx, yy), T(xx + l, yy)], { ink: o.ink ?? 'sepia', w: 1.4, p: 0.72, dots: false, wobble: 0.26 });
        xx += l + 5;
      }
    }
  }
}

/** Pillowed Mesopotamian clay tablet with bevelled 3D rim and rows of cuneiform wedges. */
export function clayTablet(p: Painter, x: number, y: number, w: number, h: number, rot = 0, color: string = C.clay): Pt[] {
  const sh = rotate(smooth(rect(x - w / 2, y - h / 2, w, h), true, 2), x, y, rot);
  const shadowPoly = sh.map(([px, py]) => [px + 4, py + 5] as Pt);
  p.glaze(shadowPoly, C.night, 0.18);
  p.clip(sh, () => {
    p.fill(sh, color, { w: 5.5, p: 1, angle: 20, lit: 0.45 });
    // bevelled lower-right pillow shadow & upper-left sunlit clay rim
    p.glaze(rotate(rect(x - w * 0.05, y - h / 2, w * 0.6, h * 1.05), x, y, rot), shade(color, -0.26), 0.22);
    p.glaze(rotate(rect(x - w / 2, y + h * 0.32, w * 1.05, h * 0.24), x, y, rot), shade(color, -0.32), 0.24);
    const hiA = rotate([[x - w * 0.44, y + h * 0.38], [x - w * 0.44, y - h * 0.42], [x + w * 0.38, y - h * 0.42]], x, y, rot);
    p.pencil(hiA, mix(color, C.ivory, 0.38), { w: 2.2, p: 0.7, hand: 0.12 });
  });
  p.outline(sh, { ink: 'sepia', w: 1.8, p: 0.86 });
  const R = rng('cuneiform', x, y);
  const rows = Math.max(2, Math.floor(h / 22));
  for (let r = 0; r < rows; r++) {
    const yy = y - h / 2 + (r + 0.7) * (h / rows);
    let xx = x - w * 0.4;
    while (xx < x + w * 0.4) {
      wedge(p, ...rotate([[xx, yy]], x, y, rot)[0], 6 + R() * 2, rot + (R() < 0.3 ? Math.PI / 2 : 0));
      xx += 9 + R() * 8;
    }
  }
  return sh;
}

function wedge(p: Painter, x: number, y: number, s: number, rot: number): void {
  const tri = rotate([[x - s * 0.5, y - s * 0.35], [x + s * 0.5, y], [x - s * 0.5, y + s * 0.35]], x, y, rot);
  p.liner(tri, 'sepia', { w: 1.5, p: 0.9, closed: true, hand: 0.15 });
  p.liner([tri[0], tri[1]], 'dark', { w: 1.8, p: 0.92, hand: 0.12 });
}

export function ybc7289(p: Painter, x: number, y: number, r: number): Pt[] {
  const disc = circle(x, y, r, 48);
  p.lay(disc, [C.sand, C.clay], { w: Math.max(5, r * 0.08), p: 0.92, angle: 30 });
  p.stipple(disc, { ink: 'sepia', r: 1.2, gap: Math.max(9, r * 0.18), p: 0.45 });
  const s = r * 0.62;
  const sq = rotate(rect(x - s, y - s, 2 * s, 2 * s), x, y, 0.05);
  for (let i = 0; i < 4; i++) p.ruled(sq[i], sq[(i + 1) % 4], { ink: 'sepia', w: Math.max(1.5, r * 0.028), p: 0.9, tool: 'liner' });
  p.ruled(sq[0], sq[2], { ink: 'sepia', w: Math.max(1.4, r * 0.024), p: 0.85, tool: 'liner' });
  p.ruled(sq[1], sq[3], { ink: 'sepia', w: Math.max(1.4, r * 0.024), p: 0.85, tool: 'liner' });
  p.text('30', x - s * 0.55, y - s * 1.12, { size: r * 0.2, ink: 'sepia', rot: 0.05 });
  p.text('1;24,51,10', x + s * 0.05, y - s * 0.1, { size: r * 0.17, ink: 'sepia', rot: 0.8 });
  p.text('42;25,35', x, y + s * 0.55, { size: r * 0.16, ink: 'sepia', rot: 0.05 });
  p.compass(x, y, r, { ink: 'sepia', w: Math.max(1.8, r * 0.03), p: 0.9, tool: 'liner' });
  return disc;
}

/** Bound open book with clipped leather boards, gold corner tooling, 3D fanned page block, arched gutter pages & forked ribbon. */
export function book(p: Painter, x: number, y: number, w: number, h: number, o: { color?: string; cover?: string; left?: string[]; right?: string[]; size?: number } = {}): void {
  const cover = o.cover ?? C.brick;
  const pageC = o.color ?? C.ivory;
  const rimPad = Math.max(5, Math.min(9, w * 0.036));
  const stackH = Math.max(6, Math.min(11, h * 0.095));

  // 1. soft tabletop drop shadow beneath the open boards
  p.glaze(
    [
      [x - w / 2 - rimPad - 2, y - h / 2 + 12],
      [x + w / 2 + rimPad + 5, y - h / 2 + 12],
      [x + w / 2 + rimPad + 8, y + h / 2 + stackH + 8],
      [x - w / 2 - rimPad - 4, y + h / 2 + stackH + 8],
    ],
    C.night,
    0.2
  );

  // 2. hard leather/cloth outer boards (filled with waxPanel so zero ragged scribble triangles spill outside!)
  const back: Pt[] = [
    [x - w / 2 - rimPad, y - h / 2 + 5],
    [x + w / 2 + rimPad, y - h / 2 + 5],
    [x + w / 2 + rimPad + 3, y + h / 2 + stackH + 3],
    [x - w / 2 - rimPad - 3, y + h / 2 + stackH + 3],
  ];
  waxPanel(p, back, cover, { maxBands: 16 });
  p.clip(back, () => {
    p.glaze(rect(x - w / 2 - rimPad - 4, y + h / 2, w + rimPad * 2 + 8, stackH + 6), C.night, 0.24);
    p.wax([[x, y - h / 2 + 8], [x, y + h / 2 + stackH]], shade(cover, -0.32), {
      w: rimPad * 1.6,
      p: 0.96,
      hand: 0.04,
    });
  });
  for (const sx of [-1, 1]) {
    const cx0 = x + sx * (w / 2 + rimPad + 1);
    const cy1 = y + h / 2 + stackH + 2;
    p.pen([[cx0, cy1 - rimPad * 0.9], [cx0 - sx * rimPad * 0.9, cy1]], { ink: C.gold, w: 1.3, p: 0.8, dots: false });
  }
  p.outline(back, { ink: shade(cover, -0.55), w: 1.8, p: 0.86 });

  // 3. forked silk bookmark ribbon emerging from the tailband before the bottom page fan overlaps its root
  const ribW = Math.max(4.5, Math.min(8.5, w * 0.032));
  const rTop: Pt = [x + 2, y + h / 2 + 2];
  const rMid: Pt = [x + 7, y + h / 2 + stackH + h * 0.14];
  const rEnd: Pt = [x + 4, y + h / 2 + stackH + h * 0.28];
  const ribPoly: Pt[] = [
    [rTop[0] - ribW * 0.45, rTop[1]],
    [rMid[0] - ribW * 0.48, rMid[1]],
    [rEnd[0] - ribW * 0.52, rEnd[1] + ribW * 0.45],
    [rEnd[0], rEnd[1] - ribW * 0.18],
    [rEnd[0] + ribW * 0.52, rEnd[1] + ribW * 0.45],
    [rMid[0] + ribW * 0.48, rMid[1]],
    [rTop[0] + ribW * 0.45, rTop[1]],
  ];
  p.scribble(ribPoly, { color: C.red, w: 2.2, p: 0.96, maxRows: 6 });
  p.outline(ribPoly, { ink: shade(C.red, -0.48), w: 1.05, p: 0.82 });

  // 4. 3D fanned page-block thickness along left/right fore-edges and arched bottom tail-edge
  for (const s of [-1, 1]) {
    const foreW = Math.max(3.5, rimPad * 0.58);
    const block: Pt[] = smooth(
      [
        [x, y + h / 2 + 3],
        [x + (s * w) / 4, y + h / 2 - 4],
        [x + (s * w) / 2, y + h / 2],
        [x + (s * w) / 2 + s * foreW, y - h / 2 + 6],
        [x + (s * w) / 2 + s * (foreW + 1.5), y + h / 2 + stackH - 1],
        [x + (s * w) / 4, y + h / 2 - 4 + stackH],
        [x, y + h / 2 + 2 + stackH * 0.82],
      ],
      false,
      1
    );
    waxPanel(p, block, mix(pageC, C.wheat, 0.48), { maxBands: 10 });
    for (let k = 1; k <= 3; k++) {
      const dy = (stackH * k) / 3.6;
      p.pen(
        smooth(
          [
            [x + s * 3, y + h / 2 + 2 + dy * 0.82],
            [x + (s * w) / 4, y + h / 2 - 4 + dy],
            [x + (s * w) / 2 + s * (foreW * 0.8), y + h / 2 + dy - 0.5],
          ],
          false,
          1
        ),
        { ink: 'sepia', w: 0.95, p: 0.55, dots: false }
      );
    }
    p.outline(block, { ink: 'sepia', w: 1.2, p: 0.76 });
  }
  // stitched head & tailband ticks at spine
  p.wax([[x - 3.5, y - h / 2 + 8], [x + 3.5, y - h / 2 + 8]], C.gold, { w: 2.6, p: 0.95, hand: 0.05 });
  p.wax([[x - 3.5, y + h / 2 + 4], [x + 3.5, y + h / 2 + 4]], C.gold, { w: 2.6, p: 0.95, hand: 0.05 });

  // 5. double-arched top pages dipping smoothly into the shaded central spine gutter
  const R = rng('book-lines', x, y);
  for (const s of [-1, 1]) {
    const archDip = Math.max(4, Math.min(8, h * 0.065));
    const pg: Pt[] = smooth(
      [
        [x, y - h / 2 + archDip + 3],
        [x + (s * w) / 4, y - h / 2],
        [x + (s * w) / 2, y - h / 2 + 3.5],
        [x + (s * w) / 2, y + h / 2],
        [x + (s * w) / 4, y + h / 2 - 4],
        [x, y + h / 2 + 3],
      ],
      true,
      1
    );
    p.clip(pg, () => {
      p.fill(pg, pageC, { w: 4.5, p: 1, passes: 1, angle: 0, lit: 0.28 });
      // soft 3D gutter shadow + warm arched crown highlight
      p.glaze(rect(s < 0 ? x - w * 0.11 : x, y - h / 2, w * 0.11, h + 10), C.umber, 0.22);
      p.glaze(rect(s < 0 ? x - w * 0.045 : x, y - h / 2, w * 0.045, h + 10), C.umber, 0.16);
      p.glaze(ellipse(x + (s * w) * 0.24, y, w * 0.12, h * 0.44, 14), C.white, 0.16);
    });
    p.outline(pg, { ink: 'sepia', w: 1.5, p: 0.8 });

    const lines = s < 0 ? o.left : o.right;
    const size = o.size ?? h / 9;
    if (lines) {
      lines.forEach((ln, i) => p.text(ln, x + (s * w) * 0.255, y - h / 2 + size * (i + 1.32), { size, ink: 'dark' }));
    } else {
      const rowCount = Math.max(4, Math.min(7, Math.floor((h - 24) / 11)));
      for (let i = 0; i < rowCount; i++) {
        const yy = y - h / 2 + 15 + (i * (h - 28)) / Math.max(1, rowCount - 1);
        const xStart = x + s * (w * 0.09);
        const xMid = x + s * (w * (0.24 + (i % 2) * 0.05));
        const xEnd = x + s * (w * (0.41 - (i === rowCount - 1 ? 0.1 : R() * 0.04)));
        p.pen([[xStart, yy], [xMid, yy - 0.8]], { ink: 'sepia', w: 1.15, p: 0.55, dots: false, wobble: 0.18 });
        p.pen([[xMid + s * 4, yy - 0.8], [xEnd, yy]], { ink: 'sepia', w: 1.15, p: 0.52, dots: false, wobble: 0.18 });
      }
    }
  }
  p.pen([[x, y - h / 2 + 9], [x, y + h / 2 + 4]], { ink: 'sepia', w: 1.6, p: 0.82, dots: false });
}

/** Drawing compass (dividers) standing with legs apart: a handle, a hinge with its screw, steel points. */
export function compass(p: Painter, x: number, y: number, len: number, spread = 0.45, rot = 0, color: string = C.brass): void {
  const top: Pt = rotate([[x, y - len]], x, y, rot)[0];
  const lw = Math.max(3, len * 0.05);
  for (const s of [-1, 1]) {
    const foot = rotate([[x + s * Math.sin(spread) * len, y - len + Math.cos(spread) * len]], x, y, rot)[0];
    const knee: Pt = [lerp(top[0], foot[0], 0.84), lerp(top[1], foot[1], 0.84)];
    // brass leg, tapering, then the steel point
    p.wax([top, knee], color, { w: lw, p: 1, hand: 0 });
    p.wax([top, knee], shade(color, s < 0 ? 0.35 : -0.25), { w: lw * 0.35, p: 0.8, hand: 0 });
    p.wax([knee, foot], C.slate, { w: lw * 0.55, p: 1, hand: 0 });
    p.pen([top, foot], { w: 1.4, p: 0.7, dots: false, wobble: 0 });
  }
  const hr = Math.max(4, len * 0.085);
  p.fill(ellipse(top[0], top[1], hr, hr, 16), shade(color, -0.08), { w: 3, p: 1, passes: 1 });
  p.outline(ellipse(top[0], top[1], hr, hr, 16), { w: 1.4, p: 0.8 });
  p.pen([[top[0] - hr * 0.5, top[1]], [top[0] + hr * 0.5, top[1]]], { ink: 'dark', w: 1.1, p: 0.7, dots: false, wobble: 0 });
  const hand = rotate([[x, y - len - hr * 2.4]], x, y, rot)[0];
  p.wax([[top[0], top[1] - hr * 0.8], hand], shade(color, -0.15), { w: hr * 0.7, p: 1, hand: 0 });
  p.spot(hand[0], hand[1], hr * 0.5, shade(color, 0.1));
}

/** Astrolabe: a brass disc with rete, scales and star pointers. Returns its rim. */
export function astrolabe(p: Painter, x: number, y: number, r: number, o: { hollow?: boolean } = {}): Pt[] {
  const rim = circle(x, y, r * 1.12, 64);
  const inner = circle(x, y, r, 64);
  p.fill(rim, C.brass, { w: Math.max(6, r * 0.06), p: 1, angle: 40, lit: 0.5 });
  // the throne (kursi) with its ring
  const throne = smooth([[x - r * 0.25, y - r * 1.08], [x - r * 0.18, y - r * 1.32], [x, y - r * 1.4], [x + r * 0.18, y - r * 1.32], [x + r * 0.25, y - r * 1.08]], false, 2);
  p.fill(throne.concat([[x, y - r]]), C.brass, { w: 5, p: 1, passes: 1 });
  p.outline(throne.concat([[x, y - r]]), { w: 2, p: 0.85 });
  p.outline(circle(x, y - r * 1.5, r * 0.11, 20), { ink: C.bronze, w: Math.max(3, r * 0.03), p: 1 });
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const l = i % 6 === 0 ? 0.1 : 0.05;
    p.pen([[x + Math.cos(a) * r * 1.11, y + Math.sin(a) * r * 1.11], [x + Math.cos(a) * r * (1.11 - l), y + Math.sin(a) * r * (1.11 - l)]], { ink: 'sepia', w: 1.3, p: 0.75, dots: false, wobble: 0 });
  }
  p.outline(rim, { w: 2.4, p: 0.9 });
  if (!o.hollow) {
    p.fill(inner, C.gold, { w: 8, p: 1 });
    for (let k = 1; k < 4; k++) p.outline(circle(x, y + r * 0.1 * k, r * (1 - k * 0.2), 40), { ink: 'sepia', w: 1.3, p: 0.6 });
  }
  return inner;
}

/** Rete drawn over a portal: the open star map of an astrolabe. */
export function rete(p: Painter, x: number, y: number, r: number): void {
  const R = rng('rete', x, y);
  p.outline(circle(x + r * 0.12, y - r * 0.05, r * 0.62, 40), { ink: C.bronze, w: Math.max(3, r * 0.035), p: 1 });
  p.pen([[x - r, y], [x + r, y]], { ink: C.bronze, w: Math.max(3, r * 0.03), p: 0.95, dots: false, wobble: 0 });
  p.pen([[x, y - r], [x, y + r]], { ink: C.bronze, w: Math.max(3, r * 0.03), p: 0.95, dots: false, wobble: 0 });
  for (let i = 0; i < 9; i++) {
    const a = R() * TAU;
    const d = r * (0.45 + R() * 0.5);
    const tip: Pt = [x + Math.cos(a) * d, y + Math.sin(a) * d];
    const base: Pt = [x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7];
    p.pen(smooth([base, [lerp(base[0], tip[0], 0.5) + 6, lerp(base[1], tip[1], 0.5) - 6], tip], false, 1), { ink: C.bronze, w: Math.max(2.5, r * 0.025), p: 1, dots: false });
    p.dot(tip[0], tip[1], Math.max(2.5, r * 0.025), C.bronze);
  }
}

/** Balance scale. */
export function balance(p: Painter, x: number, y: number, s: number, tilt = 0.08, leftLoad = '', rightLoad = ''): void {
  p.wax([[x, y], [x, y - s]], C.bronze, { w: s * 0.05, p: 1, hand: 0 });
  const base = ellipse(x, y, s * 0.25, s * 0.06, 16);
  p.fill(base, C.bronze, { w: 4, p: 1, passes: 1 });
  p.outline(base, { w: 1.8, p: 0.8 });
  const L: Pt = [x - s * 0.55 * Math.cos(tilt), y - s - s * 0.55 * Math.sin(tilt)];
  const Rr: Pt = [x + s * 0.55 * Math.cos(tilt), y - s + s * 0.55 * Math.sin(tilt)];
  p.wax([L, Rr], C.brass, { w: s * 0.04, p: 1, hand: 0 });
  p.pen([L, Rr], { w: 1.5, p: 0.7, dots: false, wobble: 0 });
  for (const [pt, load] of [
    [L, leftLoad],
    [Rr, rightLoad],
  ] as Array<[Pt, string]>) {
    const pan = [...arc(pt[0], pt[1] + s * 0.42, s * 0.2, s * 0.08, 0, Math.PI, 12)] as Pt[];
    p.pen([pt, [pt[0] - s * 0.2, pt[1] + s * 0.42]], { w: 1.3, p: 0.7, dots: false, wobble: 0 });
    p.pen([pt, [pt[0] + s * 0.2, pt[1] + s * 0.42]], { w: 1.3, p: 0.7, dots: false, wobble: 0 });
    p.fill(pan, C.brass, { w: 4, p: 1, passes: 1 });
    p.outline(pan, { w: 1.6, p: 0.8 });
    if (load) p.text(load, pt[0], pt[1] + s * 0.3, { size: s * 0.16, ink: 'dark' });
  }
}

/** Gear wheel. Returns the outline. */
export function gear(p: Painter, x: number, y: number, r: number, teeth: number, color: string = C.brass, rot = 0, o: { hub?: boolean; spokes?: number } = {}): Pt[] {
  const pts: Pt[] = [];
  const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    const k = i % 4;
    const rr = k === 1 || k === 2 ? r : r * 0.86;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  p.fill(pts, color, { w: Math.max(4, r * 0.08), p: 1, angle: 30, lit: 0.45 });
  p.fill(circle(x + r * 0.2, y + r * 0.2, r * 0.7, 30), shade(color, -0.15), { w: 4, p: 0.5, passes: 1, under: 0 });
  p.outline(pts, { w: Math.max(1.5, r * 0.025), p: 0.85 });
  if (o.spokes) {
    for (let i = 0; i < o.spokes; i++) {
      const a = rot + (i / o.spokes) * TAU;
      p.pen([[x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2], [x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72]], { w: Math.max(1.5, r * 0.03), p: 0.7, dots: false });
    }
    p.outline(circle(x, y, r * 0.74, 30), { w: Math.max(1.4, r * 0.02), p: 0.6 });
  }
  if (o.hub !== false) {
    const hub = circle(x, y, r * 0.18, 16);
    p.fill(hub, shade(color, -0.2), { w: 4, p: 1, passes: 1 });
    p.outline(hub, { w: 1.6, p: 0.8 });
  }
  return pts;
}

/** Blackboard with chalk lines of text. */
/** Mitered 4-rail wooden or metal frame around an inner box [x0, y0, w, h] with zero scribble fur overhang. */
export function miteredFrame(
  p: Painter,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rail: number,
  color: string,
  o: { metal?: boolean; brassCorners?: boolean } = {}
): void {
  const x1 = x0 + w;
  const y1 = y0 + h;
  const ox0 = x0 - rail;
  const oy0 = y0 - rail;
  const ox1 = x1 + rail;
  const oy1 = y1 + rail;

  // soft wall/ground drop shadow behind the outer frame
  p.glaze([[ox0 + 4, oy0 + 5], [ox1 + 6, oy0 + 5], [ox1 + 6, oy1 + 7], [ox0 + 4, oy1 + 7]], C.night, 0.18);

  const rails: Array<{ poly: Pt[]; tone: number; vert: boolean }> = [
    { poly: [[ox0, oy0], [ox1, oy0], [x1, y0], [x0, y0]], tone: 0.1, vert: false },
    { poly: [[ox0, oy0], [x0, y0], [x0, y1], [ox0, oy1]], tone: 0.06, vert: true },
    { poly: [[x1, y0], [ox1, oy0], [ox1, oy1], [x1, y1]], tone: -0.1, vert: true },
    { poly: [[x0, y1], [x1, y1], [ox1, oy1], [ox0, oy1]], tone: -0.16, vert: false },
  ];
  const frameInk = shade(color, -0.55);
  for (const r of rails) {
    waxPanel(p, r.poly, shade(color, r.tone), { maxBands: 5, vertical: r.vert });
  }
  // crisp outer highlight bevel & miter joint seams at all four corners
  p.pencil([[ox0 + 1.5, oy1 - 1.5], [ox0 + 1.5, oy0 + 1.5], [ox1 - 1.5, oy0 + 1.5]], mix(color, C.ivory, o.metal ? 0.48 : 0.28), {
    w: 1.6,
    p: 0.72,
    hand: 0.06,
  });
  for (const [ax, ay, bx, by] of [
    [ox0, oy0, x0, y0],
    [ox1, oy0, x1, y0],
    [ox1, oy1, x1, y1],
    [ox0, oy1, x0, y1],
  ] as const) {
    p.pen([[ax, ay], [bx, by]], { ink: frameInk, w: 1.25, p: 0.78, dots: false });
  }
  if (o.metal) {
    // molded dark slate corner caps on modern aluminum dry-erase whiteboards
    const cLen = Math.min(rail * 1.45, 18);
    for (const [cx, cy, sx, sy] of [
      [ox0, oy0, 1, 1],
      [ox1, oy0, -1, 1],
      [ox1, oy1, -1, -1],
      [ox0, oy1, 1, -1],
    ] as const) {
      const cap: Pt[] = [
        [cx, cy],
        [cx + sx * cLen, cy],
        [cx + sx * cLen, cy + sy * rail],
        [cx + sx * rail, cy + sy * rail],
        [cx + sx * rail, cy + sy * cLen],
        [cx, cy + sy * cLen],
      ];
      p.clip(cap, () => p.fill(cap, shade(color, -0.34), { w: 2.5, p: 1, passes: 1 }));
      p.outline(cap, { ink: C.night, w: 1.1, p: 0.82 });
    }
  } else if (o.brassCorners) {
    const cLen = Math.min(rail * 1.35, 18);
    for (const [cx, cy, sx, sy] of [
      [ox0, oy0, 1, 1],
      [ox1, oy0, -1, 1],
      [ox1, oy1, -1, -1],
      [ox0, oy1, 1, -1],
    ] as const) {
      const brk: Pt[] = [
        [cx, cy],
        [cx + sx * cLen, cy],
        [cx + sx * rail * 0.7, cy + sy * rail * 0.7],
        [cx, cy + sy * cLen],
      ];
      p.clip(brk, () => p.fill(brk, C.brass, { w: 2.2, p: 1, passes: 1 }));
      p.outline(brk, { ink: C.umber, w: 1.05, p: 0.84 });
    }
  }
  p.outline(rect(ox0, oy0, w + rail * 2, h + rail * 2), { ink: frameInk, w: 1.9, p: 0.88 });
  p.outline(rect(x0, y0, w, h), { ink: frameInk, w: 1.5, p: 0.82 });
}

/** Blackboard or dry-erase whiteboard with mitered frame, clipped writing surface, and chalk/marker lines. */
export function blackboard(p: Painter, x: number, y: number, w: number, h: number, lines: string[], o: { color?: string; size?: number; frame?: string; align?: CanvasTextAlign } = {}): Pt[] {
  const x0 = x - w / 2;
  const y0 = y - h / 2;
  const isWhiteboard = o.color === C.ivory || o.color === C.white;
  const board = rect(x0, y0, w, h);

  p.clip(board, () => {
    p.fill(board, o.color ?? '#284237', { w: 14, p: 1, angle: 18, cross: true, under: 0.94 });
    if (isWhiteboard) {
      // subtle porcelain-enamel moonlit diagonal sheen & inner frame shadow
      p.glaze([[x0 + w * 0.08, y0], [x0 + w * 0.34, y0], [x0 + w * 0.14, y0 + h], [x0 - w * 0.06, y0 + h]], C.white, 0.22);
      p.glaze(rect(x0, y0, w, 7), C.slate, 0.16);
      p.glaze(rect(x0, y0, 7, h), C.slate, 0.14);
    } else {
      const R = rng('chalk', x, y);
      for (let i = 0; i < 10; i++) {
        const cx = x + (R() - 0.5) * w * 0.84;
        const cy = y + (R() - 0.5) * h * 0.84;
        p.wax([[cx - 38, cy], [cx + 38, cy + (R() - 0.5) * 10]], '#688678', { w: 15, p: 0.36, alpha: 0.42 });
      }
      p.glaze(rect(x0, y0, w, 9), C.night, 0.24);
      p.glaze(rect(x0, y0, 9, h), C.night, 0.2);
    }
  });

  miteredFrame(p, x0, y0, w, h, 12, o.frame ?? C.umber, { metal: isWhiteboard });

  const size = o.size ?? Math.min(h / (lines.length + 1), 40);
  const align = o.align ?? 'left';
  lines.forEach((ln, i) => {
    const tx = align === 'left' ? x0 + 24 : x;
    p.text(ln, tx, y0 + size * (i + 1), { size, ink: isWhiteboard ? C.cobalt : '#f4f1e6', align, alpha: 0.95 });
  });
  return board;
}

export function candle(p: Painter, x: number, y: number, s: number, o: { halo?: boolean } = {}): void {
  p.glaze(ellipse(x, y + 2, s * 0.5, s * 0.12, 16), C.cocoa, 0.2);
  p.glow(1);
  if (o.halo !== false) candleHalo(p, x, y, s);
  const body = rect(x - s * 0.18, y - s, s * 0.36, s);
  p.fill(body, C.ivory, { w: 4, p: 1, passes: 1, angle: 88 });
  p.glaze(rect(x + s * 0.03, y - s, s * 0.15, s), C.sand, 0.45);
  // melted wax drip & wick
  p.wax([[x - s * 0.1, y - s], [x - s * 0.11, y - s * 0.72]], C.cream, { w: Math.max(3, s * 0.08), p: 0.95, hand: 0.15 });
  p.pen([[x, y - s], [x, y - s * 1.07]], { ink: 'dark', w: 1.4, p: 0.85, dots: false, wobble: 0 });
  p.outline(body, { w: 1.5, p: 0.8 });
  const outer = smooth([[x, y - s * 1.58], [x + s * 0.15, y - s * 1.18], [x, y - s * 1.03], [x - s * 0.15, y - s * 1.18]], true, 2);
  const mid = smooth([[x, y - s * 1.46], [x + s * 0.1, y - s * 1.18], [x, y - s * 1.05], [x - s * 0.1, y - s * 1.18]], true, 2);
  const core = ellipse(x, y - s * 1.17, s * 0.055, s * 0.11, 12);
  p.fill(outer, C.tangerine, { w: 3, p: 1, passes: 1 });
  p.fill(mid, C.marigold, { w: 3, p: 1, passes: 1 });
  p.fill(core, C.ivory, { w: 2, p: 1, passes: 1 });
  p.glow(0);
  const plate = ellipse(x, y, s * 0.46, s * 0.1, 16);
  p.fill(plate, C.brass, { w: 3, p: 1, passes: 1 });
  p.outline(plate, { w: 1.5, p: 0.8 });
}

/** The warm light around a candle flame, for drawing in a layer behind whoever sits by it. */
export function candleHalo(p: Painter, x: number, y: number, s: number): void {
  halo(p, x, y - s * 1.45, s * 0.9, s * 4.8, [C.lemon, C.marigold, C.tangerine], { rays: 8, sparks: 3, p: 0.58 });
}

/**
 * Barrel seen from its end, slightly in perspective: bulging staves, iron hoops
 * with rivets. Returns the end disc, for the scene to fill (and to draw the head on).
 */
export function barrelEnd(p: Painter, x: number, y: number, r: number, depth: number): Pt[] {
  const shape: Pt[] = [...arc(x - depth, y, r * 0.35, r * 0.92, Math.PI * 0.5, Math.PI * 1.5, 16), [x, y - r], [x, y + r]];
  groundShadow(p, x - depth * 0.4, y + r + 2, depth + r * 0.5, Math.max(5, r * 0.12));
  p.fill(shape, C.umber, { w: 8, p: 1, angle: 0 });
  p.clip(shape, () => {
    // the staves bulge: their seams bow out toward the middle
    for (let i = 1; i < 6; i++) {
      const v = -1 + (i * 2) / 6;
      p.pen([[x - depth * 1.02, y + v * r * 0.9], [x - depth * 0.55, y + v * r * 1.02], [x, y + v * r]], { ink: 'sepia', w: 1.5, p: 0.5, dots: false, smooth: 2 });
    }
    p.glaze(rect(x - depth * 1.2, y - r, depth * 1.3, r * 0.4), shade(C.umber, 0.35), 0.3);
    p.glaze(rect(x - depth * 1.2, y + r * 0.45, depth * 1.3, r * 0.6), C.night, 0.22);
  });
  for (const t of [0.15, 0.7]) {
    const hx = lerp(x, x - depth, t);
    p.wax([[hx, y - r * 0.99], [hx - depth * 0.08, y], [hx, y + r * 0.99]], C.slate, { w: r * 0.1, p: 1, hand: 0 });
    for (const v of [-0.6, 0, 0.6]) p.dot(hx - depth * 0.04 * (1 - Math.abs(v)), y + v * r, Math.max(1.4, r * 0.03), C.charcoal, 0.9);
  }
  p.outline(shape, { w: 2, p: 0.8 });
  const end = ellipse(x, y, r * 0.42, r, 48);
  return end;
}

/** Glass prism, side view (a triangle with a light edge). */
export function prism(p: Painter, x: number, y: number, s: number): Pt[] {
  p.glaze(ellipse(x, y + s * 0.43, s * 0.62, s * 0.1, 18), C.indigo, 0.16);
  const tri: Pt[] = [[x - s * 0.6, y + s * 0.4], [x, y - s * 0.65], [x + s * 0.6, y + s * 0.4]];
  p.glaze(tri, C.mist, 0.72);
  p.clip(tri, () => {
    p.glaze([[x, y - s * 0.65], [x + s * 0.6, y + s * 0.4], [x + s * 0.08, y + s * 0.4]], C.aqua, 0.25);
    p.wax([[x - s * 0.38, y + s * 0.3], [x - s * 0.04, y - s * 0.48]], C.white, { w: Math.max(4, s * 0.08), p: 0.75, hand: 0.1 });
    p.wax([[x - s * 0.16, y + s * 0.3], [x + s * 0.06, y - s * 0.22]], C.ivory, { w: Math.max(3, s * 0.05), p: 0.55, hand: 0.1 });
  });
  p.outline(tri, { w: 2, p: 0.88 });
  return tri;
}

/** Desk globe on a stand, the sphere itself returned so a scene can carve it. */
export function globeStand(p: Painter, x: number, y: number, r: number): void {
  const base = ellipse(x, y + r * 1.55, r * 0.55, r * 0.12, 20);
  p.wax([[x, y + r * 1.05], [x, y + r * 1.5]], C.bronze, { w: r * 0.1, p: 1, hand: 0 });
  p.fill(base, C.umber, { w: 6, p: 1, passes: 1 });
  p.outline(base, { w: 2, p: 0.8 });
  const mer = arc(x, y, r * 1.12, r * 1.12, -Math.PI * 0.55, Math.PI * 0.75, 30);
  p.wax(mer, C.brass, { w: r * 0.07, p: 1, hand: 0 });
  p.pen(mer, { w: 1.6, p: 0.8, dots: false });
}

/** Laptop, three-quarter view with clipped aluminum lid, thin dark bezel, editor chrome, perspective keycap deck & trackpad. */
export function laptop(p: Painter, x: number, y: number, w: number, lines: string[]): void {
  const h = w * 0.62;
  const lidRim: Pt[] = [
    [x - w / 2 - 2.5, y - h - 2.5],
    [x + w / 2 + 2.5, y - h * 1.02 - 2.5],
    [x + w / 2 - 4, y + 1],
    [x - w / 2 + 4, y + 1],
  ];
  const screen: Pt[] = [
    [x - w / 2, y - h],
    [x + w / 2, y - h * 1.02],
    [x + w / 2 - 6, y],
    [x - w / 2 + 6, y],
  ];

  // 1. soft desk shadow + aluminum outer lid rim & crisp matte-charcoal bezel (zero fur spill!)
  p.glaze(ellipse(x, y + w * 0.23, w * 0.62, w * 0.065, 20), C.indigo, 0.22);
  waxPanel(p, lidRim, '#aeb8c4', { maxBands: 18 });
  p.outline(lidRim, { ink: '#323846', w: 1.6, p: 0.86 });

  waxPanel(p, screen, '#222631', { maxBands: 18 });
  p.outline(screen, { ink: '#141720', w: 1.5, p: 0.88 });
  // tiny webcam lens & active indicator dot on top bezel
  p.dot(x, y - h * 0.985, 1.8, '#0e1118', 0.95);
  p.dot(x + 6, y - h * 0.986, 1.1, C.lime, 0.9);

  // 2. active code editor display with window header dots, line gutter, Lean 4 proof & diagonal glass reflection
  const glass: Pt[] = [
    [lerp(screen[0][0], x, 0.055), lerp(screen[0][1], y - h / 2, 0.095)],
    [lerp(screen[1][0], x, 0.055), lerp(screen[1][1], y - h / 2, 0.095)],
    [lerp(screen[2][0], x, 0.055), lerp(screen[2][1], y - h / 2, 0.075)],
    [lerp(screen[3][0], x, 0.055), lerp(screen[3][1], y - h / 2, 0.075)],
  ];
  p.light(x, y - h / 2, w * 0.68, C.sky, 0.18);
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min((h * 0.72) / (lines.length + 1.2), (w * 0.8) / (longest * 0.56));
  const gap = Math.min(size * 1.95, (h * 0.64) / Math.max(1, lines.length));
  const gx = glass[0][0];
  const gy0 = glass[0][1];
  const gx1 = glass[1][0];
  const gy1 = glass[2][1];

  waxPanel(p, glass, '#182338', { maxBands: 18 });
  p.clip(glass, () => {
    // editor title/tab bar
    waxPanel(p, rect(gx - 2, gy0 - 2, gx1 - gx + 4, size * 1.12), '#101726', { maxBands: 4 });
    const dotCols = [C.coral, C.marigold, C.lime];
    for (let d = 0; d < 3; d++) {
      p.dot(gx + 9 + d * 8, gy0 + size * 0.5, 2.1, dotCols[d], 0.92);
    }
    // line-number gutter
    p.glaze(rect(gx, gy0 + size * 1.1, size * 1.65, gy1 - gy0), C.night, 0.42);
    lines.forEach((ln, i) => {
      const ly = gy0 + size * 1.35 + gap * (i + 0.62);
      const color = ln.startsWith('--')
        ? '#7bc47f'
        : ln.startsWith('theorem') || ln.startsWith('lemma')
          ? '#d6a8ff'
          : i === lines.length - 1
            ? C.lime
            : '#e8f0ff';
      p.text(String(i + 1), gx + size * 0.82, ly, {
        size: size * 0.78,
        ink: '#6e7f9e',
        align: 'center',
        font: "'Patrick Hand', monospace",
        weight: 400,
      });
      p.text(ln, gx + size * 2.0, ly, {
        size,
        ink: color,
        align: 'left',
        font: "'Patrick Hand', monospace",
        weight: 400,
      });
    });
    // glowing block cursor & bottom verification status bar
    const cy = gy0 + size * 1.35 + gap * (lines.length - 0.38);
    const lastLen = lines[lines.length - 1]?.length ?? 8;
    const cxCur = Math.min(gx1 - size * 1.2, gx + size * (2.2 + lastLen * 0.52));
    p.wax([[cxCur, cy - size * 0.45], [cxCur, cy + size * 0.38]], C.lime, { w: size * 0.48, p: 1, hand: 0 });

    waxPanel(p, rect(gx - 1, gy1 - size * 1.05, gx1 - gx + 2, size * 1.06), '#223352', { maxBands: 3 });
    p.spot(gx + size * 0.9, gy1 - size * 0.5, size * 0.25, C.lime, 1);
    // subtle diagonal glass reflection sheen
    p.glaze(
      [
        [gx + (gx1 - gx) * 0.58, gy0],
        [gx + (gx1 - gx) * 0.78, gy0],
        [gx + (gx1 - gx) * 0.48, gy1],
        [gx + (gx1 - gx) * 0.3, gy1],
      ],
      C.white,
      0.07
    );
  });
  p.outline(glass, { ink: '#0d121c', w: 1.2, p: 0.86 });

  // 3. cylindrical dark hinge bar + perspective aluminum keyboard deck, recessed keycap rows, trackpad & front lip
  p.wax([[x - w * 0.36, y + 0.5], [x + w * 0.36, y + 0.5]], '#181c26', { w: 4.5, p: 1, hand: 0 });

  const deckY1 = y + w * 0.21;
  const kb: Pt[] = [
    [x - w / 2 + 5, y + 1],
    [x + w / 2 - 5, y + 1],
    [x + w / 2 + w * 0.1, deckY1],
    [x - w / 2 - w * 0.1, deckY1],
  ];
  const frontLip: Pt[] = [
    kb[3],
    kb[2],
    [kb[2][0] - 2, deckY1 + 6.5],
    [kb[3][0] + 2, deckY1 + 6.5],
  ];
  waxPanel(p, frontLip, '#8d97a5', { maxBands: 3 });
  p.outline(frontLip, { ink: '#323846', w: 1.4, p: 0.84 });
  // thumb-notch indent at center of front lip
  p.wax([[x - w * 0.08, deckY1 + 1.8], [x + w * 0.08, deckY1 + 1.8]], '#5b6472', { w: 2.6, p: 0.95, hand: 0 });

  waxPanel(p, kb, '#cfd6df', { maxBands: 10 });
  p.clip(kb, () => {
    p.glaze(kb, C.sky, 0.1);
    // recessed dark keywell
    const well: Pt[] = [
      [x - w * 0.43, y + w * 0.024],
      [x + w * 0.43, y + w * 0.024],
      [x + w * 0.49, y + w * 0.128],
      [x - w * 0.49, y + w * 0.128],
    ];
    waxPanel(p, well, '#2a303c', { maxBands: 6 });
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const t0 = (r + 0.14) / rows;
      const t1 = (r + 0.84) / rows;
      const ry0 = lerp(y + w * 0.027, y + w * 0.125, t0);
      const ry1 = lerp(y + w * 0.027, y + w * 0.125, t1);
      const halfSpan = lerp(w * 0.415, w * 0.475, (t0 + t1) * 0.5);
      const cols = 11;
      for (let c = 0; c < cols; c++) {
        // merge middle keys on bottom row into a clean spacebar
        if (r === rows - 1 && c > 3 && c < 7) continue;
        const cEnd = r === rows - 1 && c === 3 ? 7 : c + 1;
        const kx0 = lerp(x - halfSpan, x + halfSpan, c / cols) + 1.1;
        const kx1 = lerp(x - halfSpan, x + halfSpan, cEnd / cols) - 1.1;
        p.wax([[kx0, (ry0 + ry1) * 0.5], [kx1, (ry0 + ry1) * 0.5]], '#171b24', {
          w: Math.max(2.2, ry1 - ry0),
          p: 0.96,
          hand: 0,
        });
      }
    }
    // centered rectangular glass trackpad below the spacebar
    const tp: Pt[] = [
      [x - w * 0.13, y + w * 0.142],
      [x + w * 0.13, y + w * 0.142],
      [x + w * 0.145, y + w * 0.196],
      [x - w * 0.145, y + w * 0.196],
    ];
    p.glaze(tp, '#9aa5b4', 0.35);
    p.outline(tp, { ink: '#6e7785', w: 1.0, p: 0.78 });
  });
  p.outline(kb, { ink: '#323846', w: 1.7, p: 0.86 });
}

/** A string of fairy lights along a curve. */
export function fairyLights(p: Painter, pts: Pt[], colors: string[]): void {
  p.pen(pts, { ink: 'dark', w: 1.6, p: 0.7, dots: false });
  for (let i = 1; i < pts.length - 1; i += 2) {
    const [x, y] = pts[i];
    const col = colors[i % colors.length];
    halo(p, x, y + 6, 5, 22, [col, C.lemon], { rays: 5, sparks: 1, p: 0.5 });
    p.dot(x, y + 6, 4.2, col, 0.95);
    p.dot(x, y + 6, 1.8, 'white', 0.95);
  }
}

export function potPlant(p: Painter, x: number, y: number, s: number, leaf: string = C.leaf): void {
  const R = rng('plant', x, y);
  const rimY = y - s * 0.6;
  const leafInk = shade(leaf, -0.48);
  const potInk = shade(C.terracotta, -0.48);
  // Dark rich potting soil peeking above the rim
  p.fill(ellipse(x, rimY, s * 0.38, s * 0.08, 16), C.bark, { w: 4, p: 0.95, passes: 1 });
  // Back shaded fronds, then front sunlit fronds with graceful arch & central midribs
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const a = -Math.PI / 2 + (t - 0.5) * 2.15 + (R() - 0.5) * 0.2;
    const l = s * (0.68 + 0.45 * Math.sin(t * Math.PI) + R() * 0.25);
    const sx = x + (t - 0.5) * s * 0.34;
    const sy = rimY + s * 0.02;
    const droop = Math.abs(Math.cos(a)) * l * 0.24;
    const mid: Pt = [sx + Math.cos(a) * l * 0.52, sy + Math.sin(a) * l * 0.56 - l * 0.08];
    const tip: Pt = [sx + Math.cos(a) * l, sy + Math.sin(a) * l + droop];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const hw = s * (0.1 + R() * 0.055);
    const leafShape = smooth(
      [
        [sx, sy],
        [mid[0] + nx * hw, mid[1] + ny * hw],
        tip,
        [mid[0] - nx * hw, mid[1] - ny * hw],
      ],
      true,
      2
    );
    const col = i < 4 ? shade(leaf, -0.14) : i % 2 === 0 ? leaf : shade(leaf, 0.14);
    p.fill(leafShape, col, { w: 4, p: 0.95, passes: 1, angle: (a * 180) / Math.PI });
    p.pen(smooth([[sx, sy], mid, tip], false, 2), { ink: shade(col, -0.26), w: 1.2, p: 0.58, dots: false });
    p.outline(leafShape, { ink: leafInk, w: 1.35, p: 0.68 });
  }
  groundShadow(p, x, y + 4, s * 0.48, s * 0.1);
  const pot: Pt[] = [[x - s * 0.4, rimY], [x + s * 0.4, rimY], [x + s * 0.3, y], [x - s * 0.3, y]];
  p.fill(pot, C.terracotta, { w: 5, p: 1, passes: 1, angle: 80, lit: 0.48 });
  p.clip(pot, () => {
    p.glaze(rect(x + s * 0.08, rimY, s * 0.35, s * 0.62), shade(C.terracotta, -0.24), 0.34);
    p.glaze(rect(x - s * 0.36, rimY, s * 0.2, s * 0.62), shade(C.terracotta, 0.18), 0.26);
    p.glaze(rect(x - s * 0.42, rimY, s * 0.84, s * 0.12), shade(C.terracotta, -0.32), 0.28);
  });
  p.outline(pot, { ink: potInk, w: 1.7, p: 0.82 });
  const lip = rect(x - s * 0.44, y - s * 0.66, s * 0.88, s * 0.11);
  p.fill(lip, shade(C.terracotta, 0.08), { w: 4, p: 1, passes: 1 });
  p.outline(lip, { ink: potInk, w: 1.55, p: 0.8 });
}

/** Sailing ship, side view. */
export function ship(p: Painter, x: number, y: number, s: number, o: { sail?: string; hull?: string; f?: number; lateen?: boolean; sails?: number } = {}): void {
  const f = o.f ?? 1;
  const hull: Pt[] = smooth(
    [
      [x - f * s * 0.6, y - s * 0.22],
      [x - f * s * 0.45, y],
      [x + f * s * 0.45, y],
      [x + f * s * 0.7, y - s * 0.28],
    ],
    false,
    2
  );
  const hullShape = hull.concat([[x - f * s * 0.6, y - s * 0.22]]);
  const masts = o.sails ?? 1;
  for (let m = 0; m < masts; m++) {
    const mx = x + f * s * (masts === 1 ? 0.05 : -0.2 + m * 0.4);
    const mh = s * (masts === 1 ? 1.0 : 0.95 - Math.abs(m - (masts - 1) / 2) * 0.15);
    p.wax([[mx, y - s * 0.15], [mx, y - s * 0.15 - mh]], C.bark, { w: Math.max(3, s * 0.035), p: 1, hand: 0 });
    let sail: Pt[];
    if (o.lateen) {
      sail = smooth([[mx - f * s * 0.45, y - s * 0.3], [mx + f * s * 0.05, y - s * 0.15 - mh], [mx + f * s * 0.2, y - s * 0.35]], true, 1);
    } else {
      // a square sail on its yard, bellied by the wind
      const top = y - s * 0.15 - mh * 0.9;
      const bot = y - s * 0.35;
      const hw = s * 0.32;
      const belly = f * s * 0.07;
      sail = [];
      for (let i = 0; i <= 6; i++) sail.push([mx - hw + (2 * hw * i) / 6, top + Math.sin((Math.PI * i) / 6) * s * 0.02]);
      for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        sail.push([mx + hw + s * 0.03 * t + belly * Math.sin(Math.PI * t), top + (bot - top) * t]);
      }
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        sail.push([mx + hw + s * 0.03 - 2 * (hw + s * 0.03) * t, bot + Math.sin(Math.PI * t) * s * 0.06]);
      }
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        sail.push([mx - hw - s * 0.03 * (1 - t) + belly * Math.sin(Math.PI * (1 - t)), bot + (top - bot) * t]);
      }
      p.wax([[mx - hw - s * 0.05, top], [mx + hw + s * 0.05, top]], C.bark, { w: Math.max(2.5, s * 0.03), p: 1, hand: 0.3 });
    }
    p.fill(sail, o.sail ?? C.ivory, { w: 6, p: 1, angle: 80, lit: 0.5 });
    p.outline(sail, { w: 1.8, p: 0.85 });
  }
  p.fill(hullShape, o.hull ?? C.umber, { w: 6, p: 1, angle: 5, lit: 0.42 });
  p.outline(hullShape, { w: 2, p: 0.85 });
  p.pen([[x - s * 0.65, y + 4], [x + s * 0.7, y + 4]], { ink: 'light', w: 1.6, p: 0.6, dots: false });
}

export { shade };
