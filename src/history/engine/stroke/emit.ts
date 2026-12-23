/**
 * Physical five-tool GPU stroke painter (WAX, PEN, GEL, PENCIL, LINER).
 * Replaces flat triangulated polygon washes and digital gradients with chained
 * zig-zag scribbles, multi-layer crayon coats, curved pen hatch bundles,
 * ruled/compass drafting, 32-bone GPU rigs, root-anchored sway, and 12fps live layers.
 */
import polygonClipping, { MultiPolygon } from 'polygon-clipping';
import { Pt, arc, bbox, ellipse, smooth, spans, triangulate } from '../geom';
import { arcLengths, traceHand } from '../hand';
import { Atmos, INK, Ink, atmosFor, gradeRgb, hexToRgb, mix, shade } from '../palette';
import { Rng, TAU, clamp, lerp, rng } from '../rng';
import { Rig, SkinFn } from '../rig';
import type {
  Anim,
  AtOpts,
  Box,
  CompassOpts,
  Cell,
  HatchOpts,
  Hot,
  LayerOpts,
  LayerSpec,
  LiveDrawFn,
  LiveEnv,
  Painter,
  PenOpts,
  RuledOpts,
  ScribbleOpts,
  StippleOpts,
  Stop,
  SwayOpts,
  TickFn,
  ToolStrokeOpts,
  WaxOpts,
  LayOpts,
} from '../painter';
import { inkOf, pickStop, project } from '../painter';
import { LayerMesh, MeshBuilder, StrokeStyle, TOOL } from './mesh';
import glyphData from './glyphs.json';

interface StrokeLayer {
  spec: LayerSpec;
  mesh: MeshBuilder;
  marks: number;
  order: number;
  /** Marks that are line work (pen, liner, handwriting): drawn in before the colour. */
  lines: number[];
}

/**
 * The order a layer draws itself in. A hand drawing in crayon and ballpoint puts
 * the ink down first, a quick sketch of the whole thing, and colours it after; so
 * the line marks of a layer are born in the first part of its drawing-in, in the
 * order they were made, and the crayon, pencil and fills in the rest, starting a
 * little before the last lines are done. Only when a mark is born changes, not the
 * order layers are painted in: the colour still lies under the ink.
 */
export function birthOrder(marks: number, lines: readonly number[]): Float32Array | null {
  const L = lines.length;
  const T = marks - L;
  if (L === 0 || T <= 0) return null;
  const sketch = clamp(0.18 + (0.5 * L) / marks, 0.24, 0.46);
  const from = sketch * 0.62;
  const out = new Float32Array(marks);
  const isLine = new Uint8Array(marks);
  for (const m of lines) if (m >= 0 && m < marks) isLine[m] = 1;
  let li = 0;
  let ti = 0;
  for (let m = 0; m < marks; m++) {
    if (isLine[m]) out[m] = (sketch * li++) / Math.max(1, L - 1);
    else out[m] = from + ((1 - from) * ti++) / Math.max(1, T - 1);
  }
  return out;
}

export interface StrokeOut {
  layers: Array<{ spec: LayerSpec; mesh: LayerMesh }>;
  hots: Hot[];
}

export interface SceneRuntime {
  rigs: Map<string, Rig>;
  ticks: TickFn[];
  lives: Map<string, LiveDrawFn>;
}

interface Glyph {
  adv: number;
  verts: number[];
  tris: number[];
}
interface FontData {
  ascender: number;
  descender: number;
  glyphs: Record<string, Glyph>;
}
const GLYPHS = glyphData as unknown as { unit: number; fonts: Record<string, FontData> };

const DEFAULT_ENV: LiveEnv = { zoom: 1, f: 0, look: [0, 0], pointer: null, poked: () => 0 };
const IDENTITY_SKIN: SkinFn = () => [0, 0, 1];
type Mat23 = [number, number, number, number, number, number];
const ID_MAT: Mat23 = [1, 0, 0, 0, 1, 0];

const pByte = (p: number) => Math.round(clamp(p / 1.25, 0, 1) * 255);
const bByte = (b: number) => Math.round(clamp(b / 2, 0, 1) * 255);
const uByte = (v: number) => Math.round(clamp(v, 0, 1) * 255);

/** Past this, a mark reaches the rim of the drawing and is stretched to fill a wider portal. */
const RIM = 786;

export class StrokePainter implements Painter {
  private readonly layersMap = new Map<string, StrokeLayer>();
  private cur!: StrokeLayer;
  private afterPortal = false;
  private marked = 0;
  private windAmt = 0;
  private glowAmt = 0;
  private salt = 0;
  private clips: MultiPolygon[] = [];
  private xformStack: Mat23[] = [ID_MAT];
  private skinStack: SkinFn[] = [IDENTITY_SKIN];
  private swayStack: Array<{ root: Pt; height: number; amp: number; phase: number; pow: number }> = [];

  readonly missing = new Set<string>();
  private readonly hots: Hot[] = [];
  private readonly rigs = new Map<string, Rig>();
  private readonly ticks: TickFn[] = [];
  private readonly lives = new Map<string, LiveDrawFn>();

  private readonly atmos: Atmos;
  private readonly runtimeOnly: boolean;

  constructor(o: { atmos?: Atmos; runtimeOnly?: boolean } = {}) {
    this.atmos = o.atmos ?? atmosFor('#f5f0e3');
    this.runtimeOnly = !!o.runtimeOnly;
    this.layer('main');
  }

  get lightDir(): Pt {
    return this.atmos.light;
  }
  get layerName(): string {
    return this.cur.spec.name;
  }
  get layerRho(): number {
    return this.cur.spec.rho;
  }
  get layerAnim(): Anim | null {
    return this.cur.spec.anim;
  }

  /** Reuses this painter for a single 12fps dynamic live layer pass. */
  resetLiveLayer(name: string): void {
    let st = this.layersMap.get(name);
    if (!st) {
      this.layer(name, { live: true });
      st = this.layersMap.get(name)!;
    }
    st.mesh.reset();
    st.marks = 0;
    st.lines = [];
    this.cur = st;
    this.salt = 0;
    this.clips = [];
    this.xformStack = [ID_MAT];
    this.skinStack = [IDENTITY_SKIN];
    this.swayStack = [];
    this.windAmt = 0;
    this.glowAmt = 0;
  }

  finishLiveReuse(name: string): { verts: Uint8Array; index: Uint32Array; nv: number; ni: number } {
    const st = this.layersMap.get(name)!;
    return st.mesh.finishReuse(st.marks, birthOrder(st.marks, st.lines));
  }

  runtime(): SceneRuntime {
    return { rigs: this.rigs, ticks: this.ticks, lives: this.lives };
  }

  finish(): StrokeOut {
    const ls = [...this.layersMap.values()].filter((l) => l.marks > 0 || !!l.spec.live).sort((a, b) => a.order - b.order);
    return {
      layers: ls.map((l) => {
        const mesh = l.mesh.finish(l.marks, birthOrder(l.marks, l.lines));
        l.spec.box = mesh.box;
        l.spec.count = l.marks;
        return { spec: l.spec, mesh };
      }),
      hots: this.hots,
    };
  }

  layer(name: string, o: LayerOpts = {}): this {
    let st = this.layersMap.get(name);
    if (!st) {
      const spec: LayerSpec = {
        name,
        rho: o.rho ?? 1,
        front: this.afterPortal,
        veil: !!o.veil,
        undraw: o.undraw ?? [0.16, 0.6],
        draw: o.draw ?? null,
        enter: o.enter ?? null,
        exit: o.exit,
        anim: o.anim ?? null,
        hold: !!o.hold,
        apron: o.apron ?? (!o.anim && (o.rho ?? 1) < 1.2),
        live: !!o.live,
        rig: !!o.rig,
        box: null,
        count: 0,
      };
      st = { spec, mesh: new MeshBuilder(), marks: 0, order: o.live ? this.marked++ : Infinity, lines: [] };
      this.layersMap.set(name, st);
    }
    this.cur = st;
    return this;
  }

  portal(): void {
    this.afterPortal = true;
  }

  hot(group: string, shape: Pt[]): void {
    this.hots.push({ group, shape: this.xfPts(shape), rho: this.cur.spec.rho });
  }

  wind(amount: number): void {
    this.windAmt = clamp(amount, 0, 1);
  }

  glow(amount: number): void {
    this.glowAmt = clamp(amount, 0, 1);
  }

  with(o: { wind?: number; glow?: number }, fn: () => void): void {
    const w = this.windAmt;
    const g = this.glowAmt;
    if (o.wind !== undefined) this.wind(o.wind);
    if (o.glow !== undefined) this.glow(o.glow);
    fn();
    this.windAmt = w;
    this.glowAmt = g;
  }

