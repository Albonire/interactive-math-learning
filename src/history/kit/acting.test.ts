import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eyelids, hold, spell } from './acting';

const DT = 1 / 120;

test('a glance never jumps, and rests more than it moves', () => {
  for (const seed of [0.3, 12.7, 401]) {
    let still = 0;
    let n = 0;
    for (let t = 0; t < 60; t += DT) {
      const a = hold(t, seed, 2.6, 0.3);
      const b = hold(t + DT, seed, 2.6, 0.3);
      assert.ok(Math.abs(a) <= 1 && Math.abs(b - a) < 0.12, `${seed} at ${t.toFixed(2)}: ${a} to ${b}`);
      if (Math.abs(b - a) < 1e-9) still++;
      n++;
    }
    assert.ok(still / n > 0.6, `${seed}: at rest ${(still / n).toFixed(2)} of the time`);
  }
});

test('eyes are open almost always, close fully, and not to a beat', () => {
  const shut: number[] = [];
  let open = 0;
  let n = 0;
  let was = 1;
  for (let t = 0; t < 120; t += DT) {
    const lid = eyelids(t, 7.7);
    assert.ok(lid >= 0 && lid <= 1);
    assert.ok(Math.abs(lid - was) < 0.4, `jump at ${t.toFixed(2)}`);
    if (lid < 0.05 && was >= 0.05) shut.push(t);
    if (lid > 0.98) open++;
    was = lid;
    n++;
  }
  assert.ok(open / n > 0.88 && shut.length > 25 && shut.length < 60, `${shut.length} blinks`);
  const gaps = shut.slice(1).map((t, i) => t - shut[i]);
  assert.ok(Math.max(...gaps) > 1.5 * (gaps.reduce((a, b) => a + b) / gaps.length));
});

test('work comes in spells with pauses, without a jump between them', () => {
  let busy = 0;
  let idle = 0;
  for (let t = 0; t < 90; t += DT) {
    const a = spell(t, 3.1, 4, 1.8);
    const b = spell(t + DT, 3.1, 4, 1.8);
    assert.ok(a >= 0 && a <= 1 && Math.abs(b - a) < 0.08, `jump at ${t.toFixed(2)}: ${a} to ${b}`);
    if (a > 0.95) busy++;
    if (a < 0.05) idle++;
  }
  assert.ok(busy > idle * 1.2 && idle > 0, `${busy} busy, ${idle} idle`);
});
