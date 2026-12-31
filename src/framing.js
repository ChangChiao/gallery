// How far to stand from a work so it fits beside (or above) its label card.
import { clamp } from './math.js';

const NARROW = 860; // keep in step with the max-width query in styles/main.css

/** Share of the screen the picture may fill (w, h) and how far it shifts to clear the card (dx, dy). */
export function pictureArea({ w: vw, h: vh }) {
  if (vw <= NARROW) {
    return {
      w: 0.9,
      dx: 0,
      h: clamp((vh - 300) / vh, 0.35, 0.8),
      dy: 0.5 * (1 - (vh - 250) / vh) * 0.9,
    };
  }
  return {
    w: vw > 1000 ? 0.56 : 0.5,
    h: 0.76,
    dx: clamp((0.075 * 1280) / vw, 0.05, 0.12),
    dy: 0.03,
  };
}

/** @param camera anything with fov (degrees) and aspect */
export function fitDistance(work, camera, viewport) {
  const tan = Math.tan((camera.fov * Math.PI) / 360);
  const area = pictureArea(viewport);
  const distance = Math.max(
    work.outerH / 2 / tan / area.h,
    work.outerW / 2 / (tan * camera.aspect) / area.w,
    0.75,
  );
  return Math.min(distance, work.room === 1 ? 7 : 6); // the middle room is deeper
}
