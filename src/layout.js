// Building dimensions in metres. x runs along the rooms, z across them.
// They must match the geometry in data/scene.json.
/** Extent of each room along x, by room index. The fourth to seventh were added west of the first. */
export const ROOMS = [
  [-14, -6.25],
  [-5.75, 5.75],
  [6.25, 14],
  [-24.5, -14.5],
  [-35, -25],
  [-45.5, -35.5],
  [-57.5, -46],
];
const westToEast = [...ROOMS].sort((a, b) => a[0] - b[0]);
export const HALL = { west: westToEast[0][0], east: westToEast.at(-1)[1], halfDepth: 7 };
/** The walls between the rooms, each with a doorway around z = 0. */
export const DIVIDERS = westToEast.slice(1).map(([start], i) => [westToEast[i][1], start]);
export const DOOR_HALF = 1.3;
export const EYE_HEIGHT = 1.6;
