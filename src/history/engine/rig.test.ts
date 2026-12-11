import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BONES, Rig } from './rig';

const close = (a: number, b: number, eps = 1e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('rig at rest pose maps every point to itself', () => {
  const rig = new Rig();
  rig.bone('hip', { at: [10, 20] });
  rig.bone('chest', { parent: 'hip', at: [10, -20] });
  rig.bone('head', { parent: 'chest', at: [12, -45] });
  rig.solve();
  const p = rig.point('head', [18, -50]);
  close(p[0], 18);
  close(p[1], -50);
});

test('parent rotation carries child bone around parent rest pivot', () => {
  const rig = new Rig();
  rig.bone('root', { at: [0, 0] });
  rig.bone('arm', { parent: 'root', at: [10, 0] });
  rig.set('root', { rot: Math.PI / 2 });
  rig.solve();
  const p = rig.point('arm');
  close(p[0], 0);
  close(p[1], 10);
});

test('two-bone ik reaches target within limb reach smoothly', () => {
  const rig = new Rig();
  rig.bone('shoulder', { at: [0, 0] });
  rig.bone('elbow', { parent: 'shoulder', at: [30, 0] });
  const hand = rig.ik('shoulder', 'elbow', [60, 0], [35, 35], 1);
  close(hand[0], 35, 0.5);
  close(hand[1], 35, 0.5);
});

test('chain and along skinning return valid bone ids and normalized weights', () => {
  const rig = new Rig();
  const ids = rig.chainBones('spine', [[0, 0], [0, -20], [0, -40], [0, -60]]);
  const fn = rig.chain(ids);
  for (let y = 5; y >= -65; y -= 7) {
    const [b0, b1, wt] = fn(4, y);
    assert.ok(b0 >= 0 && b0 < BONES);
    assert.ok(b1 >= 0 && b1 < BONES);
    assert.ok(wt >= 0 && wt <= 1);
  }
});
