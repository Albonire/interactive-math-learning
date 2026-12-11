import { Pt } from './geom';
import { clamp } from './rng';

/** Maximum number of bones per puppet layer (bone 0 is world identity). */
export const BONES = 32;

/** Returns [bone0, bone1, weightForBone0] for a rest-pose vertex. */
export type SkinFn = (x: number, y: number) => [number, number, number];

export interface BonePose {
  tx?: number;
  ty?: number;
  rot?: number;
  sx?: number;
  sy?: number;
}

interface BoneDef {
  id: number;
  name: string;
  parent: number;
  rest: Pt;
  tx: number;
  ty: number;
  rot: number;
  sx: number;
  sy: number;
  // solved world transform (affine 2x3: [a, b, tx, c, d, ty])
  wa: number;
  wb: number;
  wtx: number;
  wc: number;
  wd: number;
  wty: number;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * 2D hierarchical skeletal rig for GPU vertex skinning (up to 32 bones).
 * Bone 0 is always the identity bone. Each solved bone writes a 2x3 delta matrix
 * mapping rest-pose coordinates directly to posed coordinates.
 */
export class Rig {
  private list: BoneDef[] = [];
  private byName = new Map<string, BoneDef>();
  /** Packed 2x3 affine matrices (2 vec3 rows per bone = 6 floats * 32 = 192 floats). */
  readonly mats = new Float32Array(BONES * 6);

  constructor() {
    this.list.push({
      id: 0,
      name: '__root__',
      parent: -1,
      rest: [0, 0],
      tx: 0,
      ty: 0,
      rot: 0,
      sx: 1,
      sy: 1,
      wa: 1,
      wb: 0,
      wtx: 0,
      wc: 0,
      wd: 1,
      wty: 0,
    });
    this.solve();
  }

  get count(): number {
    return this.list.length;
  }

  /** Registers a bone at rest position `at`, optionally attached to `parent`. */
  bone(name: string, o: { parent?: string; at: Pt }): string {
    const existing = this.byName.get(name);
    if (existing) return existing.name;
    if (this.list.length >= BONES) throw new Error(`rig bone limit (${BONES}) exceeded at ${name}`);
    const parent = o.parent ? this.get(o.parent).id : 0;
    const def: BoneDef = {
      id: this.list.length,
      name,
      parent,
      rest: [o.at[0], o.at[1]],
      tx: 0,
      ty: 0,
      rot: 0,
      sx: 1,
      sy: 1,
      wa: 1,
      wb: 0,
      wtx: o.at[0],
      wc: 0,
      wd: 1,
      wty: o.at[1],
    };
    this.list.push(def);
    this.byName.set(name, def);
    return name;
  }

  /** Registers a sequential chain of bones along control points. */
  chainBones(prefix: string, pts: Pt[], parent?: string): string[] {
    const names: string[] = [];
    let prev = parent;
    for (let i = 0; i < pts.length; i++) {
      const name = `${prefix}:${i}`;
      this.bone(name, { parent: prev, at: pts[i] });
      names.push(name);
      prev = name;
    }
    return names;
  }

  private get(name: string): BoneDef {
    const b = this.byName.get(name);
    if (!b) throw new Error(`unknown bone ${name}`);
    return b;
  }

  idOf(name: string): number {
    return this.get(name).id;
  }

  restOf(name: string): Pt {
    const r = this.get(name).rest;
    return [r[0], r[1]];
  }

  reset(): void {
    for (let i = 1; i < this.list.length; i++) {
      const b = this.list[i];
      b.tx = 0;
      b.ty = 0;
      b.rot = 0;
      b.sx = 1;
      b.sy = 1;
    }
  }

  set(name: string, p: BonePose): void {
    const b = this.get(name);
    if (p.tx !== undefined) b.tx = p.tx;
    if (p.ty !== undefined) b.ty = p.ty;
    if (p.rot !== undefined) b.rot = p.rot;
    if (p.sx !== undefined) b.sx = p.sx;
    if (p.sy !== undefined) b.sy = p.sy;
  }

  add(name: string, p: BonePose): void {
    const b = this.get(name);
    if (p.tx !== undefined) b.tx += p.tx;
    if (p.ty !== undefined) b.ty += p.ty;
    if (p.rot !== undefined) b.rot += p.rot;
    if (p.sx !== undefined) b.sx *= p.sx;
    if (p.sy !== undefined) b.sy *= p.sy;
  }

