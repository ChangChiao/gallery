// Building dimensions in metres. x runs along the three rooms, z across them.
// They must match the baked geometry in data/scene.json.
export const HALL = { halfLength: 14, halfDepth: 7 };
// The two dividing walls sit at x = ±(inner..outer), each with a doorway around z = 0.
export const DIVIDER = { inner: 5.75, outer: 6.25, doorHalf: 1.3 };
export const EYE_HEIGHT = 1.6;
