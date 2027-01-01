import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { ambientLight, lampLight } from '../scripts/lib/light.js';
import { chineseNumber, formatScene } from '../scripts/lib/project.js';
import { extentOf, freeSpaces, lampsFor, positionIn, tourIndex } from '../scripts/lib/walls.js';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const scene = await read('../data/scene.json');
const exhibition = await read('../data/exhibition.json');
const size = { w: 0.6, h: 0.8, mat: 0.05, fw: 0.035 };

test('works and their labels never overlap', () => {
  for (const a of scene.works) {
    for (const b of scene.works) {
      if (a === b || a.ax !== b.ax || a.s !== b.s || a.p !== b.p || a.room !== b.room) continue;
      const [x, y] = [extentOf(a), extentOf(b)];
      assert.ok(x.to < y.from || y.to < x.from, `${a.id} and ${b.id}`);
    }
  }
});

test('a work placed in a free space stays inside it', () => {
  for (const space of freeSpaces(scene)) {
    const al = positionIn(space, size);
    if (al === null) continue;
    const { from, to } = extentOf({ ...size, ...space, al });
    assert.ok(from >= space.from - 1e-9 && to <= space.to + 1e-9);
  }
});

test('lamps for a new work hang like those of the existing ones', () => {
  for (const id of ['cat', 'scholar', 'guanyu', 'wolf']) {
    const work = scene.works.find((w) => w.id === id);
    lampsFor(work).forEach(({ p, t }, i) => {
      p.forEach((x, k) => assert.ok(Math.abs(x - work.spots[i].p[k]) < 0.1, id));
      t.forEach((x, k) => assert.ok(Math.abs(x - work.spots[i].t[k]) < 0.1, id));
    });
  }
});

test('a lamp lights the wall it points at and nothing outside its cone', () => {
  const [lamp] = scene.works.find((w) => w.id === 'cat').spots;
  assert.ok(lampLight(lamp, 2, false, lamp.t, 0, -1)[0] > 0.5);
  assert.equal(lampLight(lamp, 2, false, [14, 1.5, -4], 0, -1), null);
  assert.equal(lampLight(lamp, 2, false, lamp.t, 0, 1), null);
});

test('the later rooms get light from their own ceiling strips, less of it in the corners', () => {
  const at = (x, z) => ambientLight(scene.strips, [x, 0, z], 1, 1)[0];
  assert.ok(at(-18.4, 0) > 0.2 && at(-18.4, 0) < 0.5);
  assert.ok(at(-22.2, -6.9) < at(-18.4, 0) / 2);
});

test('light map areas do not overlap, apart from the shared ones of the original bake', () => {
  const added = new Set(scene.works.filter((w) => w.added).map((w) => w.id));
  for (const a of scene.charts.filter((c) => c.added || added.has(c.work))) {
    assert.ok(a.uv[0] + a.uv[2] < scene.atlas && a.uv[1] + a.uv[3] < scene.atlas);
    for (const b of scene.charts) {
      if (a === b) continue;
      const apart = (i) => a.uv[i] + a.uv[i + 2] < b.uv[i] || b.uv[i] + b.uv[i + 2] < a.uv[i];
      assert.ok(apart(0) || apart(1), `${a.work} and ${b.work ?? b.mat}`);
    }
  }
});

test('a new work joins the tour next to its neighbours', () => {
  const wolf = scene.works.find((w) => w.id === 'wolf');
  const index = tourIndex(exhibition.works, scene.works, { ...wolf, al: wolf.al + 0.5 });
  const at = exhibition.works.findIndex((w) => w.id === 'wolf');
  assert.ok(index === at || index === at + 1);
});

test('Chinese numerals', () => {
  const expected = {
    9: '九',
    10: '十',
    36: '三十六',
    40: '四十',
    105: '一百零五',
    112: '一百一十二',
  };
  for (const [n, text] of Object.entries(expected)) assert.equal(chineseNumber(Number(n)), text);
});

test('formatScene loses nothing', () => {
  assert.deepEqual(JSON.parse(formatScene(scene)), scene);
});