  sway(o: SwayOpts, fn: () => void): void {
    const root = this.xfPt(o.root);
    this.swayStack.push({
      root,
      height: Math.max(1, o.height),
      amp: o.amp ?? 10,
      phase: o.phase ?? (root[0] * 0.017 + root[1] * 0.011),
      pow: o.pow ?? 1.6,
    });
    fn();
    this.swayStack.pop();
  }

  at(o: AtOpts, fn: () => void): void {
    const m = this.xformStack[this.xformStack.length - 1];
    const tx = o.x ?? 0;
    const ty = o.y ?? 0;
    const rot = o.rot ?? 0;
    const sx = o.sx ?? o.s ?? 1;
    const sy = o.sy ?? o.s ?? 1;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const la = c * sx;
    const lb = -s * sy;
    const lc = s * sx;
    const ld = c * sy;
    const next: Mat23 = [
      m[0] * la + m[1] * lc,
      m[0] * lb + m[1] * ld,
      m[0] * tx + m[1] * ty + m[2],
      m[3] * la + m[4] * lc,
      m[3] * lb + m[4] * ld,
      m[3] * tx + m[4] * ty + m[5],
    ];
    this.xformStack.push(next);
    fn();
    this.xformStack.pop();
  }

  puppet(name: string, o: LayerOpts = {}): { rig: Rig } {
    this.layer(name, { ...o, rig: true });
    let rig = this.rigs.get(name);
    if (!rig) {
      rig = new Rig();
      this.rigs.set(name, rig);
    }
    return { rig };
  }

  bind(skin: SkinFn, fn: () => void): void {
    this.skinStack.push(skin);
    fn();
    this.skinStack.pop();
  }

  live(name: string, o: LayerOpts, fn: LiveDrawFn): void {
    const prev = this.layerName;
    this.layer(name, { ...o, live: true });
    this.lives.set(name, fn);
    if (!this.runtimeOnly) {
      fn(this, 0, DEFAULT_ENV);
    }
    this.layer(prev);
  }

  tick(fn: TickFn): void {
    this.ticks.push(fn);
  }

  // ---------------------------------------------------------------- internals

  private next(seed?: string | number): Rng {
    this.salt++;
    return rng('stroke', this.salt, seed ?? '');
  }

  private begin(line = false): number {
    const st = this.cur;
    if (st.order === Infinity) st.order = this.marked++;
    if (line) st.lines.push(st.marks);
    return st.marks++;
  }

  private color(hex: string, a = 1): [number, number, number, number] {
    const [r, g, b] = gradeRgb(hexToRgb(hex), this.atmos.grade);
    return [r, g, b, Math.round(clamp(a, 0, 1) * 255)];
  }

