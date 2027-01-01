// Adds the lamps of new works to the baked light map.
//
// data/light-base.webp is the original bake with the 36 first works. Its renderer is lost, but its
// spotlights follow the usual formula closely: intensity * cos(angle to the wall) / distance², with
// a soft cone edge. The numbers in LAMPS were fitted to it (about 0.015 RMS of 0..1.6). They hold
// for direct light only; the little extra light bouncing around the room is left out.
// The rooms added later (charts with "added") are not in the base; ambientLight fills them in.
//
// Every run starts from the base again, so nothing degrades over time.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { HALL, ROOMS } from '../../src/layout.js';
import { pathOf } from './project.js';

const LAMPS = {
  low: { color: [10, 9.6, 8.85], inner: 12, outer: 25, pair: 0.57 },
  tall: { color: [13, 12.5, 11.7], inner: 9.5, outer: 19.5, pair: 0.53 },
};
const LUMINANCE = [0.2126, 0.7152, 0.0722];
const CANVAS_DEPTH = 0.062; // distance of the picture's chart from the wall
const CANVAS_EDGE = 0.02;
const CANVAS_DENSITY = 28; // texels per metre
const PADDING = 3;

const decode = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const encode = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Light of one lamp at a point on a surface facing along axis ax in direction s. */
export function lampLight(lamp, room, pair, point, ax, s) {
  const { color, inner, outer, pair: share } = room === 1 ? LAMPS.tall : LAMPS.low;
  const ray = point.map((x, i) => x - lamp.p[i]);
  const aim = lamp.t.map((x, i) => x - lamp.p[i]);
  const distance = Math.hypot(...ray);
  const incidence = (-ray[ax] * s) / distance;
  if (incidence <= 0) return null;
  const cos = ray.reduce((sum, x, i) => sum + x * aim[i], 0) / distance / Math.hypot(...aim);
  const angle = (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
  if (angle >= outer) return null;
  const t = Math.min(1, (outer - angle) / (outer - inner));
  const strength = ((t * t * (3 - 2 * t) * incidence) / distance ** 2) * (pair ? share : 1);
  return color.map((c) => c * strength);
}

const STRIP_LIGHT = [0.4, 0.37, 0.31]; // per metre of ceiling strip
const BOUNCE = [0.1, 0.085, 0.06]; // light reflected around the room
const CEILING = 4.2;

/**
 * Light without spotlights in the later rooms, which the original bake does not cover. The numbers
 * were chosen to match the first room in light-base.webp.
 */
export function ambientLight(strips, [x, y, z], ax, s) {
  const room = ROOMS.find(([from, to]) => x >= from - 0.01 && x <= to + 0.01);
  let direct = 0;
  for (const [x0, x1, z0, z1] of strips) {
    const stripX = (x0 + x1) / 2;
    if (!room || stripX < room[0] || stripX > room[1]) continue;
    const step = (z1 - z0) / 14;
    for (let i = 0; i < 14; i++) {
      const ray = [stripX - x, CEILING - y, z0 + (i + 0.5) * step - z];
      const facing = ray[ax] * s;
      if (facing > 0) direct += (step * facing * ray[1]) / Math.hypot(...ray) ** 4;
    }
  }
  // corners and edges receive less of the reflected light
  const walls = room ? [x - room[0], room[1] - x] : [];
  const edges = [walls, [y, CEILING - y], [z + HALL.halfDepth, HALL.halfDepth - z]];
  const open = edges
    .filter((_, axis) => axis !== ax)
    .flat()
    .reduce((share, distance) => share * (1 - 0.35 * Math.exp(-Math.max(0, distance) / 0.5)), 1);
  return BOUNCE.map((value, k) => value * open + STRIP_LIGHT[k] * direct);
}

function toWorld(chart, u, v) {
  if (chart.ax === 0) return [chart.p, v, u];
  if (chart.ax === 1) return [u, chart.p, v];
  return [u, v, chart.p];
}

/** Gives every added work an unused area of the light map. */
function allocateCanvases(scene, added) {
  const charts = scene.charts.filter((c) => !added.some((w) => w.id === c.work));
  let x = PADDING;
  let y = Math.ceil(Math.max(...charts.map((c) => c.uv[1] + c.uv[3]))) + PADDING;
  let rowHeight = 0;
  for (const work of added) {
    const halfW = work.w / 2 + work.mat + CANVAS_EDGE;
    const halfH = work.h / 2 + work.mat + CANVAS_EDGE;
    const columns = Math.max(8, Math.round(2 * halfW * CANVAS_DENSITY));
    const rows = Math.max(8, Math.round(2 * halfH * CANVAS_DENSITY));
    if (x + columns + PADDING > scene.atlas) {
      x = PADDING;
      y += rowHeight + 2 * PADDING;
      rowHeight = 0;
    }
    if (y + rows + PADDING > scene.atlas) throw new Error('the light map is full');
    charts.push({
      ax: work.ax,
      s: work.s,
      p: work.p + work.s * CANVAS_DEPTH,
      u0: work.al - halfW,
      u1: work.al + halfW,
      v0: work.cy - halfH,
      v1: work.cy + halfH,
      hole: null,
      mat: 'canvas',
      col: '#777777',
      mean: 1, // measured in bakeLight
      uv: [x + 0.5, y + 0.5, columns, rows], // edges lie on texel centres
      work: work.id,
    });
    x += columns + 2 * PADDING;
    rowHeight = Math.max(rowHeight, rows);
  }
  return charts;
}

/** Returns the light map as WebP, and the charts including those of the added works. */
export async function bakeLight(scene) {
  const base = await readFile(pathOf('data/light-base.webp'));
  const added = scene.works.filter((w) => w.added);
  const charts = allocateCanvases(scene, added);

  const { data, info } = await sharp(base)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width } = info;
  const offset = (x, y) => (y * width + x) * 3;
  const read = (x, y) => [0, 1, 2].map((k) => decode(data[offset(x, y) + k] / 255) * scene.scale);
  const write = (x, y, light) =>
    light.forEach((value, k) => {
      data[offset(x, y) + k] = Math.round(255 * encode(Math.min(1, value / scene.scale)));
    });

  const lamps = added.flatMap((work) =>
    work.spots.map((lamp) => ({ lamp, room: work.room, pair: work.spots.length > 1 })),
  );
  const lightAt = (point, { ax, s }) => {
    const sum = [0, 0, 0];
    for (const { lamp, room, pair } of lamps) {
      const [from, to] = ROOMS[room];
      if (point[0] < from - 0.01 || point[0] > to + 0.01) continue;
      lampLight(lamp, room, pair, point, ax, s)?.forEach((value, k) => (sum[k] += value));
    }
    return sum;
  };
  const eachTexel = (chart, visit) => {
    const [x0, y0, columns, rows] = chart.uv;
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const u = chart.u0 + ((chart.u1 - chart.u0) * column) / columns;
        const v = chart.v0 + ((chart.v1 - chart.v0) * row) / rows;
        visit(Math.floor(x0) + column, Math.floor(y0) + row, u, v);
      }
    }
  };

  for (const chart of charts.filter((c) => c.added)) {
    eachTexel(chart, (x, y, u, v) =>
      write(x, y, ambientLight(scene.strips, toWorld(chart, u, v), chart.ax, chart.s)),
    );
    padEdges(chart, data, offset);
  }

  // pictures first: they take the untouched wall light behind them plus their own lamps
  for (const work of added) {
    const chart = charts.find((c) => c.work === work.id);
    const wall = charts.find(
      (c) =>
        c.mat === 'wall' &&
        c.ax === work.ax &&
        c.s === work.s &&
        Math.abs(c.p - work.p) < 0.01 &&
        work.al > c.u0 &&
        work.al < c.u1,
    );
    let total = 0;
    let count = 0;
    eachTexel(chart, (x, y, u, v) => {
      const along = (value, from, to, start, size) =>
        Math.floor(start) + Math.round(((value - from) / (to - from)) * size);
      const ambient = read(
        along(u, wall.u0, wall.u1, wall.uv[0], wall.uv[2]),
        along(v, wall.v0, wall.v1, wall.uv[1], wall.uv[3]),
      );
      const direct = lightAt(toWorld(chart, u, v), chart);
      const light = ambient.map((value, k) => value + direct[k]);
      write(x, y, light);
      total += light.reduce((sum, value, k) => sum + value * LUMINANCE[k], 0);
      count++;
    });
    chart.mean = Number((total / count).toFixed(4));
    padEdges(chart, data, offset);
  }

  for (const chart of charts) {
    if (!['wall', 'floor', 'bench'].includes(chart.mat)) continue;
    eachTexel(chart, (x, y, u, v) => {
      const direct = lightAt(toWorld(chart, u, v), chart);
      if (direct[0])
        write(
          x,
          y,
          read(x, y).map((value, k) => value + direct[k]),
        );
    });
  }

  const light = await sharp(data, { raw: { width, height: info.height, channels: 3 } })
    .webp({ quality: 95, smartSubsample: true, effort: 6 })
    .toBuffer();
  return { light, charts };
}

/** Repeats the border texels outwards, so compression does not bleed black into them. */
function padEdges({ uv }, data, offset) {
  const [x0, y0] = uv.map(Math.floor);
  const x1 = x0 + uv[2];
  const y1 = y0 + uv[3];
  for (let y = y0 - PADDING; y <= y1 + PADDING; y++) {
    for (let x = x0 - PADDING; x <= x1 + PADDING; x++) {
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) continue;
      const from = offset(Math.min(x1, Math.max(x0, x)), Math.min(y1, Math.max(y0, y)));
      data.copy(data, offset(x, y), from, from + 3);
    }
  }
}
