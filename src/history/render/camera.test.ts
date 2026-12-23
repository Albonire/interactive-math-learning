import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ERAS, LINKS } from '../data/eras';
import { RasterPainter } from '../engine/painter';
import { SCENES } from '../scenes';
import { clearRadius } from '../scenes/types';
import { SNAIL, TALLY } from '../kit/motif';
import { clearance, inside, offset } from '../scenes/shapes';
import {
  POKE_TIME,
  animPose,
  APRON,
  DIAG,
  EDGE,
  PAD,
  baseAffine,
  bowOffset,
  childAffine,
  portal_frame,
  depthScale,
  driftSpeed,
  driftFor,
  DRAW_FIRST,
  DRAW_LAST,
  drawInAt,
  drawWindows,
  stepSeconds,
  fixedPoint,
  floor_offset,
  follow_depth,
  lookOffset,
  narrowness,
  layerAffine,
  parentAffine,
  pixelsPerUnit,
  planLayer,
  smoothstep,
  splitProgress,
  visibleFrom,
  wrapIndex,
} from './camera';

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} != ${b}`);

/** A canvas that measures text and ignores everything else: enough for a dry run. */
function fakeCanvas(): never {
  const ctx = new Proxy(
    {},
    {
      get: (_t, key) => (key === 'measureText' ? (s: string) => ({ width: s.length * 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) : () => undefined),
      set: () => true,
    },
  );
  return { width: 1, height: 1, getContext: () => ctx } as never;
}

class FakePath {
  moveTo(): void {}
  lineTo(): void {}
  closePath(): void {}
  arc(): void {}
  rect(): void {}
}

function dryLayers(i: number) {
  (globalThis as { Path2D?: unknown }).Path2D ??= FakePath;
  const p = new RasterPainter(() => fakeCanvas(), { dry: true });
  SCENES[i].draw(p);
  return p.layers.filter((l) => l.box && l.count > 0);
}

test('wrapIndex wraps negatives and overflow', () => {
  assert.equal(wrapIndex(0, 14), 0);
  assert.equal(wrapIndex(14, 14), 0);
  assert.equal(wrapIndex(-1, 14), 13);
  assert.equal(wrapIndex(-29, 14), 13);
  assert.equal(wrapIndex(3, 0), 0);
});

test('scroll damping is frame-rate independent and can reverse without overshooting', () => {
  const run = (fps: number) => {
    let state = { z: 0, speed: 0 };
    // half a second: the spring is soft enough to melt wheel notches together,
    // and still gets most of the way there by then
    for (let i = 0; i < fps / 2; i++) {
      state = follow_depth(state.z, state.speed, 0.7, 1 / fps);
      assert.ok(state.z > 0 && state.z <= 0.7);
    }
    return state;
  };
  const at_60 = run(60);
  close(at_60.z, run(24).z);
  close(at_60.speed, run(120).speed);
  assert.ok(at_60.z > 0.6);
  const back = follow_depth(at_60.z, at_60.speed, -0.2, 0.2);
  assert.ok(back.z > -0.2 && back.z < at_60.z && back.speed < 0);
  assert.deepEqual(follow_depth(0.99, 1, 1, 0.15), { z: 1, speed: 0 });
});

test('splitProgress keeps f in [0, 1)', () => {
  assert.deepEqual(splitProgress(2.25), { base: 2, f: 0.25 });
  const s = splitProgress(-0.25);
  assert.equal(s.base, -1);
  close(s.f, 0.75);
});

test('at f = 1 the child drawing sits exactly where the next step starts', () => {
  for (const [w, h] of [[1600, 900], [1366, 625], [390, 844], [1000, 1000]]) {
    for (let i = 0; i < LINKS.length; i++) {
      const link = LINKS[i];
      const next = LINKS[(i + 1) % LINKS.length];
      const child = childAffine(baseAffine(w, h, 1, link), link);
      const start = baseAffine(w, h, 0, next);
      close(child.s, start.s, 1e-9);
      close(child.tx, start.tx, 1e-6);
      close(child.ty, start.ty, 1e-6);
      // and parentAffine undoes childAffine
      const back = parentAffine(child, link);
      const base = baseAffine(w, h, 1, link);
      close(back.s, base.s);
      close(back.tx, base.tx, 1e-6);
      close(back.ty, base.ty, 1e-6);
    }
  }
});

test('the fixed point stays put on screen while zooming, apart from framing and the bow of the path', () => {
  const [w, h] = [1280, 720];
  for (const link of LINKS) {
    const [qx, qy] = fixedPoint(link);
    for (const f of [0, 0.3, 0.7, 1]) {
      const a = baseAffine(w, h, f, link);
      const [bx, by] = bowOffset(w, h, f, link);
      close(a.s * qx + a.tx, w / 2 + pixelsPerUnit(w, h) * qx + bx, 1e-6);
      close(a.s * qy + a.ty, h / 2 + pixelsPerUnit(w, h) * qy + by + floor_offset(w, h, f, link), 1e-6);
      // a gentle arc: never more than a twentieth of the short side
      assert.ok(Math.hypot(bx, by) <= 0.05 * Math.min(w, h) + 1e-9);
    }
  }
});

test('narrow screens slide the view toward the people; 16:9 and wider are untouched', () => {
  assert.equal(narrowness(1600, 900), 0);
  assert.equal(narrowness(1280, 720), 0);
  assert.equal(narrowness(2560, 1080), 0);
  close(narrowness(360, 800), 1, 1e-9);
  assert.ok(narrowness(390, 844) > 0.95);
  assert.ok(narrowness(1024, 768) > 0 && narrowness(1024, 768) < 0.2);
  for (const link of LINKS) {
    // no speed at either end of the step, so the hand-over does not jolt
    const d0 = lookOffset(360, 800, 1e-4, link) - lookOffset(360, 800, 0, link);
    const d1 = lookOffset(360, 800, 1, link) - lookOffset(360, 800, 1 - 1e-4, link);
    assert.ok(Math.abs(d0) < 1e-3 && Math.abs(d1) < 1e-3);
  }
});

test('each nested drawing fills its frame and approaches the next camera without reversing', () => {
  SCENES.forEach((scene, i) => {
    const link = LINKS[i];
    let previous = 0;
    for (let k = 0; k <= 100; k++) {
      const f = k / 100;
      const parent = baseAffine(1366, 625, f, link);
      const { frame, magnification } = portal_frame(parent, link, f, scene.hole);
      assert.ok(magnification > previous, scene.id);
      previous = magnification;
      if (k === 50 && i < 2) {
        for (const [x, y] of scene.hole) {
          assert.ok(Math.abs(x - link.px) * parent.s < PAD * frame.s);
          assert.ok(Math.abs(y - link.py) * parent.s < PAD * frame.s);
        }
      }
      if (k === 100) {
        assert.deepEqual(frame, childAffine(parent, link));
        close(magnification, 1);
      }
    }
  });
});

test('wide framing stays inside each portal, including the transition back to Ishango', () => {
  for (const [width, height] of [[1366, 625], [1050, 560], [844, 240]]) {
    LINKS.forEach((link, i) => {
      const child = childAffine(baseAffine(width, height, 1, link), link);
      for (const x of [0, width]) for (const y of [0, height]) {
        const dx = (x - child.tx) / child.s;
        const dy = (y - child.ty) / child.s;
        assert.ok(Math.hypot(dx, dy) <= DIAG * 1.03, SCENES[i].id);
        if (y === height) assert.ok(dy >= link.floor[1] || dy > 430);
      }
    });
  }
});

test('the narrow-screen framing keeps the view inside the portal it grew from', () => {
  const sc = pixelsPerUnit(360, 800);
  const hw = 180 / sc;
  const hh = 400 / sc;
  SCENES.forEach((scene, j) => {
    const L = ERAS[j].look ?? 0;
    // the drawing itself is painted this far: the view must not reach past it
    assert.ok(hw + Math.abs(L) <= PAD - 20, `${scene.id}: look ${L} shows past the drawing`);
    // at the end of the step before, the view sits inside that drawing's portal
    const i = (j - 1 + SCENES.length) % SCENES.length;
    const { px, py, k } = LINKS[i];
    for (let t = 0; t <= 1; t += 1 / 64) {
      for (const [x, y] of [[-hw + 2 * hw * t, -hh], [-hw + 2 * hw * t, hh], [-hw, -hh + 2 * hh * t], [hw, -hh + 2 * hh * t]]) {
        assert.ok(inside(SCENES[i].hole, px + (x + L) / k, py + y / k), `${scene.id}: look ${L} would show ${SCENES[i].id} around the portal`);
      }
    }
  });
});

test('the view never spans more than DIAG units on the diagonal or EDGE on the long side', () => {
  for (const [w, h] of [[1920, 1080], [390, 844], [3000, 600], [600, 3000]]) {
    const sc = pixelsPerUnit(w, h);
    assert.ok(Math.hypot(w, h) / 2 / sc <= DIAG + 1e-9);
    assert.ok(Math.max(w, h) / 2 / sc <= EDGE + 1e-9);
  }
});

test('depthScale: far layers lag, near layers overtake and pass the camera', () => {
  close(depthScale(1, 0.6), 1);
  close(depthScale(3, 1), 3);
  assert.ok(depthScale(3, 0.6) < 3);
  assert.ok(depthScale(3, 1.2) > 3);
  // a layer at rho passes the camera at m = rho / (rho - 1)
  assert.equal(depthScale(1.2 / 0.2 + 0.01, 1.2), Infinity);
  const link = LINKS[0];
  const plane = baseAffine(800, 600, 0.5, link);
  assert.deepEqual(layerAffine(plane, Math.pow(link.k, 0.5), 1, link), plane);
});

test('planLayer: level 0 covers the layer, later levels cover what stays visible', () => {
  const link = LINKS[3];
  const box = { x0: -800, y0: -800, x1: 800, y1: 800 };
  const plan = planLayer(box, 1, link, 4, { base: 2048, hi: 2048 });
  assert.equal(plan[0].lod, 0);
  assert.ok(plan.length >= 2);
  for (const lp of plan.slice(1)) {
    const v = visibleFrom(lp.lod / 3, link, 1);
    assert.ok(lp.crop.x0 <= Math.max(v.x0, -820) + 1e-6 && lp.crop.x1 >= Math.min(v.x1, 820) - 1e-6);
    assert.ok(lp.w <= 2048 && lp.h <= 2048);
  }
  // a near layer that flies past early gets no late levels
  const near = planLayer(box, 1.5, link, 4, { base: 2048, hi: 2048 });
  assert.ok(near.length <= plan.length);
  assert.deepEqual(planLayer(null, 1, link, 4, { base: 2048, hi: 2048 }), []);
});

test('smoothstep and driftSpeed behave', () => {
  assert.equal(smoothstep(0, 1, -1), 0);
  assert.equal(smoothstep(0, 1, 2), 1);
  close(smoothstep(0, 1, 0.5), 0.5);
  close(driftSpeed(0, 1), 0.36);
  close(driftSpeed(0.5, 1), 1.46);
  // the same ratio of growth per second whatever the step's ratio
  close(driftSpeed(0.5, 1, 7) * Math.log(7), driftSpeed(0.5, 1, 5) * Math.log(5));
  // the slow pace: about 22 seconds a drawing, measured by stepping through it
  const base = driftFor(22, 6.5);
  let t = 0;
  for (let f = 0; f < 1; t += 0.001) f += 0.001 * driftSpeed(f, base, 6.5);
  close(t, 22, 0.05);
  close(stepSeconds(base, 6.5), 22, 1e-9);
});

test('the camera path bows sideways mid-step and hands over exactly at both ends', () => {
  const link = { px: 0, py: -100, k: 6.5, bow: [0.05, 0] as [number, number] };
  const plain = { px: 0, py: -100, k: 6.5 };
  for (const f of [0, 1]) {
    const a = baseAffine(1440, 810, f, link);
    const b = baseAffine(1440, 810, f, plain);
    close(a.tx, b.tx, 1e-6);
    close(a.ty, b.ty, 1e-6);
  }
  const mid = baseAffine(1440, 810, 0.5, link);
  close(mid.tx - baseAffine(1440, 810, 0.5, plain).tx, 0.05 * 810, 1e-6);
});

test('shape helpers: offset grows a shape whichever way it winds', () => {
  const sq: Array<[number, number]> = [[-10, -10], [10, -10], [10, 10], [-10, 10]];
  for (const s of [sq, [...sq].reverse()]) {
    const o = offset(s, 5);
    assert.ok(inside(o, 14.9, 0) && !inside(o, 15.1, 0) && inside(o, 14.9, 14.9));
    close(clearance(s, 0, 0), 10, 1e-9);
  }
});

test('every portal keeps the screen clear at the end of its step', () => {
  SCENES.forEach((scene, i) => {
    const { px, py, k } = LINKS[i];
    assert.ok(inside(scene.hole, px, py), `${scene.id}: portal centre outside its hole`);
    const c = clearance(scene.hole, px, py);
    assert.ok(c >= clearRadius(k), `${scene.id}: clearance ${c.toFixed(1)} < ${clearRadius(k).toFixed(1)}`);
    assert.ok(c >= DIAG / k, `${scene.id}: the last frame would show the parent`);
    // the next drawing, stretched at its edges, must fill the whole portal
    const reach = Math.max(...scene.hole.map(([x, y]) => Math.max(Math.abs(x - px), Math.abs(y - py)) * k));
    assert.ok(reach <= APRON, `${scene.id}: portal reaches ${reach.toFixed(0)} units of the next drawing`);
  });
});

test('every drawing has a veil over its whole portal, a rim, and stays inside the canvas', () => {
  SCENES.forEach((scene, i) => {
    const layers = dryLayers(i);
    const veils = layers.filter((l) => l.veil);
    assert.equal(veils.length, 1, `${scene.id}: expected one veil`);
    const v = veils[0].box!;
    const xs = scene.hole.map((p) => p[0]);
    const ys = scene.hole.map((p) => p[1]);
    assert.ok(v.x0 <= Math.min(...xs) && v.x1 >= Math.max(...xs) && v.y0 <= Math.min(...ys) && v.y1 >= Math.max(...ys), `${scene.id}: veil does not cover the hole`);
    assert.ok(layers.some((l) => l.name === 'rim'), `${scene.id}: no rim`);
    // layers that move are animated, and depth stays within what the renderer plans for
    // depth reaches 2.4 for what rushes past the lens early in a step; a layer that
    // waits for the camera says when it draws itself in, inside the step
    for (const l of layers) assert.ok(l.rho >= 0.3 && l.rho <= 2.4, `${scene.id}/${l.name}: rho ${l.rho}`);
    for (const l of layers) {
      if (l.enter) assert.ok(l.enter[0] >= 0 && l.enter[1] > l.enter[0] && l.enter[1] <= 1, `${scene.id}/${l.name}: enter ${l.enter}`);
    }
    assert.ok(layers.some((l) => l.anim), `${scene.id}: nothing moves`);
    assert.ok(layers.some((l) => l.rho > 1), `${scene.id}: no foreground`);
    assert.ok(layers.some((l) => l.rho < 1), `${scene.id}: no background depth`);
  });
});

test('every drawing hides the snail and the five notches where both screens can see them', () => {
  SCENES.forEach((scene, i) => {
    const layers = dryLayers(i);
    for (const name of [SNAIL, `${SNAIL}:body`, `${SNAIL}:eyes`, TALLY]) {
      assert.equal(layers.filter((l) => l.name === name).length, 1, `${scene.id}: expected one ${name} layer`);
    }
    const shell = layers.find((l) => l.name === SNAIL)!.box!;
    const cx = (shell.x0 + shell.x1) / 2;
    const cy = (shell.y0 + shell.y1) / 2;
    // inside what a phone (about 437 across) and a wide screen (about 441 up and down) both show
    assert.ok(Math.abs(cx) <= 430 && Math.abs(cy) <= 430, `${scene.id}: snail at ${cx.toFixed(0)}, ${cy.toFixed(0)} is off one of the screens`);
    assert.ok(!inside(offset(scene.hole, 12), cx, cy), `${scene.id}: the snail sits in the portal`);
  });
});

test('eras are complete and consistent', () => {
  assert.equal(ERAS.length, 20);
  assert.equal(SCENES.length, ERAS.length);
  const ids = new Set(ERAS.map((e) => e.id));
  assert.equal(ids.size, ERAS.length);
  for (const e of ERAS) {
    assert.ok(e.ratio > 4 && e.ratio < 9, `${e.id}: ratio`);
    assert.ok(Math.abs(e.portal.x) + DIAG / e.ratio < 800 && Math.abs(e.portal.y) + DIAG / e.ratio < 800, `${e.id}: portal off the drawing`);
    for (const field of [e.when, e.title, e.story, e.people, e.alt]) {
      assert.ok(field.trim().length > 0, `${e.id}: empty field`);
      assert.ok(!field.includes('\u2014'), `${e.id}: contains an em dash`);
    }
  }
});

test('animPose is a pure function of time, pointer and tap', () => {
  const head = { pivot: [0, 0] as [number, number], rot: [0.05, 5, 0.3] as [number, number, number], group: 'a' };
  const eyes = { ...head, look: { at: [10, -20] as [number, number], r: 3 } };
  for (const t of [0, 1.37, 12.5, 400]) {
    assert.deepEqual(animPose(eyes, t), animPose(eyes, t));
    assert.deepEqual(animPose(eyes, t, { look: [80, 5], poked: 0.4 }), animPose(eyes, t, { look: [80, 5], poked: 0.4 }));
  }
});

test('a tap shakes a puppet for POKE_TIME and then leaves it as it was', () => {
  const head = { pivot: [0, 0] as [number, number], rot: [0.03, 5, 0.1] as [number, number, number] };
  const t = 3.1;
  const rest = animPose(head, t);
  const hit = animPose(head, t, { poked: 0.4 });
  assert.ok(Math.abs(hit.angle - rest.angle) > 0.05, 'a tap is visible');
  close(animPose(head, t, { poked: POKE_TIME }).angle, rest.angle);
  close(animPose(head, t, { poked: -1 }).angle, rest.angle);
  // eyelids shut at once and turn with the head
  const lids = { ...head, blink: [4, 0.5] as [number, number] };
  const shut = animPose(lids, t, { poked: 0.1 });
  assert.equal(shut.show, 1);
  close(shut.angle, animPose(head, t, { poked: 0.1 }).angle);
});

test('eyes follow the pointer but never leave their sockets', () => {
  const eyes = { pivot: [0, 0] as [number, number], look: { at: [0, 0] as [number, number], r: 4 } };
  for (const target of [[1000, 0], [0, -1000], [-3, 2], [700, 700]] as Array<[number, number]>) {
    const m = animPose(eyes, 2, { look: target }).move;
    assert.ok(Math.hypot(m[0], m[1]) <= 4 + 1e-9);
  }
  const right = animPose(eyes, 2, { look: [1000, 0] }).move;
  assert.ok(right[0] > 3.9 && Math.abs(right[1]) < 1e-9);
  // with no pointer they wander, still inside
  for (let t = 0; t < 60; t += 0.7) {
    const m = animPose(eyes, t).move;
    assert.ok(Math.hypot(m[0], m[1]) <= 4 + 1e-9);
  }
});

test('the final zoom velocity matches the incoming camera on every seam in log scale', () => {
  for (const [width, height] of [[1536, 830], [390, 844]]) {
    const delta = 1e-6;
    SCENES.forEach((scene, i) => {
      const link = LINKS[i];
      const next = LINKS[(i + 1) % LINKS.length];
      const f = 1 - delta / Math.log(link.k);
      const before = portal_frame(baseAffine(width, height, f, link), link, f, scene.hole).frame;
      const center = baseAffine(width, height, 0, next);
      const after = baseAffine(width, height, delta / Math.log(next.k), next);
      for (const axis of ['s', 'tx', 'ty'] as const) {
        const incoming = (center[axis] - before[axis]) / delta;
        const outgoing = (after[axis] - center[axis]) / delta;
        assert.ok(Math.abs(incoming - outgoing) < 0.01, scene.id + ' ' + axis);
      }
    });
  }
});

test('a drawing seen through a portal draws itself in, layer by layer, before it takes over', () => {
  const layers = [
    { veil: false, count: 3000 },
    { veil: false, count: 400 },
    { veil: true, count: 900 },
    { veil: false, count: 12 },
    { veil: false, count: 0 },
    { veil: false, draw: [0.5, 0.6] as [number, number], count: 50 },
  ];
  const w = drawWindows(layers);
  assert.deepEqual(w[2], [0, 0]);
  assert.deepEqual(w[5], [0.5, 0.6]);
  const drawn = [w[0], w[1], w[3], w[4]];
  close(drawn[0][0], DRAW_FIRST);
  close(drawn[3][1], DRAW_LAST);
  for (let i = 0; i < drawn.length; i++) {
    const [a0, a1] = drawn[i];
    assert.ok(a1 > a0 && a0 >= DRAW_FIRST && a1 <= DRAW_LAST + 1e-12, `window ${i}`);
    // in order, and overlapping the next like a hand that starts before it has quite finished
    if (i > 0) assert.ok(a0 > drawn[i - 1][0] && a0 < drawn[i - 1][1], `order ${i}`);
  }
  // more marks take longer, but not in proportion
  const len = (k: number) => drawn[k][1] - drawn[k][0];
  assert.ok(len(0) > len(1) && len(1) > len(2));
  assert.ok(len(0) / len(2) < 3000 / 12);
  // the clock: nothing before the veil starts to lift, everything well before the hand-over
  assert.ok(drawInAt(0.1, 0.16) < DRAW_FIRST);
  close(drawInAt(0.16, 0.16), DRAW_FIRST);
  close(drawInAt(0.8, 0.16), DRAW_LAST);
  assert.equal(drawInAt(1, 0.16), 1);
  let last = -1;
  for (let f = 0; f <= 1; f += 0.01) {
    const a = drawInAt(f, 0.14);
    assert.ok(a >= last && a >= 0 && a <= 1);
    last = a;
  }
});
