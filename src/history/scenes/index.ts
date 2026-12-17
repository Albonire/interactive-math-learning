import { resample } from '../engine/geom';
import { mix } from '../engine/palette';
import { offset } from './shapes';
import { ERAS } from '../data/eras';
import { alejandria } from './alejandria';
import { babilonia } from './babilonia';
import { bagdad } from './bagdad';
import { cantor } from './cantor';
import { copan } from './copan';
import { descartes } from './descartes';
import { egipto } from './egipto';
import { godel } from './godel';
import { euler } from './euler';
import { hoy } from './hoy';
import { india } from './india';
import { ishango } from './ishango';
import { lovelace } from './lovelace';
import { mandelbrot } from './mandelbrot';
import { newton } from './newton';
import { noether } from './noether';
import { pisa } from './pisa';
import { siracusa } from './siracusa';
import { turing } from './turing';
import { wei } from './wei';
import { SceneDef } from './types';

const ALL: SceneDef[] = [ishango, babilonia, egipto, alejandria, siracusa, wei, india, copan, bagdad, pisa, descartes, newton, euler, lovelace, cantor, noether, godel, turing, mandelbrot, hoy];

/** Drawings in the order of the story (the same order as ERAS). */
export const SCENES: SceneDef[] = ERAS.map((e, index) => {
  const scene = ALL.find((s) => s.id === e.id);
  if (!scene) throw new Error(`missing drawing for ${e.id}`);
  const next = ALL.find(s => s.id === ERAS[(index + 1) % ERAS.length].id)!;
  const rim = resample(offset(scene.hole, -2), 8, true);
  const color = mix(next.atmos?.haze ?? next.paper ?? '#fff1da', '#ffc375', 0.54);
  return {
    ...scene,
    draw(p) {
      scene.draw(p);
      p.layer('portal-trace', { enter: [0.065, 0.41], exit: [0.51, 0.82] });
      for (let j = 0; j < rim.length; j += 4) {
        const run = rim.slice(j, j + 5);
        if (run.length < 5) run.push(rim[0]);
        p.wax(run, '#442842', { w: 8, p: 0.75, alpha: 0.58 });
        p.wax(run, color, { w: 4.6, p: 1.12, hand: 0.23 });
        if (j % 12 === 0) p.dot(...run[0], 3.4, '#fff4c9');
      }
    },
  };
});
