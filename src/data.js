// Joins the editorial text (data/exhibition.json) with the baked placement (data/scene.json).
//
// Placement fields in scene.json, which come from the light-baking step:
//   ax    axis the wall faces: 0 = x, 2 = z       s    facing direction, 1 or -1
//   p     wall position along ax                  al   centre of the work along the wall
//   cy    centre height                           w,h  picture size
//   mat   width of the passe-partout              fw   width of the frame moulding
//   room  room index                              spots  lamps: p = position, t = target

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

export async function loadGallery() {
  const [exhibition, scene] = await Promise.all([
    fetchJson('data/exhibition.json'),
    fetchJson('data/scene.json'),
  ]);
  return { exhibition, scene, works: mergeWorks(exhibition.works, scene.works) };
}

/** Works in exhibition order, with the geometry every other module needs. */
export function mergeWorks(texts, placements) {
  const placementById = new Map(placements.map((p) => [p.id, p]));
  return texts.map((text) => {
    const place = placementById.get(text.id);
    if (!place) throw new Error(`data/scene.json has no placement for "${text.id}"`);
    const border = 2 * (place.mat + place.fw);
    const normal = place.ax ? [0, place.s] : [place.s, 0];
    return {
      ...place,
      ...text,
      outerW: place.w + border,
      outerH: place.h + border,
      normal, // wall normal in x,z
      right: [normal[1], -normal[0]], // the viewer's right in x,z
      x: place.ax ? place.al : place.p,
      z: place.ax ? place.p : place.al,
    };
  });
}

export const byline = (work) => [work.artist, work.year].filter(Boolean).join('，');
