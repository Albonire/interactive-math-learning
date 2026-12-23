/**
 * Timing for the figures. People do not swing like pendulums: they look at a thing,
 * rest on it, then look somewhere else; they write a line, stop and think; they blink
 * when they please. Everything here is a pure function of time and a seed, so a pose
 * can be asked for at any moment and always comes out the same.
 */

const fract = (v: number): number => v - Math.floor(v);

/** A steady random number in [0, 1) for beat k of a seed. */
export function chance(k: number, seed: number): number {
  return fract(Math.sin(k * 127.1 + seed * 311.7 + 17.3) * 43758.5453);
}

const smooth01 = (v: number): number => {
  const u = Math.max(0, Math.min(1, v));
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** The beat that time falls in, beats being about `every` seconds long but never even. */
function beatAt(t: number, seed: number, every: number): { k: number; age: number } {
  const start = (k: number): number => (k + 0.62 * chance(k, seed + 5.1)) * every;
  let k = Math.floor(t / every);
  if (t < start(k)) k--;
  return { k, age: t - start(k) };
}

/**
 * A value in -1..1 that moves to a new place in `move` seconds and rests there until the
 * next beat: a glance, a shift of weight, the lift of a hand. `follow` trails the same
 * beats a little later and slower, which is how a head goes after the eyes.
 */
export function hold(t: number, seed: number, every: number, move: number, follow = 0): number {
  const { k, age } = beatAt(t, seed, every);
  const from = chance(k - 1, seed) * 2 - 1;
  const to = chance(k, seed) * 2 - 1;
  return from + (to - from) * smooth01((age - follow) / move);
}

/** How open the eyes are, 1 to 0: a quick close, a slower opening, now and then twice over. */
export function eyelids(t: number, seed: number): number {
  const { k, age } = beatAt(t, seed, 3.3);
  const one = (a: number): number => (a < 0 || a > 0.24 ? 0 : a < 0.07 ? smooth01(a / 0.07) : a < 0.1 ? 1 : 1 - smooth01((a - 0.1) / 0.14));
  const twice = chance(k, seed + 9.7) < 0.24;
  return 1 - Math.max(one(age), twice ? one(age - 0.32) : 0);
}

/** 1 while at work, 0 in the pauses between, easing in and out of each spell. */
export function spell(t: number, seed: number, work: number, rest: number): number {
  const every = work + rest;
  const { k, age } = beatAt(t, seed, every);
  // the beat before may still be running down when this one has only just begun
  const pause = rest * (0.7 + 0.5 * chance(k, seed + 3.3));
  return 1 - smooth01(age / 0.45) * (1 - smooth01((age - pause) / 0.6));
}