  private xfPt(p: Pt): Pt {
    const m = this.xformStack[this.xformStack.length - 1];
    if (m === ID_MAT) return p;
    return [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]];
  }

  private xfPts(pts: Pt[]): Pt[] {
    const m = this.xformStack[this.xformStack.length - 1];
    if (m === ID_MAT) return pts;
    return pts.map((p) => [m[0] * p[0] + m[1] * p[1] + m[2], m[3] * p[0] + m[4] * p[1] + m[5]] as Pt);
  }

  private swayAt(x: number, y: number): [number, number] {
    const top = this.swayStack[this.swayStack.length - 1];
    if (top) {
      const dist = Math.hypot(x - top.root[0], y - top.root[1]);
      const t = clamp(dist / top.height, 0, 1.4);
      const amp = top.amp * Math.pow(t, top.pow);
      const ph = (((top.phase % TAU) + TAU) % TAU) / TAU;
      return [amp, Math.round(ph * 255) & 255];
    }
    if (this.windAmt > 0) {
      const ph = ((((x * 0.008 + y * 0.004) % TAU) + TAU) % TAU) / TAU;
      return [this.windAmt * 6.5, Math.round(ph * 255) & 255];
    }
    return [0, 0];
  }

  private emitRibbon(
    pts: Pt[],
    w: number,
    style: StrokeStyle,
    mark: number,
    capA: boolean,
    capB: boolean
  ): void {
    if (this.runtimeOnly || pts.length < 2) return;
    const hw = Math.max(0.35, w * 0.5);
    const arcData = arcLengths(pts);
    const L = Math.max(0.1, arcData.total);
    const n = pts.length;
    const mesh = this.cur.mesh;
    const skin = this.skinStack[this.skinStack.length - 1];
    const base = mesh.nv;

    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      let dx = next[0] - prev[0];
      let dy = next[1] - prev[1];
      const l = Math.hypot(dx, dy);
      let nx = 0;
      let ny = 1;
      if (l > 1e-6) {
        nx = -dy / l;
        ny = dx / l;
      }
      const [b0, b1, wt] = skin(p[0], p[1]);
      const [sway, swayPhase] = this.swayAt(p[0], p[1]);
      const cap: 0 | 1 | 2 = i === 0 && capA ? 1 : i === n - 1 && capB ? 2 : 0;
      const s = arcData.s[i];
      mesh.vert({ x: p[0], y: p[1], nx, ny, s, L, hw, mark, sway, swayPhase, side: -1, cap, b0, b1, wt, style });
      mesh.vert({ x: p[0], y: p[1], nx, ny, s, L, hw, mark, sway, swayPhase, side: 1, cap, b0, b1, wt, style });
      if (i > 0) {
        const a = base + (i - 1) * 2;
        const c = base + i * 2;
        mesh.tri(a, a + 1, c);
        mesh.tri(a + 1, c + 1, c);
      }
    }
  }

  private emitStrokeClipped(
    raw: Pt[],
    w: number,
    style: StrokeStyle,
    mark: number,
    closed = false,
    hand = 1,
    seed?: string | number
  ): void {
    if (this.runtimeOnly || raw.length < 2) return;
    const pts = this.xfPts(raw);
    const traced = hand > 0.001 ? traceHand(pts, { w, hand, closed, seed }).pts : closed ? [...pts, pts[0]] : pts;
    const clip = this.clips[this.clips.length - 1];
    if (!clip) {
      this.emitRibbon(traced, w, style, mark, true, true);
      return;
    }
    for (const run of clipLine(traced, clip)) {
      this.emitRibbon(run.pts, w, style, mark, run.capA, run.capB);
    }
  }

  // ---------------------------------------------------------------- 5 physical tools

  wax(pts: Pt[], color: string, o: ToolStrokeOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const w = o.w ?? 10;
    const p = o.p ?? 0.9;
    const style: StrokeStyle = {
      tool: TOOL.WAX,
      rgba: this.color(color, o.alpha ?? 1),
      press: pByte(p),
      seed: R() * 1000,
      boil: bByte(o.boil ?? 1),
      body: uByte(o.body ?? 0.6),
    };
    this.emitStrokeClipped(pts, w, style, mark, !!o.closed, o.hand ?? 1, o.seed ?? this.salt);
  }

  pen(pts: Pt[], o: PenOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin(true);
    const col = inkOf(o.ink, INK.line);
    const w = o.w ?? 2.1;
    const p = o.p ?? 0.86;
    const basePts = o.smooth ? smooth(pts, !!o.closed, o.smooth) : pts;
    const hand = o.hand ?? (o.wobble !== undefined ? o.wobble : 0.85);
    const style: StrokeStyle = {
      tool: TOOL.PEN,
      rgba: this.color(col, 1),
      press: pByte(p),
      seed: R() * 1000,
      boil: bByte(o.boil ?? 1),
      body: uByte(0.5),
    };
    this.emitStrokeClipped(basePts, w, style, mark, !!o.closed, hand, o.seed ?? this.salt);
  }

  gel(pts: Pt[], color: string, o: ToolStrokeOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const style: StrokeStyle = {
      tool: TOOL.GEL,
      rgba: this.color(inkOf(color, color), o.alpha ?? 0.96),
      press: pByte(o.p ?? 1.0),
      seed: R() * 1000,
      boil: bByte(o.boil ?? 0.9),
      body: uByte(o.body ?? 0.85),
    };
    this.emitStrokeClipped(pts, o.w ?? 2.2, style, mark, !!o.closed, o.hand ?? 0.55, o.seed ?? this.salt);
  }

  pencil(pts: Pt[], color: string, o: ToolStrokeOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const style: StrokeStyle = {
      tool: TOOL.PENCIL,
      rgba: this.color(inkOf(color, color), o.alpha ?? 0.9),
      press: pByte(o.p ?? 0.72),
      seed: R() * 1000,
      boil: bByte(o.boil ?? 1),
      body: uByte(o.body ?? 0.55),
    };
    this.emitStrokeClipped(pts, o.w ?? 2.4, style, mark, !!o.closed, o.hand ?? 0.75, o.seed ?? this.salt);
  }

  liner(pts: Pt[], color: Ink | string = 'dark', o: ToolStrokeOpts = {}): void {
    if (pts.length < 2) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin(true);
    const style: StrokeStyle = {
      tool: TOOL.LINER,
      rgba: this.color(inkOf(color, INK.dark), o.alpha ?? 0.96),
      press: pByte(o.p ?? 0.9),
      seed: R() * 1000,
      boil: bByte(o.boil ?? 0.85),
      body: uByte(o.body ?? 0.7),
    };
    this.emitStrokeClipped(pts, o.w ?? 1.5, style, mark, !!o.closed, o.hand ?? 0.35, o.seed ?? this.salt);
  }

  outline(shape: Pt[], o: PenOpts = {}): void {
    this.pen(shape, { ...o, closed: true });
  }

  /** Straightedge technical line with natural tip overshoot and rare mid-line lift. */
  ruled(a: Pt, b: Pt, o: RuledOpts = {}): void {
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = Math.hypot(dx, dy);
    if (L < 0.5) return;
    const ux = dx / L;
    const uy = dy / L;
    const over = o.over ?? clamp(L * 0.015, 0.8, 3.0);
    const p0: Pt = [a[0] - ux * over * (0.5 + R() * 0.7), a[1] - uy * over * (0.5 + R() * 0.7)];
    const p1: Pt = [b[0] + ux * over * (0.5 + R() * 0.7), b[1] + uy * over * (0.5 + R() * 0.7)];
    const tool = o.tool ?? 'liner';
    const emitSeg = (u: Pt, v: Pt) => {
      if (tool === 'pen') this.pen([u, v], { ink: o.ink ?? 'line', w: o.w ?? 1.6, p: o.p ?? 0.85, hand: 0.22, boil: o.boil ?? 0.75 });
      else if (tool === 'pencil') this.pencil([u, v], inkOf(o.ink, INK.graphite), { w: o.w ?? 1.8, p: o.p ?? 0.72, hand: 0.25, boil: o.boil ?? 0.8 });
      else this.liner([u, v], o.ink ?? 'line', { w: o.w ?? 1.45, p: o.p ?? 0.86, hand: 0.18, boil: o.boil ?? 0.75 });
    };
    if (L > 110 && R() < 0.28) {
      const cut = lerp(0.35, 0.65, R());
      const gap = 2.5 + R() * 3.5;
      emitSeg(p0, [a[0] + ux * (L * cut - gap * 0.5), a[1] + uy * (L * cut - gap * 0.5)]);
      emitSeg([a[0] + ux * (L * cut + gap * 0.5), a[1] + uy * (L * cut + gap * 0.5)], p1);
    } else {
      emitSeg(p0, p1);
    }
  }

  /** Compass-drafted arc or circle with subtle radius creep and closing overlap. */
  compass(cx: number, cy: number, r: number, o: CompassOpts = {}): void {
    const R = this.next(o.seed);
    if (this.runtimeOnly || r < 0.5) return;
    const a0 = o.a0 ?? 0;
    const full = o.a0 === undefined && o.a1 === undefined;
    const a1 = (o.a1 ?? TAU) + (full ? (0.06 + R() * 0.12) : 0);
    const n = clamp(Math.round(Math.abs(a1 - a0) * Math.max(8, r * 0.22)), 16, 72);
    const creep = (R() - 0.5) * 0.022 * r;
    const pts: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const a = lerp(a0, a1, t);
      const rr = r + creep * t;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    const tool = o.tool ?? 'liner';
    if (tool === 'pen') this.pen(pts, { ink: o.ink ?? 'line', w: o.w ?? 1.6, p: o.p ?? 0.85, hand: 0.25, boil: o.boil ?? 0.8 });
    else if (tool === 'pencil') this.pencil(pts, inkOf(o.ink, INK.graphite), { w: o.w ?? 1.8, p: o.p ?? 0.72, hand: 0.28, boil: o.boil ?? 0.8 });
    else this.liner(pts, o.ink ?? 'line', { w: o.w ?? 1.45, p: o.p ?? 0.86, hand: 0.2, boil: o.boil ?? 0.8 });
  }

  // ---------------------------------------------------------------- physical area fills (scribble / lay / hatch / stipple)

  /**
   * Fills a polygon with continuous back-and-forth zig-zag wax or pencil strokes
   * along scanline spans, letting real paper breathe between strokes and edges.
   */
  scribble(shape: Pt[], o: ScribbleOpts): void {
    if (shape.length < 3) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const pts = this.xfPts(shape);
    const ang = ((o.angle ?? 24) * Math.PI) / 180;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // rotate polygon into scanline frame (u along stroke, v across rows)
    const reg = o.register ?? 0;
    const ox = reg > 0 ? (R() - 0.5) * reg * 2 : 0;
    const oy = reg > 0 ? (R() - 0.5) * reg * 2 : 0;
    const rotPoly: Pt[] = pts.map(([x, y]) => {
      const px = x + ox;
      const py = y + oy;
      return [px * ca + py * sa, -px * sa + py * ca];
    });
    const b = bbox(rotPoly);
    const spanV = b.y1 - b.y0;
    const spanU = b.x1 - b.x0;
    if (spanV < 0.5 || spanU < 0.5) return;

    const maxRows = o.maxRows ?? 28;
    const baseW = o.w ?? 12;
    const gap = o.gap ?? 0.64;
    // Few rows over a big wall make a crayon as wide as a brick is long, which no edge
    // can be kept to: over an exact coat the rows stay a hand's width, however many it takes.
    const wide = spanV / maxRows;
    const step = Math.max(baseW * gap, o.within ? Math.min(wide, 24) : wide);
    const effW = Math.max(baseW, step * 1.48);
    const inset = effW * 0.22;

    const style: StrokeStyle = {
      tool: o.tool === 'pencil' ? TOOL.PENCIL : TOOL.WAX,
      rgba: this.color(o.color, o.alpha ?? 1),
      press: pByte(o.p ?? 0.88),
      seed: R() * 1000,
      boil: bByte(o.boil ?? 0.85),
      body: uByte(0.62),
    };

    const toWorld = (u: number, v: number): Pt => [u * ca - v * sa, u * sa + v * ca];
    const clip = this.clips[this.clips.length - 1];
    /**
     * The spans a row may cover. A row is a ribbon effW wide, so where the outline
     * curves or slants across it, a span read along its centre lets one side of the
     * ribbon stand out past the edge (a pale ragged halo round a saucer, a page on
     * dark wood). Each span is narrowed to what is still inside a little above and
     * below the centre, unless that would starve a thin slanted part of the shape.
     */
    const reach = effW * (o.within ? 0.5 : 0.3);
    // Set back too far, the paper shows in the cusps between neighbouring rows'
    // round ends wherever two surfaces butt together (a wall on a wainscot); a
    // fifth of the width keeps those closed and halves what stands past the edge.
    // Over an exact coat there is no paper to show, so the rows stop well inside it.
    const pull = effW * (o.within ? 0.54 : 0.22);
    // and there a hand's unevenness only ever falls short of the line
    const ragged = () => (o.within ? R() * 0.5 : R() - 0.5) * inset * 0.55;
    const rim = (u: number, v: number): boolean => {
      const [x, y] = toWorld(u, v);
      return Math.abs(x) > RIM || Math.abs(y) > RIM;
    };
    const rowSpans = (v: number): Array<[number, number]> => {
      const at = spans(rotPoly, v);
      if (reach < 1.5 || !at.length) return at;
      const above = spans(rotPoly, v - reach);
      const below = spans(rotPoly, v + reach);
      return at.flatMap(([u0, u1]): Array<[number, number]> => {
        let s0 = u0;
        let s1 = u1;
        for (const side of [above, below]) {
          let best = 0;
          let b0 = s0;
          let b1 = s1;
          for (const [w0, w1] of side) {
            const o = Math.min(u1, w1) - Math.max(u0, w0);
            if (o > best) {
              best = o;
              b0 = w0;
              b1 = w1;
            }
          }
          if (best > 0) {
            s0 = Math.max(s0, b0);
            s1 = Math.min(s1, b1);
          } else if (o.within && !rim((u0 + u1) / 2, v)) {
            // half the ribbon would stand outside, and the coat beneath already covers here
            return [];
          }
        }
        if (o.within) return s1 - s0 > effW * 0.4 ? [[s0, s1]] : [];
        return s1 - s0 >= (u1 - u0) * 0.45 ? [[s0, s1]] : [[u0, u1]];
      });
    };
    // over an exact coat, the turn from one row to the next never runs across a notch
    const notched = !!o.within && rotPoly.length > 4;
    const insideAt = (u: number, v: number): boolean => spans(rotPoly, v).some(([a, c]) => u >= a && u <= c);
    const emitChain = (chain: Pt[]) => {
      if (chain.length < 2) return;
      const traced = traceHand(chain, { w: effW, hand: o.hand ?? 0.55, seed: this.salt + chain.length, eps: clamp(effW * 0.14, 0.4, 1.8) }).pts;
      if (!clip) {
        this.emitRibbon(traced, effW, style, mark, true, true);
      } else {
        for (const run of clipLine(traced, clip)) this.emitRibbon(run.pts, effW, style, mark, run.capA, run.capB);
      }
    };

    /**
     * One back-and-forth pass over the rows of the shape, kept to the columns
     * u0..u1 (with ragged, overlapping seams) so a wide area is laid patch by patch
     * the way a hand covers a big sheet, never in rows running edge to edge.
     */
    const pass = (U0: number, U1: number, start: number, jitter: number, st: StrokeStyle) => {
      const local = st === style ? emitChain : (chain: Pt[]) => {
        if (chain.length < 2) return;
        const traced = traceHand(chain, { w: effW, hand: o.hand ?? 0.55, seed: this.salt + chain.length + U0, eps: clamp(effW * 0.14, 0.4, 1.8) }).pts;
        if (!clip) this.emitRibbon(traced, effW, st, mark, true, true);
        else for (const run of clipLine(traced, clip)) this.emitRibbon(run.pts, effW, st, mark, run.capA, run.capB);
      };
      const width = U1 - U0;
      let chain: Pt[] = [];
      let dir = R() < 0.5 ? 1 : -1;
      let lastU = 0;
      let lastV = 0;
      let rowsInChain = 0;
      for (let v = b.y0 + step * start; v <= b.y1 - step * 0.15; v += step * (1 - jitter + R() * jitter * 2)) {
        const raw = rowSpans(v);
        const ivs: Array<[number, number, boolean, boolean]> = [];
        for (const [u0, u1] of raw) {
          // seams overlap by a random amount on every row
          const sa = U0 - effW * (0.35 + R() * 0.9);
          const sc = U1 + effW * (0.35 + R() * 0.9);
          const a0 = Math.max(u0, sa);
          const c0 = Math.min(u1, sc);
          if (c0 - a0 > 1) ivs.push([a0, c0, a0 === u0, c0 === u1]);
        }
        if (!ivs.length) {
          if (chain.length >= 2) local(chain);
          chain = [];
          rowsInChain = 0;
          continue;
        }
        // chain the widest span; emit secondary spans on concave shapes as separate strokes
        let mainIdx = 0;
        for (let k = 1; k < ivs.length; k++) {
          if (ivs[k][1] - ivs[k][0] > ivs[mainIdx][1] - ivs[mainIdx][0]) mainIdx = k;
        }
        for (let k = 0; k < ivs.length; k++) {
          const [u0, u1, edgeA, edgeC] = ivs[k];
          // A row's end, and the turn into the next row, are as round as the
          // crayon is wide: set back from the outline, so the ribbon itself ends
          // near the outline instead of half a crayon past it.
          let a = u0 + (edgeA ? (rim(u0, v) ? effW * 0.1 : pull) + ragged() : 0);
          let c = u1 - (edgeC ? (rim(u1, v) ? effW * 0.1 : pull) + ragged() : 0);
          if (c - a < effW * 0.3) {
            const m = (u0 + u1) * 0.5;
            const h = Math.max(0.5, (u1 - u0) * 0.2);
            a = m - h;
            c = m + h;
          }
          if (c - a < 1) continue;
          if (k !== mainIdx) {
            local([toWorld(a, v), toWorld((a + c) * 0.5, v + (R() - 0.5) * step * 0.25), toWorld(c, v)]);
            continue;
          }
          const startU = dir > 0 ? a : c;
          const endU = dir > 0 ? c : a;
          const midU = (startU + endU) * 0.5;
          const sag = (R() - 0.5) * Math.min(step * 0.4, (c - a) * 0.04);
          // break chain if jump is too wide or chain gets long
          if (chain.length > 0 && notched && !insideAt((lastU + startU) / 2, (lastV + v) / 2)) {
            local(chain);
            chain = [];
            rowsInChain = 0;
          }
          if (chain.length > 0 && (Math.abs(startU - lastU) > Math.max(effW * 4.5, Math.min(spanU, width) * 0.45) || rowsInChain >= 10)) {
            local(chain);
            chain = [];
            rowsInChain = 0;
          }
          if (chain.length > 0) {
            chain.push(toWorld((lastU + startU) * 0.5 + dir * effW * 0.15, (lastV + v) * 0.5));
          }
          chain.push(toWorld(startU, v));
          if (c - a > effW * 3.5) chain.push(toWorld(midU, v + sag));
          chain.push(toWorld(endU, v));
          lastU = endU;
          lastV = v;
          dir = -dir;
          rowsInChain++;
        }
      }
      if (chain.length >= 2) local(chain);
    };

    const patchW = o.patch ?? clamp(effW * 15, 150, 420);
    if (spanU <= patchW * 1.45) {
      pass(-Infinity, Infinity, 0.45, 0.1, style);
      return;
    }
    // wide: columns with jittered seams, each with its own row phase and pressure
    const cols = Math.max(2, Math.round(spanU / patchW));
    const cw = spanU / cols;
    const seams: number[] = [b.x0 - 1];
    for (let k = 1; k < cols; k++) seams.push(b.x0 + cw * k + (R() - 0.5) * cw * 0.34);
    seams.push(b.x1 + 1);
    const p0 = o.p ?? 0.88;
    for (let k = 0; k < cols; k++) {
      const st: StrokeStyle = k === 0 ? style : { ...style, press: pByte(p0 * (0.9 + R() * 0.16)), seed: R() * 1000 };
      pass(k === 0 ? -Infinity : seams[k], k === cols - 1 ? Infinity : seams[k + 1], 0.2 + R() * 0.55, 0.17, st);
    }
  }

  /** Multi-layer crayon coat: 2-3 scribble passes rotated by `turn` degrees with diminishing width. */
  lay(shape: Pt[], colors: string[], o: LayOpts = {}): void {
    if (!colors.length || shape.length < 3) return;
    const baseAngle = o.angle ?? 22;
    const turn = o.turn ?? 26;
    const baseW = o.w ?? 12;
    const baseP = o.p ?? 0.88;
    for (let i = 0; i < colors.length; i++) {
      this.scribble(shape, {
        color: colors[i],
        w: baseW * Math.max(0.55, 1 - i * 0.16),
        p: baseP * (i === 0 ? 1 : 0.78 - i * 0.06),
        angle: baseAngle + i * turn,
        gap: o.gap ?? (i === 0 ? 0.62 : 0.78),
        register: o.register ?? (i === 0 ? 2.2 : 3.4),
        maxRows: o.maxRows ?? (i === 0 ? 26 : 18),
        tool: o.tool ?? 'wax',
        patch: o.patch,
        within: o.within,
        seed: `${o.seed ?? ''}:lay:${i}`,
      });
    }
  }

  fill(shape: Pt[], color: string, o: WaxOpts = {}): void {
    if (shape.length < 3) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const b = bbox(shape);
    const span = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    const w = o.w ?? clamp(span * 0.09, 5, 22);
    const p = o.p ?? 0.9;
    // a thin strip filled on the slant ends every row in a zigzag down both long
    // sides (a plinth that reads as torn paper): unless asked otherwise, its rows run
    // along it, as a hand fills a narrow band
    const bw = b.x1 - b.x0;
    const bh = b.y1 - b.y0;
    const thin = Math.min(bw, bh) < 64 && Math.min(bw, bh) * 5 < Math.max(bw, bh);
    const lean = R();
    const angle = o.angle ?? (thin ? (bw >= bh ? 0 : 90) + (lean - 0.5) * 5 : 18 + lean * 18);
    const passes = o.passes ?? (span > 45 ? 2 : 1);
    const vary = o.vary ?? 0.07;

    // Every opaque shape first gets an exact flat coat cut to its outline, a shade
    // deeper than the wax over it: the colour then ends where the outline does, and
    // the gaps between rows show the same crayon laid thinner instead of bare paper or
    // whatever stands behind. Paler washes only get one when they ask for it.
    const solid = p >= 0.85 && span >= 7 && o.under !== 0;
    const asked = o.under !== undefined && o.under >= 0.5;
    // the old under-rows drew one seed from the stream here: keep the count, so
    // every mark after this one keeps its own grain
    if (asked) this.next(`${o.seed ?? ''}under`);
    if (solid || asked) {
      const alpha = solid ? 0.94 : clamp(o.under ?? 0.5, 0.5, 1) * p * 0.86;
      this.emitFlat(this.clipPieces(this.xfPts(shape)), shade(color, solid ? -0.05 : 0.03), alpha, this.salt * 7.31);
    }
    const within = solid || asked;

    if (passes >= 2 || o.cross) {
      const c2 = vary > 0 ? shade(color, (R() < 0.5 ? 1 : -1) * vary) : color;
      this.lay(shape, o.cross ? [color, c2, shade(color, -0.14)] : [color, c2], {
        w,
        p,
        angle,
        turn: o.cross ? 62 : 24,
        gap: o.gap ?? 0.64,
        register: clamp(w * 0.2, 1.2, 4.5),
        maxRows: span > 900 ? 34 : 24,
        patch: o.len ? o.len * 1.6 : undefined,
        within,
        seed: o.seed,
      });
    } else {
      this.scribble(shape, {
        color,
        w,
        p,
        angle,
        gap: o.gap ?? 0.62,
        register: clamp(w * 0.18, 0.8, 3.5),
        maxRows: span > 900 ? 32 : 22,
        patch: o.len ? o.len * 1.6 : undefined,
        within,
        seed: o.seed,
      });
    }
    const lit = o.lit ?? (span >= 50 && span <= 560 ? 0.5 : 0);
    if (lit > 0.02 && p >= 0.7) this.model(shape, color, { lit });
    if (o.edge && o.edge > 0) {
      this.wax(shape, color, { w: o.edge, p: p * 0.85, closed: true, hand: 0.65 });
    }
  }

  /**
   * Models a filled shape by the drawing's light. The shade is what the shape leaves
   * bare of itself when it is slid a little toward the light, so it follows the
   * contour the way a hand shades a pot, a fold or the end of a beam; the lit edge is
   * the same thing slid the other way. A pencil hatch deepens the core of the shade.
   * Every shape of a drawing turns to the same light, which is most of what keeps
   * the picture in one key.
   */
  model(shape: Pt[], color: string, o: { lit?: number; tint?: string; hatch?: boolean; angle?: number } = {}): void {
    const R = this.next('model');
    if (this.runtimeOnly || shape.length < 3) return;
    const lit = o.lit ?? 0.5;
    const cool = o.tint ?? '#332d58';
    const [r, g, bl] = hexToRgb(color);
    const luma = 0.299 * r + 0.587 * g + 0.114 * bl;
    if (luma < 34) return;
    const m = this.xformStack[this.xformStack.length - 1];
    // the light's direction in the shape's own units
    const [lx0, ly0] = this.atmos.light;
    let lx = m[0] * lx0 + m[3] * ly0;
    let ly = m[1] * lx0 + m[4] * ly0;
    const ll = Math.hypot(lx, ly) || 1;
    lx /= ll;
    ly /= ll;
    // how thick the shape is: half the side of a square, the width of a strip
    let area = 0;
    let round = 0;
    for (let i = 0; i < shape.length; i++) {
      const [x0, y0] = shape[i];
      const [x1, y1] = shape[(i + 1) % shape.length];
      area += x0 * y1 - x1 * y0;
      round += Math.hypot(x1 - x0, y1 - y0);
    }
    const thick = (2 * Math.abs(area)) / Math.max(1, round);
    if (thick < 7) return;
    const seed = R() * 1000;
    const shadeOf = (d: number) => this.crescent(shape, lx * d, ly * d);
    const half = shadeOf(clamp(thick * 0.34, 2.5, 48));
    const core = shadeOf(clamp(thick * 0.14, 1.4, 20));
    const edge = shadeOf(-clamp(thick * 0.08, 1.2, 9));
    const lay = (pieces: Pt[][], col: string, alpha: number, press: number, k: number) => {
      const world = pieces.flatMap((q) => this.clipPieces(this.xfPts(q)));
      if (world.length) this.emitFlat(world, col, alpha, seed + k, press);
    };
    lay(half, shade(mix(color, cool, 0.13), -0.2 * lit - 0.05), 0.4 + 0.3 * lit, 0.62, 1);
    if (o.hatch !== false && thick >= 24 && thick <= 420) {
      const across = (Math.atan2(ly, lx) * 180) / Math.PI + 90;
      for (const q of half) {
        this.clip(q, () =>
          this.hatch(q, { angle: o.angle ?? across + 42 + (R() - 0.5) * 16, gap: clamp(thick * 0.05, 5.5, 11), ink: shade(color, -0.5), w: clamp(thick * 0.009, 1, 1.9), p: 0.3 + lit * 0.18, len: clamp(thick * 0.32, 22, 90), tool: 'pencil', seed: 'model-hatch' })
        );
      }
    }
    lay(core, shade(mix(color, cool, 0.17), -0.28 * lit - 0.08), 0.42 + 0.3 * lit, 0.7, 2);
    lay(edge, mix(color, '#fff4d8', 0.3 + 0.24 * lit), 0.5 + 0.3 * lit, 0.6, 3);
  }

  /** What is left of a shape when a copy of it, slid by (dx, dy), is taken away. */
  private crescent(shape: Pt[], dx: number, dy: number): Pt[][] {
    const ring = shape.map(([x, y]) => [x, y] as [number, number]);
    ring.push(ring[0]);
    try {
      return polygonClipping
        .difference([[ring]], [[ring.map(([x, y]) => [x + dx, y + dy] as [number, number])]])
        .filter((poly) => poly.length === 1)
        .map((poly) => poly[0].slice(0, -1).map(([x, y]) => [x, y] as Pt));
    } catch {
      return [];
    }
  }

  bands(shape: Pt[], stops: Stop[], o: WaxOpts & { axis?: number } = {}): void {
    if (shape.length < 3 || !stops.length) return;
    if (stops.length === 1) {
      this.fill(shape, stops[0].color, o);
      return;
    }
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const pts = this.xfPts(shape);
    const ang = ((o.angle ?? 6) * Math.PI) / 180;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rotPoly: Pt[] = pts.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
    const b = bbox(rotPoly);
    const spanV = b.y1 - b.y0;
    if (spanV < 1) return;

    const axisRad = ((o.axis ?? 90) * Math.PI) / 180;
    const gax = Math.cos(axisRad);
    const gay = Math.sin(axisRad);
    const gproj = project(bbox(pts), gax, gay);
    const baseW = o.w ?? 20;
    const maxRows = 66;
    const step = Math.max(baseW * (o.gap ?? 0.6), spanV / maxRows);
    const effW = Math.max(baseW, step * 1.86);
    const toWorld = (u: number, v: number): Pt => [u * ca - v * sa, u * sa + v * ca];
    const clip = this.clips[this.clips.length - 1];
    const p = o.p ?? 0.88;
    const vary = o.vary ?? 0.05;

    // An asked-for under-colour: smooth rows laid first, so that the pits the paper's
    // tooth leaves in the wax show the colour beneath rather than bare paper. On a
    // night sky bare paper reads as falling snow; on a pale one a little of it may
    // still sparkle, so the under-coat is thinner the lighter the colour.
    const solid = p >= 0.85 && o.under !== 0;
    const coat = solid || (o.under !== undefined && o.under >= 0.5);
    if (coat) {
      // cut exactly to the shape in strips across the rows, each in the gradient's
      // colour where it lies: wide under-rows with round ends ran tens of units past
      // the shape and laid a torn band over whatever it met
      const RU = rng('bands-under', this.salt, o.seed ?? '');
      // strips run across the gradient, so each one holds a single colour of it
      const t0 = gproj.t0;
      const t1 = gproj.t1;
      const nS = clamp(Math.round((t1 - t0) / 14), 3, 48);
      const bw = bbox(pts);
      const reach = Math.hypot(bw.x1 - bw.x0, bw.y1 - bw.y0) + 10;
      const cx0 = (bw.x0 + bw.x1) * 0.5;
      const cy0 = (bw.y0 + bw.y1) * 0.5;
      const along = cx0 * -gay + cy0 * gax;
      const shp: Array<[number, number]> = pts.map(([x, y]) => [x, y]);
      shp.push(shp[0]);
      for (let k = 0; k < nS; k++) {
        const ta = k === 0 ? t0 - 4 : lerp(t0, t1, k / nS);
        const tb = k === nS - 1 ? t1 + 4 : lerp(t0, t1, (k + 1) / nS);
        const at = (t: number, q: number): [number, number] => [gax * t - gay * (along + q), gay * t + gax * (along + q)];
        const sr: Array<[number, number]> = [at(ta, -reach), at(tb, -reach), at(tb, reach), at(ta, reach)];
        sr.push(sr[0]);
        let pieces: Pt[][] = [];
        try {
          pieces = polygonClipping
            .intersection([[shp]], [[sr]])
            .filter((poly) => poly.length === 1)
            .map((poly) => poly[0].slice(0, -1).map(([x, y]) => [x, y] as Pt));
        } catch {
          continue;
        }
        if (clip) pieces = pieces.flatMap((pc) => this.clipPieces(pc));
        if (!pieces.length) continue;
        const gt = ((ta + tb) * 0.5 - t0) / Math.max(1e-6, t1 - t0);
        // no dither: the strips meet edge to edge, and a jittered colour would show as bars
        const col = pickStop(stops, gt, () => 0.5);
        const [r, g, bl] = hexToRgb(col);
        const dark = 1 - (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
        this.emitFlat(pieces, shade(col, -0.03), solid ? 0.94 : clamp(o.under ?? 0.5, 0, 1) * lerp(0.5, 1, clamp(dark * 1.3, 0, 1)), RU() * 1000);
      }
    }

    // rows are laid in strokes of varied length that overlap where they meet, so
    // a sky or a wall reads as many passes of a crayon, not as ruled stripes
    const len = o.len ?? 0;
    // over an exact coat the rows stop inside the outline, except at the drawing's rim
    const pullAt = (u: number, v: number): number => {
      const [x, y] = toWorld(u, v);
      return coat && Math.abs(x) < RIM && Math.abs(y) < RIM ? effW * 0.34 : -effW * 0.2;
    };
    const lip = coat && spanV > effW * 1.6 ? effW * 0.4 : step * 0.4;
    for (let v = b.y0 + lip; v <= b.y1 - (coat && spanV > effW * 1.6 ? effW * 0.3 : 0); v += step * (0.84 + R() * 0.32)) {
      const ivs = spans(rotPoly, v);
      for (const [u0, u1] of ivs) {
        if (u1 - u0 < 1) continue;
        const a0 = u0 + pullAt(u0, v);
        const c0 = u1 - pullAt(u1, v);
        if (c0 - a0 < 1) continue;
        const dashes: Array<[number, number]> = [];
        if (len > 0 && c0 - a0 > len * 1.5) {
          let u = a0;
          let first = true;
          while (u < c0 - 1) {
            let e = Math.min(c0, u + len * (first ? 0.3 + R() * 0.75 : 0.6 + R() * 0.8));
            if (c0 - e < len * 0.3) e = c0;
            dashes.push([u, e]);
            if (e >= c0) break;
            u = e - effW * (0.3 + R() * 0.8);
            first = false;
          }
        } else {
          dashes.push([a0, c0]);
        }
        for (const [da, dc] of dashes) {
          const midW = toWorld((da + dc) * 0.5, v);
          const gt = (midW[0] * gax + midW[1] * gay - gproj.t0) / Math.max(1e-6, gproj.t1 - gproj.t0);
          let col = pickStop(stops, gt + (R() - 0.5) * 0.046, R);
          if (vary > 0) col = shade(col, (R() - 0.5) * vary * 2);
          const style: StrokeStyle = {
            tool: TOOL.WAX,
            rgba: this.color(col, 1),
            press: pByte(p * (0.84 + R() * 0.26)),
            seed: R() * 1000,
            boil: bByte(0.75),
            body: uByte(0.6),
          };
          // each stroke leans a little its own way
          const tilt = dashes.length > 1 ? (R() - 0.5) * Math.min(step * 0.55, (dc - da) * 0.03) : 0;
          const seg = [toWorld(da, v - tilt), toWorld((da + dc) * 0.5, v + (R() - 0.5) * step * 0.35), toWorld(dc, v + tilt)];
          const traced = traceHand(seg, { w: effW, hand: 0.45, seed: this.salt + v + da, eps: clamp(effW * 0.16, 0.6, 2.5) }).pts;
          if (!clip) this.emitRibbon(traced, effW, style, mark, true, true);
          else for (const run of clipLine(traced, clip)) this.emitRibbon(run.pts, effW, style, mark, run.capA, run.capB);
        }
      }
    }
  }

  /** Concentric broken wax & pencil arcs (replaces smooth radial gradients). */
  rings(
    cx: number,
    cy: number,
    stops: Array<{ r: number; color: string }>,
    o: { w?: number; p?: number; a0?: number; a1?: number; len?: number; clip?: Pt[]; seed?: string | number } = {}
  ): void {
    if (!stops.length) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const run = () => {
      const w = o.w ?? 18;
      const p = o.p ?? 0.85;
      const a0 = o.a0 ?? 0;
      const a1 = o.a1 ?? TAU;
      const r0 = stops[0].r;
      const r1 = stops[stops.length - 1].r;
      const rs = stops.map((s) => ({ t: (s.r - r0) / Math.max(1, r1 - r0), color: s.color }));
      const stepR = Math.max(w * 0.68, (r1 - r0) / 14);
      for (let r = Math.max(2, r0); r <= r1; r += stepR) {
        const t = (r - r0) / Math.max(1, r1 - r0);
        const segs = Math.max(2, Math.min(8, Math.round((r * (a1 - a0)) / Math.max(60, o.len ?? 110))));
        for (let k = 0; k < segs; k++) {
          const sa = lerp(a0, a1, k / segs) + (R() - 0.5) * 0.14;
          const ea = lerp(a0, a1, (k + 0.82 + R() * 0.25) / segs);
          if (ea <= sa) continue;
          const col = pickStop(rs, t + (R() - 0.5) * 0.12, R);
          const pts = arc(cx, cy, r + (R() - 0.5) * w * 0.22, r + (R() - 0.5) * w * 0.22, sa, ea, Math.max(6, Math.round((ea - sa) * 10)));
          this.wax(pts, col, { w: w * (0.82 + R() * 0.3), p: p * (1 - t * 0.25), hand: 0.75 });
        }
      }
    };
    if (o.clip) this.clip(o.clip, run);
    else run();
  }

  /**
   * A translucent tint: one even coat cut to its shape, pressed lightly so that the
   * paper's tooth breaks it up. Rows of a wide crayon left blotches and ran past the
   * edge of whatever they were meant to shade.
   */
  glaze(shape: Pt[], color: string, alpha: number): void {
    const R = this.next('glaze');
    if (this.runtimeOnly || shape.length < 3 || alpha <= 0.01) return;
    this.emitFlat(this.clipPieces(this.xfPts(shape)), color, clamp(alpha * 0.8, 0.03, 0.8), R() * 1000, 0.62);
  }

  /**
   * A glow burnished in with the side of a pale crayon: many thin coats, each a little
   * smaller than the last and never quite round, so it falls away evenly from its
   * heart. No rays and no broken rings, which read as scratches over whatever the
   * light falls on.
   */
  light(cx: number, cy: number, r: number, color: string, alpha: number): void {
    const R = this.next('light');
    if (this.runtimeOnly || r < 2 || alpha <= 0.01) return;
    const coats = clamp(Math.round(r / 9), 3, 11);
    const each = 1 - Math.pow(1 - clamp(alpha, 0, 0.92), 1.7 / coats);
    const n = clamp(Math.round(r / 5), 14, 40);
    for (let k = 0; k < coats; k++) {
      const t = 1 - k / coats;
      const rr = r * (0.16 + 0.92 * t * t * 0.6 + 0.92 * t * 0.4);
      const ph = R() * TAU;
      const disc: Pt[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const q = rr * (1 + 0.035 * Math.sin(a * 3 + ph) + 0.02 * Math.sin(a * 5 + ph * 2.3));
        disc.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]);
      }
      this.emitFlat(this.clipPieces(this.xfPts(disc)), color, each, R() * 1000, 0.72);
    }
  }

  /** Curved pen/liner/pencil hatching in organic hand bundles. */
  hatch(shape: Pt[], o: HatchOpts = {}): void {
    if (shape.length < 3) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const pts = this.xfPts(shape);
    const ang = ((o.angle ?? 35) * Math.PI) / 180;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rotPoly: Pt[] = pts.map(([x, y]) => [x * ca + y * sa, -x * sa + y * ca]);
    const b = bbox(rotPoly);
    const spanV = b.y1 - b.y0;
    if (spanV < 1) return;

    const gap = Math.max(o.gap ?? 8, spanV / 34);
    const w = o.w ?? 1.5;
    const p = o.p ?? 0.58;
    const curve = o.curve ?? 0.04;
    const col = inkOf(o.ink, INK.blue);
    const tool = o.tool === 'liner' ? TOOL.LINER : o.tool === 'pencil' ? TOOL.PENCIL : TOOL.PEN;
    const toWorld = (u: number, v: number): Pt => [u * ca - v * sa, u * sa + v * ca];
    const clip = this.clips[this.clips.length - 1];

    let bundleLeft = 3 + Math.floor(R() * 4);
    let angleDrift = (R() - 0.5) * 0.07;

    for (let v = b.y0 + gap * 0.5; v <= b.y1 - gap * 0.2; v += gap * (0.82 + R() * 0.36)) {
      if (--bundleLeft <= 0) {
        bundleLeft = 3 + Math.floor(R() * 5);
        angleDrift = (R() - 0.5) * 0.08;
      }
      const ivs = spans(rotPoly, v);
      for (const [u0, u1] of ivs) {
        if (u1 - u0 < 2) continue;
        const mid = toWorld((u0 + u1) * 0.5, v);
        if (o.tone && R() > o.tone(mid[0], mid[1])) continue;
        const segLen = o.len ?? 0;
        const pieces: Array<[number, number]> = [];
        if (segLen > 0 && u1 - u0 > segLen * 1.2) {
          let u = u0;
          while (u < u1) {
            const l = segLen * (0.65 + R() * 0.7);
            pieces.push([u, Math.min(u1, u + l)]);
            u += l + gap * (0.7 + R() * 0.8);
          }
        } else {
          pieces.push([u0, u1]);
        }
        for (const [a, c] of pieces) {
          const span = c - a;
          if (span < 1.5) continue;
          const dv = span * angleDrift * 0.5;
          const sag = (R() - 0.5) * span * curve;
          const line = [toWorld(a, v - dv), toWorld((a + c) * 0.5, v + sag), toWorld(c, v + dv)];
          const style: StrokeStyle = {
            tool,
            rgba: this.color(col, 1),
            press: pByte(p * (0.82 + R() * 0.32)),
            seed: R() * 1000,
            boil: bByte(0.95),
            body: uByte(0.5),
          };
          const traced = traceHand(line, { w, hand: 0.45, seed: this.salt + v + a }).pts;
          if (!clip) this.emitRibbon(traced, w, style, mark, true, true);
          else for (const run of clipLine(traced, clip)) this.emitRibbon(run.pts, w, style, mark, run.capA, run.capB);
        }
      }
    }
  }

  cross(shape: Pt[], o: HatchOpts = {}): void {
    this.hatch(shape, o);
    this.hatch(shape, { ...o, angle: (o.angle ?? 35) + 64, gap: (o.gap ?? 8) * 1.25, p: (o.p ?? 0.58) * 0.78 });
  }

  /** Stratified jittered stippling inside a polygon. */
  stipple(shape: Pt[], o: StippleOpts = {}): void {
    if (shape.length < 3) return;
    const R = this.next(o.seed);
    if (this.runtimeOnly) return;
    const pts = this.xfPts(shape);
    const b = bbox(pts);
    const span = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    const gap = Math.max(o.gap ?? 11, span / 28);
    const r = o.r ?? 1.4;
    const col = inkOf(o.ink, INK.blue);
    const tool = o.tool === 'gel' ? TOOL.GEL : o.tool === 'liner' ? TOOL.LINER : o.tool === 'pencil' ? TOOL.PENCIL : TOOL.PEN;
    const mark = this.begin();
    for (let y = b.y0 + gap * 0.5; y < b.y1; y += gap) {
      const ivs = spans(pts, y);
      for (const [x0, x1] of ivs) {
        for (let x = x0 + gap * 0.4; x < x1; x += gap) {
          const px = x + (R() - 0.5) * gap * 0.72;
          const py = y + (R() - 0.5) * gap * 0.72;
          if (o.tone && R() > o.tone(px, py)) continue;
          const style: StrokeStyle = {
            tool,
            rgba: this.color(col, 1),
            press: pByte((o.p ?? 0.82) * (0.75 + R() * 0.4)),
            seed: R() * 1000,
            boil: bByte(0.8),
            body: uByte(0.6),
          };
          this.emitRibbon([[px - 0.15, py], [px + 0.15, py]], r * 2, style, mark, true, true);
        }
      }
    }
  }

  spot(x: number, y: number, r: number, color: string, p = 0.95): void {
    if (r <= 0) return;
    const R = this.next('spot');
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const [wx, wy] = this.xfPt([x, y]);
    const style: StrokeStyle = {
      tool: TOOL.WAX,
      rgba: this.color(color, 1),
      press: pByte(p),
      seed: R() * 1000,
      boil: bByte(0.85),
      body: uByte(0.7),
    };
    if (r <= 9) {
      this.emitRibbon([[wx - r * 0.12, wy], [wx + r * 0.12, wy]], r * 2, style, mark, true, true);
    } else {
      this.scribble(ellipse(x, y, r, r, 16), { color, w: clamp(r * 0.55, 4, 16), p, angle: R() * 180 });
    }
  }

  dot(x: number, y: number, r: number, ink: Ink | string = 'blue', alpha = 0.9): void {
    if (r <= 0) return;
    const R = this.next('dot');
    if (this.runtimeOnly) return;
    const mark = this.begin();
    const [wx, wy] = this.xfPt([x, y]);
    const style: StrokeStyle = {
      tool: ink === 'white' ? TOOL.GEL : TOOL.PEN,
      rgba: this.color(inkOf(ink, INK.blue), alpha),
      press: pByte(0.92),
      seed: R() * 1000,
      boil: bByte(0.8),
      body: uByte(0.75),
    };
    this.emitRibbon([[wx - 0.15, wy], [wx + 0.15, wy]], r * 2, style, mark, true, true);
  }

  text(
    str: string,
    x: number,
    y: number,
    o: { size?: number; ink?: Ink | string; rot?: number; align?: CanvasTextAlign; font?: string; alpha?: number; weight?: number } = {}
  ): void {
    const R = this.next('text');
    const size = o.size ?? 24;
    const fontKey = o.font?.includes('Patrick') ? 'patrick' : o.font?.includes('Gentium') ? 'gentium' : 'caveat';
    const font = GLYPHS.fonts[fontKey] ?? GLYPHS.fonts.caveat;
    const allFonts = Object.values(GLYPHS.fonts);
    const baseScale = size / GLYPHS.unit;
    const chars = [...str];
    let totalW = 0;
    const list: Array<{ g: Glyph | null; stroked?: { w: number; lines: Pt[][] }; scale: number; shift: number; adv: number }> = [];
    for (const rawCh of chars) {
      const st = STROKED[rawCh];
      if (st) {
        const adv = st.w * size;
        totalW += adv;
        list.push({ g: null, stroked: st, scale: 1, shift: 0, adv });
        continue;
      }
      const mapped = mapSubSup(rawCh);
      let g: Glyph | null = font.glyphs[mapped.ch] ?? null;
      if (!g) {
        for (const fb of allFonts) {
          if (fb.glyphs[mapped.ch]) {
            g = fb.glyphs[mapped.ch];
            break;
          }
        }
      }
      if (!g && rawCh !== ' ' && rawCh !== '\t') this.missing.add(rawCh);
      const adv = (g?.adv ?? GLYPHS.unit * 0.35) * baseScale * mapped.scale;
      totalW += adv;
      list.push({ g, scale: mapped.scale, shift: mapped.shift, adv });
    }
    if (this.runtimeOnly) return;
    const mark = this.begin(true);
    const align = o.align ?? 'center';
    const ox = align === 'center' ? -totalW * 0.5 : align === 'right' || align === 'end' ? -totalW : 0;
    const oy = ((font.ascender + font.descender) * 0.5) * size;
    const rot = o.rot ?? 0;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const colHex = inkOf(o.ink, INK.blue);
    const isLightText = colHex.toLowerCase() === '#fffaf0' || colHex.toLowerCase() === '#faf6ec' || colHex.toLowerCase() === '#ffffff' || o.ink === 'white';
    const style: StrokeStyle = {
      tool: isLightText ? TOOL.GEL : TOOL.PEN,
      rgba: this.color(colHex, o.alpha ?? 0.94),
      press: pByte(0.95),
      seed: R() * 1000,
      boil: bByte(0.7),
      body: uByte(0.8),
    };
    const mesh = this.cur.mesh;
    const skin = this.skinStack[this.skinStack.length - 1];
    let penX = ox;
    for (const item of list) {
      if (item.stroked) {
        const cx = penX + item.adv * 0.5;
        for (const poly of item.stroked.lines) {
          const pts: Pt[] = poly.map(([px, py]) => {
            const lx = cx + px * size;
            const ly = py * size;
            return this.xfPt([x + lx * cr - ly * sr, y + lx * sr + ly * cr]);
          });
          this.emitRibbon(pts, Math.max(1.2, size * 0.09), style, mark, true, true);
        }
        penX += item.adv;
        continue;
      }
      const g = item.g;
      if (g && g.tris.length) {
        const base = mesh.nv;
        const sc = baseScale * item.scale;
        const jitterY = (R() - 0.5) * size * 0.03 + item.shift * size;
        for (let i = 0; i < g.verts.length; i += 2) {
          const lx = penX + g.verts[i] * sc;
          const ly = oy + g.verts[i + 1] * sc + jitterY;
          const [wx, wy] = this.xfPt([x + lx * cr - ly * sr, y + lx * sr + ly * cr]);
          const [b0, b1, wt] = skin(wx, wy);
          const [sway, swayPhase] = this.swayAt(wx, wy);
          // nx=ny=0 marks un-extruded glyph triangle that still gets skinning, sway, tooth, and tip-order reveal
          mesh.vert({ x: wx, y: wy, nx: 0, ny: 0, s: 1, L: 2, hw: size * 0.08, mark, sway, swayPhase, side: 1, cap: 0, b0, b1, wt, style });
        }
        for (let i = 0; i < g.tris.length; i += 3) {
          mesh.tri(base + g.tris[i], base + g.tris[i + 1], base + g.tris[i + 2]);
        }
      }
      penX += item.adv;
    }
  }

  cells(cells: Cell[], _box: Box): void {
    const R = this.next('cells');
    if (this.runtimeOnly || !cells.length) return;
    const mark = this.begin();
    const mesh = this.cur.mesh;
    const skin = this.skinStack[this.skinStack.length - 1];
    for (const c of cells) {
      const style: StrokeStyle = {
        tool: TOOL.WAX,
        rgba: this.color(c.color, 1),
        press: pByte(0.95),
        seed: R() * 1000,
        boil: bByte(0.5),
        body: uByte(0.75),
      };
      const base = mesh.nv;
      const outline: Pt[] = c.pts && c.pts.length >= 3 ? c.pts : [[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]];
      const pts = outline.map((q) => this.xfPt(q));
      for (const [wx, wy] of pts) {
        const [b0, b1, wt] = skin(wx, wy);
        const [sway, swayPhase] = this.swayAt(wx, wy);
        mesh.vert({ x: wx, y: wy, nx: 0, ny: 0, s: 1, L: 2, hw: Math.max(c.w, c.h) * 0.5, mark, sway, swayPhase, side: 1, cap: 0, b0, b1, wt, style });
      }
      // a fan across the convex outline
      for (let i = 1; i < pts.length - 1; i++) mesh.tri(base, base + i, base + i + 1);
    }
  }

  flat(shape: Pt[], color: string, alpha = 1): void {
    const R = this.next('flat');
    if (this.runtimeOnly || shape.length < 3) return;
    this.emitFlat(this.clipPieces(this.xfPts(shape)), color, alpha, R() * 1000);
  }

  /**
   * A world-space polygon cut to the current clip. A flat coat has no centreline to
   * trim, so it is cut exactly; a piece left with a hole would need a triangulation
   * that knows holes, and is left out.
   */
  private clipPieces(pts: Pt[]): Pt[][] {
    const cl = this.clips[this.clips.length - 1];
    if (!cl) return [pts];
    const ring: Array<[number, number]> = pts.map(([x, y]) => [x, y]);
    ring.push(ring[0]);
    try {
      return polygonClipping
        .intersection(cl, [[ring]])
        .filter((poly) => poly.length === 1)
        .map((poly) => poly[0].slice(0, -1).map(([x, y]) => [x, y] as Pt));
    } catch {
      return [];
    }
  }

  /** Emits world-space polygons as one flat coat of colour, triangulated. */
  private emitFlat(pieces: Pt[][], color: string, alpha: number, seed: number, press = 0.95): void {
    const tris: number[] = [];
    for (const piece of pieces) if (piece.length >= 3) tris.push(...triangulate(piece));
    if (tris.length < 6) return;
    const b = bbox(pieces.flat());
    const mark = this.begin();
    const mesh = this.cur.mesh;
    const skin = this.skinStack[this.skinStack.length - 1];
    const style: StrokeStyle = {
      tool: TOOL.WAX,
      rgba: this.color(color, alpha),
      press: pByte(press),
      seed,
      boil: bByte(0.5),
      body: uByte(0.75),
    };
    const hw = Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.5;
    for (let i = 0; i + 5 < tris.length; i += 6) {
      const base = mesh.nv;
      for (let k = 0; k < 3; k++) {
        const wx = tris[i + k * 2];
        const wy = tris[i + k * 2 + 1];
        const [b0, b1, wt] = skin(wx, wy);
        const [sway, swayPhase] = this.swayAt(wx, wy);
        mesh.vert({ x: wx, y: wy, nx: 0, ny: 0, s: 1, L: 2, hw, mark, sway, swayPhase, side: 1, cap: 0, b0, b1, wt, style });
      }
      mesh.tri(base, base + 1, base + 2);
    }
  }

  clip(shape: Pt[], fn: () => void): void {
    if (shape.length < 3) {
      fn();
      return;
    }
    const pts = this.xfPts(shape);
    const ring: Array<[number, number]> = pts.map(([x, y]) => [x, y]);
    if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) ring.push(ring[0]);
    let poly: MultiPolygon = [[ring]];
    const prev = this.clips[this.clips.length - 1];
    if (prev) {
      try {
        poly = polygonClipping.intersection(prev, poly);
      } catch {
        poly = prev;
      }
    }
    this.clips.push(poly);
    fn();
    this.clips.pop();
  }
}

