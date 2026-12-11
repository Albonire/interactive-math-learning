import assert from 'node:assert/strict';
import { test } from 'node:test';
import { circle } from './geom';
import { noise1, traceHand } from './hand';

test('noise1 is deterministic and bounded in [-1, 1]', () => {
  for (let x = -20; x <= 20; x += 0.37) {
    const a = noise1(x, 42);
    const b = noise1(x, 42);
    assert.equal(a, b);
    assert.ok(a >= -1 && a <= 1);
  }
});

test('traceHand produces monotonic arc lengths and finite points', () => {
  const res = traceHand([[0, 0], [180, 10], [220, 140]], { w: 2.5, hand: 1, seed: 'line-a' });
  assert.ok(res.pts.length >= 4);
  assert.equal(res.s.length, res.pts.length);
  assert.equal(res.s[0], 0);
  for (let i = 1; i < res.pts.length; i++) {
    assert.ok(Number.isFinite(res.pts[i][0]) && Number.isFinite(res.pts[i][1]));
    assert.ok(res.s[i] >= res.s[i - 1]);
  }
  assert.ok(Math.abs(res.s[res.s.length - 1] - res.total) < 1e-3);
});

test('closed traceHand applies natural overshoot or micro-gap deterministically', () => {
  const c = circle(0, 0, 60, 32);
  const a = traceHand(c, { w: 2.2, hand: 1, closed: true, seed: 'loop-1' });
  const b = traceHand(c, { w: 2.2, hand: 1, closed: true, seed: 'loop-1' });
  assert.deepEqual(a.pts, b.pts);
  assert.ok(a.total > 320 && a.total < 440);
});
