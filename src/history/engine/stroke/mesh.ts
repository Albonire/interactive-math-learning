/**
 * Interleaved 52-byte GPU stroke geometry for the five physical drawing tools:
 * WAX (crayon), PEN (ballpoint), GEL (opaque pigment), PENCIL, and LINER.
 */

export const TOOL = {
  WAX: 0,
  PEN: 1,
  GEL: 2,
  PENCIL: 3,
  LINER: 4,
} as const;

/** Bytes per vertex: 10 floats (40 B) + 12 uint8 bytes (12 B) = 52 B. */
export const STRIDE = 52;
export const FLOATS = 10;
const FSTRIDE = STRIDE / 4;

export interface StrokeStyle {
  tool: number;
  rgba: [number, number, number, number];
  /** Pressure 0..1.25 packed as 0..255. */
  press: number;
  seed: number;
  /** Per-stroke boil multiplier 0..2 packed as 0..255. */
  boil: number;
  /** Tool body/softness 0..1 packed as 0..255. */
  body: number;
}

export interface RibbonVertex {
  x: number;
  y: number;
  nx: number;
  ny: number;
  s: number;
  L: number;
  hw: number;
  mark: number;
  sway: number;
  swayPhase: number;
  side: -1 | 1;
  cap: 0 | 1 | 2;
  b0: number;
  b1: number;
  wt: number;
  style: StrokeStyle;
}

export interface LayerMesh {
  verts: ArrayBuffer;
  index: Uint32Array;
  nv: number;
  ni: number;
  box: { x0: number; y0: number; x1: number; y1: number } | null;
}

/**
 * Float slots (bytes 0..39):
 *   0: x, 1: y (a_pos)
 *   2: nx, 3: ny (a_nrm)
 *   4: s, 5: L (a_arc)
 *   6: hw, 7: seed, 8: born, 9: sway (a_shape)
 * Byte slots (bytes 40..51):
 *   40..43: r, g, b, a (a_color)
 *   44..47: flags (bit0=side, bits1..2=cap, bits3..5=tool, bit6=runs on sideways, bit7=runs on up and down), press, b0, b1 (a_bind)
 *   48..51: wt, boil, swayPhase, body (a_anim)
 */
export class MeshBuilder {
  private buf: ArrayBuffer;
  private f: Float32Array;
  private u: Uint8Array;
  private idx: Uint32Array;
  nv = 0;
  ni = 0;

  constructor(cap = 4096) {
    this.buf = new ArrayBuffer(cap * STRIDE);
    this.f = new Float32Array(this.buf);
    this.u = new Uint8Array(this.buf);
    this.idx = new Uint32Array(cap * 3);
  }

  /** Rewinds counters to reuse allocated buffers with zero GC pressure (for 12fps live layers). */
  reset(): void {
    this.nv = 0;
    this.ni = 0;
  }

  private grow(nv: number, ni: number): void {
    const capV = this.buf.byteLength / STRIDE;
    if (this.nv + nv > capV) {
      const n = Math.max(capV * 2, this.nv + nv + 1024);
      const nb = new ArrayBuffer(n * STRIDE);
      new Uint8Array(nb).set(this.u.subarray(0, this.nv * STRIDE));
      this.buf = nb;
      this.f = new Float32Array(nb);
      this.u = new Uint8Array(nb);
    }
    if (this.ni + ni > this.idx.length) {
      const ix = new Uint32Array(Math.max(this.idx.length * 2, this.ni + ni + 3072));
      ix.set(this.idx.subarray(0, this.ni));
      this.idx = ix;
    }
  }

  vert(v: RibbonVertex): number {
    this.grow(1, 0);
    const i = this.nv++;
    const o = i * FSTRIDE;
    const f = this.f;
    f[o] = v.x;
    f[o + 1] = v.y;
    f[o + 2] = v.nx;
    f[o + 3] = v.ny;
    f[o + 4] = v.s;
    f[o + 5] = v.L;
    f[o + 6] = v.hw;
    f[o + 7] = v.style.seed;
    f[o + 8] = v.mark;
    f[o + 9] = v.sway;

    const b = i * STRIDE + 40;
    const u = this.u;
    const c = v.style.rgba;
    u[b] = c[0];
    u[b + 1] = c[1];
    u[b + 2] = c[2];
    u[b + 3] = c[3];
    u[b + 4] = (v.side > 0 ? 1 : 0) | ((v.cap & 3) << 1) | ((v.style.tool & 7) << 3);
    u[b + 5] = v.style.press;
    u[b + 6] = v.b0 & 31;
    u[b + 7] = v.b1 & 31;
    u[b + 8] = Math.max(0, Math.min(255, Math.round(v.wt * 255)));
    u[b + 9] = v.style.boil;
    u[b + 10] = v.swayPhase & 255;
    u[b + 11] = v.style.body;
    return i;
  }

