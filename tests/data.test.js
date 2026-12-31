// Catches the mistakes that are easy to make when editing data/ or art/ by hand.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { byline, mergeWorks } from '../src/data.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const exhibition = JSON.parse(await read('data/exhibition.json'));
const scene = JSON.parse(await read('data/scene.json'));
const ids = exhibition.works.map((w) => w.id);

/** Reads width and height from a JPEG's start-of-frame marker. */
function jpegSize(buffer) {
  let i = 2;
  while (i < buffer.length) {
    const marker = buffer[i + 1];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { h: buffer.readUInt16BE(i + 5), w: buffer.readUInt16BE(i + 7) };
    i += 2 + buffer.readUInt16BE(i + 2);
  }
  throw new Error('not a JPEG');
}

test('every work has complete text', () => {
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  for (const work of exhibition.works) {
    for (const field of ['id', 'title', 'artist', 'year', 'medium', 'note']) {
      assert.equal(typeof work[field], 'string', `${work.id}.${field}`);
    }
    assert.ok(work.title && work.medium, `${work.id} needs a title and a medium`);
  }
});

test('text and placement list the same works', () => {
  assert.deepEqual(scene.works.map((w) => w.id).sort(), [...ids].sort());
  const lit = scene.charts.filter((c) => c.mat === 'canvas').map((c) => c.work);
  assert.deepEqual(lit.sort(), [...ids].sort());
  assert.ok(scene.works.every((w) => exhibition.rooms[w.room]));
});

test('preloaded works exist', () => {
  for (const id of exhibition.preload) assert.ok(ids.includes(id), id);
});

test('art/ holds both sizes of every work and nothing else', async () => {
  const files = (await readdir(new URL('art/', root))).filter((f) => !f.startsWith('.'));
  assert.deepEqual(files.sort(), ids.flatMap((id) => [`${id}-1024.jpg`, `${id}-2560.jpg`]).sort());
});

test('pictures have the proportions of their frame', async () => {
  for (const work of scene.works) {
    for (const size of [1024, 2560]) {
      const file = `art/${work.id}-${size}.jpg`;
      const { w, h } = jpegSize(await readFile(new URL(file, root)));
      const stretch = w / h / (work.w / work.h);
      assert.ok(Math.abs(stretch - 1) < 0.02, `${file} would be stretched by ${stretch}`);
    }
  }
});

test('index.html repeats the title and tagline', async () => {
  const html = await read('index.html');
  assert.ok(html.includes(`<title>${exhibition.title}</title>`));
  assert.ok(html.includes(`<h1>${exhibition.title}</h1>`));
  assert.ok(html.includes(exhibition.tagline));
});

test('mergeWorks reports a missing placement by id', () => {
  assert.throws(() => mergeWorks([{ id: 'ghost' }], []), /ghost/);
});

test('byline skips empty parts', () => {
  assert.equal(byline({ artist: 'Chiao', year: '2016' }), 'Chiao，2016');
  assert.equal(byline({ artist: '', year: '2009' }), '2009');
  assert.equal(byline({ artist: '', year: '' }), '');
});
