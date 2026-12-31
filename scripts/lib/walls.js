// Finds free wall space and works out where a new work and its lamps go.
import { DIVIDER, HALL } from '../../src/layout.js';

export const CENTRE_HEIGHT = 1.55;
const CORNER = 0.45; // clearance to the corners of the room
const GAP = 0.2; // clearance to neighbours, on top of the space for their labels
const TALL_ROOM = 1;

/** Things on the walls that are neither works nor doorways, see src/scene/rooms.js. */
const FIXTURES = [
  { ax: 0, s: 1, p: -HALL.halfLength, from: -1.15, to: 1.15 }, // entrance door
  { ax: 0, s: -1, p: -DIVIDER.outer, from: -5.9, to: -2.3 }, // exhibition title
];

const sameWall = (a, b) => a.ax === b.ax && a.s === b.s && Math.abs(a.p - b.p) < 0.01;

export function roomOf(chart) {
  const x = chart.ax === 0 ? chart.p + chart.s * 0.1 : (chart.u0 + chart.u1) / 2;
  return x < -DIVIDER.inner ? 0 : x < DIVIDER.inner ? 1 : 2;
}

/** Stretch of wall a work needs, including the label on its right-hand side. */
export function extentOf(work) {
  const outerW = work.w + 2 * (work.mat + work.fw);
  const label = 0.12 + (outerW > 1.4 ? 0.2 : 0.15); // see buildWorks in src/scene/works.js
  const rightIsPositive = work.ax === 2 ? work.s > 0 : work.s < 0;
  return {
    from: work.al - outerW / 2 - (rightIsPositive ? 0 : label),
    to: work.al + outerW / 2 + (rightIsPositive ? label : 0),
  };
}

/** Free stretches of every wall that has room for a work, as { room, ax, s, p, from, to }. */
export function freeSpaces(scene) {
  const spaces = [];
  for (const chart of scene.charts) {
    if (chart.mat !== 'wall') continue;
    const { ax, s, p, u0, u1, hole } = chart;
    const taken = [
      ...FIXTURES.filter((fixture) => sameWall(fixture, chart)),
      ...scene.works.filter((w) => sameWall(w, chart) && w.al > u0 && w.al < u1).map(extentOf),
      ...(hole ? [{ from: hole[0], to: hole[1] }] : []),
    ].sort((a, b) => a.from - b.from);
    let from = u0 + CORNER;
    for (const block of [...taken, { from: u1 - CORNER + GAP, to: Infinity }]) {
      const to = block.from - GAP;
      if (to - from > 0.3) spaces.push({ room: roomOf(chart), ax, s, p, from, to });
      from = Math.max(from, block.to + GAP);
    }
  }
  return spaces;
}

/** Centre position for a work of this size in a free space, or null if it does not fit. */
export function positionIn(space, size) {
  const extent = extentOf({ ...size, ...space, al: 0 });
  const slack = space.to - space.from - (extent.to - extent.from);
  return slack < 0 ? null : space.from + slack / 2 - extent.from;
}

/** Where works hang and how they are lit in the existing rooms. */
export function lampsFor(work) {
  const tall = work.room === TALL_ROOM;
  const outerW = work.w + 2 * (work.mat + work.fw);
  const distance = tall ? 2.45 : 1.45;
  const height = tall ? 5.72 : 3.92;
  const offsets = outerW > 1.3 ? [-0.325 * outerW, 0.325 * outerW] : [0];
  const point = (along, y, out) =>
    work.ax === 0 ? [work.p + work.s * out, y, along] : [along, y, work.p + work.s * out];
  return offsets.map((offset) => ({
    p: point(work.al + offset, height, distance),
    t: point(work.al + offset, 1.57, 0),
  }));
}

/** Position in the tour that adds the least walking within the room. */
export function tourIndex(works, placements, added) {
  const byId = new Map(placements.map((p) => [p.id, p]));
  const point = (w) => (w.ax === 0 ? [w.p, w.al] : [w.al, w.p]);
  const distance = (a, b) => {
    const [ax, az] = point(a);
    const [bx, bz] = point(b);
    return Math.hypot(ax - bx, az - bz);
  };
  const inRoom = works
    .map((w, index) => ({ index, place: byId.get(w.id) }))
    .filter(({ place }) => place.room === added.room);
  if (!inRoom.length) return works.length;
  let best = { index: 0, detour: Infinity };
  for (let i = 0; i <= inRoom.length; i++) {
    const before = inRoom[i - 1];
    const after = inRoom[i];
    let detour = 0;
    if (before) detour += distance(before.place, added);
    if (after) detour += distance(added, after.place);
    if (before && after) detour -= distance(before.place, after.place);
    if (detour < best.detour) best = { index: after ? after.index : before.index + 1, detour };
  }
  return best.index;
}