// ---------------------------------------------------------------- hand-stroked math glyphs

const tilde = (y: number): Pt[] => Array.from({ length: 9 }, (_, i) => [-0.27 + (i / 8) * 0.54, y - 0.06 * Math.sin((i / 8) * TAU)] as Pt);
const STROKED: Record<string, { w: number; lines: Pt[][] }> = {
  '→': { w: 0.9, lines: [[[-0.38, 0], [0.38, 0]], [[0.18, -0.16], [0.38, 0], [0.18, 0.16]]] },
  '⟷': { w: 1.05, lines: [[[-0.46, 0], [0.46, 0]], [[-0.28, -0.15], [-0.46, 0], [-0.28, 0.15]], [[0.28, -0.15], [0.46, 0], [0.28, 0.15]]] },
  '≈': { w: 0.72, lines: [tilde(-0.09), tilde(0.11)] },
  '≤': { w: 0.66, lines: [[[0.24, -0.26], [-0.22, -0.04], [0.24, 0.16]], [[-0.22, 0.3], [0.24, 0.3]]] },
  '∧': { w: 0.62, lines: [[[-0.24, 0.26], [0, -0.28], [0.24, 0.26]]] },
  '∃': { w: 0.6, lines: [[[-0.2, -0.3], [0.2, -0.3], [0.2, 0.3], [-0.2, 0.3]], [[-0.14, 0], [0.2, 0]]] },
  'ℕ': { w: 0.7, lines: [[[-0.24, 0.3], [-0.24, -0.3], [0.22, 0.3], [0.22, -0.3]], [[-0.13, -0.12], [-0.13, 0.3]]] },
};

