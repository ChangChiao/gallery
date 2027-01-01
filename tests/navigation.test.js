import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { mergeWorks } from '../src/data.js';
import { fitDistance } from '../src/framing.js';
import { HALL } from '../src/layout.js';
import { createNavigation } from '../src/navigation.js';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const scene = await read('../data/scene.json');
const exhibition = await read('../data/exhibition.json');
const works = mergeWorks(exhibition.works, scene.works);
const nav = createNavigation(scene.benches);

function assertWalkable(path) {
  for (let i = 0; i + 1 < path.length; i++) {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = path[i][0] + (path[i + 1][0] - path[i][0]) * t;
      const z = path[i][1] + (path[i + 1][1] - path[i][1]) * t;
      assert.ok(nav.isFree(x, z), `blocked at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    }
  }
}

test('walls, dividers and benches block, doorways do not', () => {
  assert.equal(nav.isFree(-12.6, -0.6), true);
  assert.equal(nav.isFree(13.9, 0), false);
  assert.equal(nav.isFree(6, 4), false);
  assert.equal(nav.isFree(6, 0), true);
  assert.equal(nav.isFree(-14.25, 4), false);
  assert.equal(nav.isFree(-14.25, 0), true);
  assert.equal(nav.isFree(HALL.west + 0.1, 0), false);
  for (const [x, z] of scene.benches) assert.equal(nav.isFree(x, z), false);
});

test('nearestFree keeps free points and moves blocked ones', () => {
  assert.deepEqual(nav.nearestFree(0, 0), [0, 0]);
  assert.ok(nav.isFree(...nav.nearestFree(50, 50)));
});

test('a clear line is walked directly', () => {
  assert.deepEqual(nav.route([-1, 0], [1, 0]), [
    [-1, 0],
    [1, 0],
  ]);
});

test('every work can be reached from the entrance without crossing anything', () => {
  for (const work of works) {
    const distance = fitDistance(work, { fov: 54, aspect: 16 / 9 }, { w: 1280, h: 720 });
    const goal = nav.nearestFree(
      work.x + work.normal[0] * distance,
      work.z + work.normal[1] * distance,
    );
    const path = nav.route([-12.6, -0.6], goal);
    assert.deepEqual(path.at(-1), goal, work.id);
    assertWalkable(path);
  }
});
