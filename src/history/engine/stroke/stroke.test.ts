import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCENES } from '../../scenes';
import { BONES } from '../rig';
import { StrokePainter, birthOrder, clipLine } from './emit';
import { FLOATS, STRIDE } from './mesh';

/** Most vertices one drawing may send to the GPU (~17.5 MB with indices at STRIDE = 52). */
const BUDGET = 320_000;

for (const scene of SCENES) {
  test(`stroke engine builds ${scene.id} within budget, every letter found`, () => {
    const p = new StrokePainter();
    scene.draw(p);
    const out = p.finish();
    assert.ok(out.layers.length > 0);
    let nv = 0;
    for (const l of out.layers) {
      const m = l.mesh;
      nv += m.nv;
      assert.equal(m.verts.byteLength, m.nv * STRIDE);
      assert.equal(m.ni % 3, 0);
      const f = new Float32Array(m.verts);
      const u = new Uint8Array(m.verts);
      for (let k = 0; k < m.ni; k++) assert.ok(m.index[k] < m.nv, `index out of range in ${l.spec.name}`);
      for (let v = 0; v < m.nv; v++) {
        const o = v * (STRIDE / 4);
        assert.ok(Number.isFinite(f[o]) && Number.isFinite(f[o + 1]), `bad position in ${l.spec.name}`);
        const born = f[o + 8];
        assert.ok(born >= 0 && born <= 1, `born ${born} in ${l.spec.name}`);
        const s = f[o + 4];
        const L = f[o + 5];
        assert.ok(s >= 0 && L > 0 && s <= L + 1e-2, `arc ${s}/${L} in ${l.spec.name}`);
        const b = v * STRIDE + 44;
        assert.ok(u[b + 2] < BONES && u[b + 3] < BONES, `bone out of range in ${l.spec.name}`);
      }
    }
    assert.ok(nv <= BUDGET, `${scene.id}: ${nv} vertices > ${BUDGET}`);
    assert.deepEqual([...p.missing], [], `${scene.id}: no glyph for ${[...p.missing].join(' ')}`);
    assert.equal(FLOATS, 10);
    assert.equal(STRIDE, 52);
  });
}

test('a line is cut where it leaves a clip, keeping caps only at its own ends', () => {
  const square: Array<Array<Array<[number, number]>>> = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]];
  const runs = clipLine([[-5, 5], [5, 5], [15, 5]], square);
  assert.equal(runs.length, 1);
  const r = runs[0];
  assert.deepEqual(r.pts[0], [0, 5]);
  assert.deepEqual(r.pts[r.pts.length - 1], [10, 5]);
  assert.equal(r.capA, false);
  assert.equal(r.capB, false);
  const inside = clipLine([[2, 2], [8, 8]], square);
  assert.equal(inside.length, 1);
  assert.equal(inside[0].capA, true);
  assert.equal(inside[0].capB, true);
  const zig = clipLine([[5, 5], [15, 5], [15, 8], [5, 8]], square);
  assert.equal(zig.length, 2);
});

test('text uses the drawing baseline with the apex of A above its feet', () => {
  const p = new StrokePainter();
  p.layer('letter');
  p.text('A', 0, 0, { size: 100 });
  const mesh = p.finish().layers[0].mesh;
  const data = new Float32Array(mesh.verts);
  const points = Array.from({ length: mesh.nv }, (_, i) => {
    const offset = i * STRIDE / 4;
    return { x: data[offset], y: data[offset + 1] };
  });
  const width = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
  const top = points.filter(p => p.y < -20);
  const bottom = points.filter(p => p.y > 20);
  assert.ok(top.length && bottom.length);
  assert.ok(width(top.map(p => p.x)) < width(bottom.map(p => p.x)));
});

test('a layer draws its ink in first and colours it after, each in the order it was made', () => {
  // marks 0..9, of which 2, 5 and 9 are line work
  const order = birthOrder(10, [2, 5, 9])!;
  assert.ok(order);
  const lines = [order[2], order[5], order[9]];
  const tones = [0, 1, 3, 4, 6, 7, 8].map((m) => order[m]);
  assert.equal(lines[0], 0);
  assert.equal(tones[tones.length - 1], 1);
  for (let i = 1; i < lines.length; i++) assert.ok(lines[i] > lines[i - 1]);
  for (let i = 1; i < tones.length; i++) assert.ok(tones[i] > tones[i - 1]);
  // colour starts before the last line is in, but after the first ones
  assert.ok(tones[0] < lines[lines.length - 1] && tones[0] > lines[0]);
  for (const b of order) assert.ok(b >= 0 && b <= 1);
  // nothing to reorder when a layer is all ink or all colour
  assert.equal(birthOrder(5, []), null);
  assert.equal(birthOrder(3, [0, 1, 2]), null);
});
