import type { Pt } from '../engine/geom';
import { Painter } from '../engine/painter';
import { Atmos, atmosFor } from '../engine/palette';
import { ERAS } from '../data/eras';
import { DIAG } from '../render/camera';

export interface SceneDef {
  id: string;
  /** Colour of the sheet: toned paper sets the key of the whole drawing. */
  paper?: string;
  /** Light, air and colour grade of the drawing (defaults: light from the upper left, air of the paper). */
  atmos?: Partial<Atmos>;
  /** The portal, in scene units: the next drawing shows through it. */
  hole: Pt[];
  draw(p: Painter): void;
}

/** A drawing's paper and atmosphere, with the defaults filled in. */
export function sceneAtmos(s: SceneDef): { paper: string; atmos: Atmos } {
  const paper = s.paper ?? '#f5f0e3';
  const atmos = atmosFor(paper, s.atmos);
  // the box of crayons is the same in every era; what keeps a drawing in its own
  // key is how firmly it is graded, so every drawing leans well into its tint
  if (atmos.grade) atmos.grade = { tint: atmos.grade.tint, amount: Math.min(0.24, atmos.grade.amount * GRADE_GAIN), sat: atmos.grade.sat * GRADE_SAT };
  return { paper, atmos };
}

/** How much more firmly than written each drawing's grade is applied. */
const GRADE_GAIN = 1.8;
/** The share of saturation the grade keeps, over what each drawing asks for. */
const GRADE_SAT = 0.92;

/** Portal centre and zoom ratio of a drawing. */
export function portalOf(id: string): { x: number; y: number; k: number } {
  const era = ERAS.find((e) => e.id === id);
  if (!era) throw new Error(`unknown era ${id}`);
  return { x: era.portal.x, y: era.portal.y, k: era.ratio };
}

/**
 * Radius the portal must keep clear around its centre: at the end of a step the
 * screen's half diagonal, DIAG / k units of this drawing, has to be all portal.
 */
export function clearRadius(k: number): number {
  return (DIAG / k) * 1.03;
}