  /** Solves forward kinematics and updates the GPU uniform buffer `mats`. */
  solve(): Float32Array {
    const m = this.mats;
    // fill unused slots with identity
    for (let i = 0; i < BONES; i++) {
      const o = i * 6;
      m[o] = 1;
      m[o + 1] = 0;
      m[o + 2] = 0;
      m[o + 3] = 0;
      m[o + 4] = 1;
      m[o + 5] = 0;
    }

    for (let i = 1; i < this.list.length; i++) {
      const b = this.list[i];
      const p = this.list[b.parent];
      const lrx = b.rest[0] - p.rest[0];
      const lry = b.rest[1] - p.rest[1];
      const c = Math.cos(b.rot);
      const s = Math.sin(b.rot);
      // local matrix: T(localRest + t) * R(rot) * S(sx, sy)
      const la = c * b.sx;
      const lb = -s * b.sy;
      const lc = s * b.sx;
      const ld = c * b.sy;
      const ltx = lrx + b.tx;
      const lty = lry + b.ty;

      // world = parentWorld * local
      b.wa = p.wa * la + p.wb * lc;
      b.wb = p.wa * lb + p.wb * ld;
      b.wtx = p.wa * ltx + p.wb * lty + p.wtx;
      b.wc = p.wc * la + p.wd * lc;
      b.wd = p.wc * lb + p.wd * ld;
      b.wty = p.wc * ltx + p.wd * lty + p.wty;

      // delta = world * T(-rest)
      const o = i * 6;
      m[o] = b.wa;
      m[o + 1] = b.wb;
      m[o + 2] = b.wtx - (b.wa * b.rest[0] + b.wb * b.rest[1]);
      m[o + 3] = b.wc;
      m[o + 4] = b.wd;
      m[o + 5] = b.wty - (b.wc * b.rest[0] + b.wd * b.rest[1]);
    }
    return m;
  }

  /** Transforms a rest-pose point by the solved bone matrix. */
  point(name: string, pt?: Pt): Pt {
    const b = this.get(name);
    const [x, y] = pt ?? b.rest;
    const o = b.id * 6;
    const m = this.mats;
    return [m[o] * x + m[o + 1] * y + m[o + 2], m[o + 3] * x + m[o + 4] * y + m[o + 5]];
  }

  /**
   * Two-bone analytical inverse kinematics for a limb chain: upper -> lower -> tip.
   * Sets local rotations on `upper` and `lower` so `tip` reaches `target`.
   */
  ik(upperName: string, lowerName: string, tipRest: Pt, target: Pt, bend: 1 | -1 = 1): Pt {
    this.solve();
    const u = this.get(upperName);
    const l = this.get(lowerName);
    const parent = this.list[u.parent];
    const rootWorld: Pt = [
      parent.wa * (u.rest[0] - parent.rest[0] + u.tx) + parent.wb * (u.rest[1] - parent.rest[1] + u.ty) + parent.wtx,
      parent.wc * (u.rest[0] - parent.rest[0] + u.tx) + parent.wd * (u.rest[1] - parent.rest[1] + u.ty) + parent.wty,
    ];
    const parentRot = Math.atan2(parent.wc, parent.wa);

    const restA1 = Math.atan2(l.rest[1] - u.rest[1], l.rest[0] - u.rest[0]);
    const restA2 = Math.atan2(tipRest[1] - l.rest[1], tipRest[0] - l.rest[0]);
    const l1 = Math.hypot(l.rest[0] - u.rest[0], l.rest[1] - u.rest[1]) || 1;
    const l2 = Math.hypot(tipRest[0] - l.rest[0], tipRest[1] - l.rest[1]) || 1;

    const dx = target[0] - rootWorld[0];
    const dy = target[1] - rootWorld[1];
    const rawD = Math.hypot(dx, dy);
    const maxD = (l1 + l2) * 0.992;
    const minD = Math.abs(l1 - l2) + 0.01;
    const d = clamp(rawD, minD, maxD);

    const aim = Math.atan2(dy, dx);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const cosB = clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1);
    const worldA1 = aim + bend * Math.acos(cosA);
    const worldA2 = worldA1 + bend * (Math.acos(cosB) - Math.PI);

    u.rot = worldA1 - parentRot - restA1;
    l.rot = worldA2 - worldA1 - (restA2 - restA1);
    this.solve();
    return this.point(lowerName, tipRest);
  }

  /** Rigid skinning: every vertex follows one bone. */
  rigid(name: string): SkinFn {
    const id = this.idOf(name);
    return () => [id, id, 1];
  }

  /** Smooth two-bone skinning along the segment connecting bone A and bone B. */
  along(aName: string, bName: string): SkinFn {
    const a = this.get(aName);
    const b = this.get(bName);
    const dx = b.rest[0] - a.rest[0];
    const dy = b.rest[1] - a.rest[1];
    const l2 = dx * dx + dy * dy || 1;
    return (x, y) => {
      const t = clamp(((x - a.rest[0]) * dx + (y - a.rest[1]) * dy) / l2, 0, 1);
      const wb = smoothstep(0.15, 0.85, t);
      return [a.id, b.id, 1 - wb];
    };
  }

  /** Smooth multi-bone chain skinning: blends between the two nearest chain segments. */
  chain(names: string[]): SkinFn {
    const defs = names.map((n) => this.get(n));
    if (defs.length === 1) return this.rigid(names[0]);
    return (x, y) => {
      let bestSeg = 0;
      let bestT = 0;
      let bestDist = Infinity;
      for (let i = 0; i < defs.length - 1; i++) {
        const a = defs[i].rest;
        const b = defs[i + 1].rest;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const l2 = dx * dx + dy * dy || 1;
        const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1);
        const px = a[0] + dx * t;
        const py = a[1] + dy * t;
        const d = (x - px) * (x - px) + (y - py) * (y - py);
        if (d < bestDist) {
          bestDist = d;
          bestSeg = i;
          bestT = t;
        }
      }
      const wb = smoothstep(0.15, 0.85, bestT);
      return [defs[bestSeg].id, defs[bestSeg + 1].id, 1 - wb];
    };
  }
}