  tri(a: number, b: number, c: number): void {
    this.grow(0, 3);
    this.idx[this.ni++] = a;
    this.idx[this.ni++] = b;
    this.idx[this.ni++] = c;
  }

  /**
   * Marks the grounds. Seen through a wider portal a drawing has to run on past its own
   * sheet, but only its walls, floors, skies and courses of brick may: a curtain or a
   * hearth that merely crosses the rim would be drawn out into a long smear. What spans
   * a good part of the sheet is a ground, and each mark is judged as a whole.
   */
  private flagGrounds(marks: number): void {
    const box = new Float32Array(marks * 4);
    for (let m = 0; m < marks; m++) box.set([Infinity, Infinity, -Infinity, -Infinity], m * 4);
    const f = this.f;
    for (let i = 0; i < this.nv; i++) {
      const o = i * FSTRIDE;
      const k = Math.max(0, Math.min(marks - 1, Math.round(f[o + 8]))) * 4;
      box[k] = Math.min(box[k], f[o]);
      box[k + 1] = Math.min(box[k + 1], f[o + 1]);
      box[k + 2] = Math.max(box[k + 2], f[o]);
      box[k + 3] = Math.max(box[k + 3], f[o + 1]);
    }
    for (let i = 0; i < this.nv; i++) {
      const k = Math.max(0, Math.min(marks - 1, Math.round(f[i * FSTRIDE + 8]))) * 4;
      const w = box[k + 2] - box[k];
      const h = box[k + 3] - box[k + 1];
      if (w >= 400 || h >= 1000) this.u[i * STRIDE + 44] |= 64;
      if (h >= 400 || w >= 800) this.u[i * STRIDE + 44] |= 128;
    }
  }

  /** Normalizes mark indices into [0, 1] birth order and returns sliced transferable buffers. */
  finish(marks: number, order: Float32Array | null = null): LayerMesh {
    if (marks > 0) this.flagGrounds(marks);
    const box = this.normalizeAndBox(marks, order);
    return {
      verts: this.buf.slice(0, this.nv * STRIDE),
      index: this.idx.slice(0, this.ni),
      nv: this.nv,
      ni: this.ni,
      box,
    };
  }

  /** Normalizes mark indices and returns direct views without copying (for 12fps dynamic updates). */
  finishReuse(marks: number, order: Float32Array | null = null): { verts: Uint8Array; index: Uint32Array; nv: number; ni: number } {
    this.normalizeAndBox(marks, order);
    return {
      verts: this.u.subarray(0, this.nv * STRIDE),
      index: this.idx.subarray(0, this.ni),
      nv: this.nv,
      ni: this.ni,
    };
  }

  /** order, when given, is each mark's birth in [0, 1], indexed by mark. */
  private normalizeAndBox(marks: number, order: Float32Array | null = null): { x0: number; y0: number; x1: number; y1: number } | null {
    const denom = Math.max(1, marks);
    const f = this.f;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < this.nv; i++) {
      const o = i * FSTRIDE;
      const m = f[o + 8];
      const born = order ? order[Math.min(order.length - 1, Math.max(0, Math.round(m)))] : m / denom;
      f[o + 8] = Math.max(0, Math.min(1, born));
      const x = f[o];
      const y = f[o + 1];
      const hw = f[o + 6];
      if (x - hw < x0) x0 = x - hw;
      if (x + hw > x1) x1 = x + hw;
      if (y - hw < y0) y0 = y - hw;
      if (y + hw > y1) y1 = y + hw;
    }
    return this.nv ? { x0, y0, x1, y1 } : null;
  }
}