function mapSubSup(ch: string): { ch: string; scale: number; shift: number } {
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const si = SUB.indexOf(ch);
  if (si >= 0) return { ch: String(si), scale: 0.62, shift: 0.22 };
  const pi = SUP.indexOf(ch);
  if (pi >= 0 && pi !== 2 && pi !== 3 && pi !== 1) return { ch: String(pi), scale: 0.62, shift: -0.3 };
  return { ch, scale: 1, shift: 0 };
}

// ---------------------------------------------------------------- line clipping against MultiPolygon

function pointInRing(x: number, y: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInMulti(x: number, y: number, mp: MultiPolygon): boolean {
  for (const poly of mp) {
    if (!pointInRing(x, y, poly[0])) continue;
    let hole = false;
    for (let h = 1; h < poly.length; h++) {
      if (pointInRing(x, y, poly[h])) {
        hole = true;
        break;
      }
    }
    if (!hole) return true;
  }
  return false;
}

/** Cuts a polyline where it leaves `mp`, preserving end caps only at the original ends. */
export function clipLine(pts: Pt[], mp: MultiPolygon): Array<{ pts: Pt[]; capA: boolean; capB: boolean }> {
  if (pts.length < 2 || !mp.length) return [];
  const runs: Array<{ pts: Pt[]; capA: boolean; capB: boolean }> = [];
  let cur: Pt[] | null = null;
  let curCapA = false;

  const flush = (capB: boolean) => {
    if (cur && cur.length >= 2) runs.push({ pts: cur, capA: curCapA, capB });
    cur = null;
  };

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const ts: number[] = [0, 1];
    for (const poly of mp) {
      for (const ring of poly) {
        for (let k = 0; k < ring.length - 1; k++) {
          const c = ring[k];
          const d = ring[k + 1];
          const ex = d[0] - c[0];
          const ey = d[1] - c[1];
          const den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-10) continue;
          const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den;
          const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
          if (t > 1e-7 && t < 1 - 1e-7 && u >= -1e-7 && u <= 1 + 1e-7) ts.push(t);
        }
      }
    }
    ts.sort((u, v) => u - v);
    for (let k = 0; k < ts.length - 1; k++) {
      const t0 = ts[k];
      const t1 = ts[k + 1];
      if (t1 - t0 < 1e-7) continue;
      const tm = (t0 + t1) * 0.5;
      const mx = a[0] + dx * tm;
      const my = a[1] + dy * tm;
      if (pointInMulti(mx, my, mp)) {
        const p0: Pt = [a[0] + dx * t0, a[1] + dy * t0];
        const p1: Pt = [a[0] + dx * t1, a[1] + dy * t1];
        if (!cur) {
          cur = [p0, p1];
          curCapA = i === 0 && t0 === 0;
        } else {
          cur.push(p1);
        }
        if (t1 < 1) flush(false);
      } else {
        flush(false);
      }
    }
  }
  flush(true);
  return runs;
}
