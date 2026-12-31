// The visitor: position, walking, and standing in front of a work. No DOM access in here.
import { fitDistance, pictureArea } from './framing.js';
import { EYE_HEIGHT } from './layout.js';
import { clamp, ease, lerp, wrapAngle } from './math.js';

const FADE_MS = 230; // keep in step with the #fade transition in styles/main.css
const MIN_ZOOM = 0.22;
const MAX_ZOOM = 1.1; // as a share of the fitting distance
const CLOSE_UP = 0.8; // nearer than this share counts as looking closely

/**
 * @param events {
 *   select(i)   a work was chosen, the walk starts
 *   arrive(i)   standing in front of a work
 *   leave()     no longer in front of a work
 *   zoom()      distance to the work changed by the visitor
 *   takeOver()  the visitor started moving by hand
 *   fade(on)    cover or uncover the screen for a jump
 * }
 */
export function createVisitor({ works, nav, camera, viewport, sound, reducedMotion, events }) {
  const me = { x: -12.6, z: -0.6, y: EYE_HEIGHT, yaw: Math.PI / 2, pitch: 0 }; // yaw 0 looks to -z, PI/2 to +x
  const keys = new Set(); // held directions: f b l r, tl tr to turn
  const stick = { x: 0, y: 0 };
  let inside = false;
  let walk = null;
  let focus = -1; // index of the work in front of the visitor
  let last = -1; // index of the work chosen last
  let zoom = { d: 1, u: 0, v: 0 }; // distance, and offset along the picture
  let shift = 0; // how far the view is moved to clear the label card
  let side = 0;
  let dirty = 3; // frames left to draw

  const fit = (work) => fitDistance(work, camera, viewport);
  const facing = (work) => Math.atan2(-work.normal[0], work.normal[1]);
  const redraw = () => {
    dirty = Math.max(dirty, 2);
  };

  /* ---------- walking ---------- */
  function walkTo(x, z, end = {}, jump = false) {
    if (reducedMotion || jump) {
      events.fade(true);
      setTimeout(() => {
        [me.x, me.z] = nav.nearestFree(x, z);
        if (end.yaw != null) me.yaw = end.yaw;
        me.pitch = 0;
        walk = null;
        if (end.work != null) arrive(end.work, true);
        events.fade(false);
        redraw();
      }, FADE_MS);
      return;
    }
    const path = nav.route([me.x, me.z], [x, z]);
    const lengths = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1]));
    const total = lengths.reduce((sum, l) => sum + l, 0);
    // freeLook: the visitor turned their head on the way, so stop steering it
    walk = {
      path,
      lengths,
      total,
      done: 0,
      speed: 0,
      topSpeed: clamp(total / 5.5, 1.5, 3.6),
      end,
      freeLook: false,
    };
  }

  function go(index, jump) {
    const i = (index + works.length) % works.length;
    const work = works[i];
    const distance = Math.max(fit(work), 0.8);
    last = i;
    focus = -1;
    events.select(i);
    const x = work.x + work.normal[0] * distance;
    const z = work.z + work.normal[1] * distance;
    walkTo(...nav.nearestFree(x, z), { yaw: facing(work), work: i }, jump);
  }

  function arrive(i, snap) {
    focus = i;
    zoom = { d: fit(works[i]), u: 0, v: 0 };
    if (snap) approachPose(1);
    events.arrive(i);
  }

  function leave() {
    if (focus < 0) return;
    focus = -1;
    events.leave();
    [me.x, me.z] = nav.nearestFree(me.x, me.z);
    redraw();
  }

  /** Leaves the work and takes a step back from it. */
  function stepBack() {
    if (focus < 0) return;
    const { normal } = works[focus];
    leave();
    walkTo(me.x + normal[0] * 1.2, me.z + normal[1] * 1.2);
    if (walk) walk.freeLook = true;
  }

  /** Moves straight ahead (or back) without path-finding. */
  function nudge(metres, { audible = false } = {}) {
    const x = me.x + Math.sin(me.yaw) * metres;
    const z = me.z - Math.cos(me.yaw) * metres;
    if (nav.isFree(x, z)) {
      if (audible) sound.walk(Math.abs(metres));
      me.x = x;
      me.z = z;
    }
    redraw();
  }

  function turn(dx, dy, sensitivity) {
    if (walk) {
      walk.freeLook = true;
      if (walk.end.work != null) walk.end = {};
    }
    const k = ((sensitivity * camera.fov * Math.PI) / 180 / viewport.h) * 1.2;
    me.yaw -= dx * k;
    me.pitch = clamp(me.pitch + dy * k, -0.9, 0.9);
    redraw();
  }

  /* ---------- in front of a work ---------- */
  /** Moves a share k of the way to the viewing position; returns how much was left. */
  function approachPose(k) {
    const work = works[focus];
    const x = work.x + work.normal[0] * zoom.d + work.right[0] * zoom.u;
    const z = work.z + work.normal[1] * zoom.d + work.right[1] * zoom.u;
    const y = work.cy + zoom.v;
    const yaw = facing(work);
    me.x = lerp(me.x, x, k);
    me.z = lerp(me.z, z, k);
    me.y = lerp(me.y, y, k);
    me.yaw += wrapAngle(yaw - me.yaw) * k;
    me.pitch = lerp(me.pitch, 0, k);
    return (
      Math.abs(me.x - x) +
      Math.abs(me.y - y) +
      Math.abs(me.z - z) +
      Math.abs(wrapAngle(me.yaw - yaw))
    );
  }

  const metresPerPixel = () => (2 * zoom.d * Math.tan((camera.fov * Math.PI) / 360)) / viewport.h;

  function limitZoom() {
    const work = works[focus];
    const fitting = fit(work);
    const near = 1 - clamp((zoom.d - 0.25) / (fitting - 0.25), 0, 1);
    zoom.d = clamp(zoom.d, MIN_ZOOM, fitting * MAX_ZOOM);
    zoom.u = clamp(zoom.u, (-work.w / 2) * near, (work.w / 2) * near);
    zoom.v = clamp(zoom.v, (-work.h / 2) * near, (work.h / 2) * near);
    events.zoom();
    redraw();
  }

  /** Zooms around a screen position, which stays over the same spot of the picture. */
  function zoomBy(factor, screenX, screenY) {
    const before = metresPerPixel();
    zoom.d = clamp(zoom.d * factor, MIN_ZOOM, fit(works[focus]) * MAX_ZOOM);
    const change = before - metresPerPixel();
    zoom.u += (screenX - viewport.w / 2) * change;
    zoom.v -= (screenY - viewport.h / 2) * change;
    limitZoom();
  }

  function pan(dx, dy) {
    const scale = metresPerPixel();
    zoom.u -= dx * scale;
    zoom.v += dy * scale;
    limitZoom();
  }

  function resetZoom() {
    zoom = { d: fit(works[focus]), u: 0, v: 0 };
    limitZoom();
  }

  const zoomShare = () => zoom.d / fit(works[focus]);
  const isCloseUp = () => focus >= 0 && zoomShare() < CLOSE_UP;

  function toggleCloseUp() {
    if (isCloseUp()) {
      resetZoom();
      return;
    }
    zoom.d = Math.max(0.32, fit(works[focus]) * 0.36);
    events.zoom();
    redraw();
  }

  /* ---------- per frame ---------- */
  function moveByHand(dt, forward, sideways, turning) {
    walk = null;
    events.takeOver();
    leave();
    me.yaw += turning * dt * 1.5;
    const speed = (2.1 * dt) / Math.max(1, Math.hypot(forward, sideways));
    const sin = Math.sin(me.yaw);
    const cos = Math.cos(me.yaw);
    const dx = (sin * forward + cos * sideways) * speed;
    const dz = (-cos * forward + sin * sideways) * speed;
    // test the axes separately so the visitor slides along walls
    const movedX = nav.isFree(me.x + dx, me.z) ? dx : 0;
    me.x += movedX;
    const movedZ = nav.isFree(me.x, me.z + dz) ? dz : 0;
    me.z += movedZ;
    sound.walk(Math.hypot(movedX, movedZ));
  }

  function followPath(dt) {
    const w = walk;
    const left = w.total - w.done;
    w.speed = Math.min(w.speed + dt * 3, w.topSpeed, Math.sqrt(2 * 2.2 * left) + 0.05);
    w.done += Math.min(w.speed * dt, left);

    let along = w.done;
    let i = 0;
    while (i < w.lengths.length - 1 && along > w.lengths[i]) along -= w.lengths[i++];
    const a = w.path[i];
    const b = w.path[i + 1];
    const t = w.lengths[i] ? along / w.lengths[i] : 1;

    // ease round corners
    const k = left < 0.02 ? 1 : ease(dt, 9);
    const { x: oldX, z: oldZ } = me;
    me.x = lerp(me.x, lerp(a[0], b[0], t), k);
    me.z = lerp(me.z, lerp(a[1], b[1], t), k);
    sound.walk(Math.hypot(me.x - oldX, me.z - oldZ));

    if (w.end.yaw != null && left < 2.4) {
      me.yaw += wrapAngle(w.end.yaw - me.yaw) * ease(dt, 3.2);
    } else if (w.total > 0.8 && !w.freeLook) {
      const ahead = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
      me.yaw += wrapAngle(ahead - me.yaw) * ease(dt, 2.6);
    }
    if (!w.freeLook) me.pitch *= Math.exp(-dt * 2);

    const turned = w.end.yaw == null || Math.abs(wrapAngle(w.end.yaw - me.yaw)) < 0.25;
    if (left < 0.03 && turned) {
      walk = null;
      if (w.end.work != null) arrive(w.end.work);
    }
  }

  /** Slides the view so the picture is not hidden behind its label card. */
  function shiftView(dt) {
    let targetShift = 0;
    let targetSide = 0;
    if (focus >= 0) {
      const near = clamp((zoom.d - 0.3) / (fit(works[focus]) - 0.3), 0, 1);
      const area = pictureArea(viewport);
      targetShift = area.dy * near;
      targetSide = area.dx * near;
    }
    if (Math.abs(targetShift - shift) + Math.abs(targetSide - side) <= 0.0005) return false;
    shift = lerp(shift, targetShift, ease(dt, 6));
    side = lerp(side, targetSide, ease(dt, 6));
    return true;
  }

  function step(dt) {
    let moving = false;
    const held = (key) => (keys.has(key) ? 1 : 0);
    const forward = held('f') - held('b') - stick.y;
    const sideways = held('r') - held('l') + stick.x;
    const turning = held('tr') - held('tl');
    if (inside && (forward || sideways || turning)) {
      moveByHand(dt, forward, sideways, turning);
      moving = true;
    } else if (walk) {
      followPath(dt);
      moving = true;
    }

    if (focus >= 0) {
      if (approachPose(ease(dt, 6)) > 0.0006) moving = true;
    } else if (Math.abs(me.y - EYE_HEIGHT) > 0.0005) {
      me.y = lerp(me.y, EYE_HEIGHT, ease(dt, 6));
      moving = true;
    }
    if (shiftView(dt)) moving = true;
    if (moving) redraw();
  }

  function updateCamera() {
    const bob = reducedMotion || focus >= 0 ? 0 : sound.bob;
    camera.position.set(me.x, me.y + bob, me.z);
    camera.rotation.set(me.pitch, -me.yaw, 0);
    const { w, h } = viewport;
    if (shift > 0.001) camera.setViewOffset(w, h, -w * side, h * shift, w, h);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  return {
    me,
    keys,
    stick,
    get inside() {
      return inside;
    },
    get focus() {
      return focus;
    },
    get last() {
      return last;
    },
    get walking() {
      return !!walk;
    },
    get zoom() {
      return zoom;
    },
    enter() {
      inside = true;
      walkTo(-10.6, -0.35, { yaw: Math.PI / 2 });
    },
    stop() {
      walk = null;
    },
    /** Call after the viewport or the camera's field of view changed. */
    viewportChanged() {
      shift = side = 0;
      if (focus >= 0) resetZoom();
      redraw();
    },
    /** True if this frame needs drawing. */
    takeFrame() {
      if (!dirty) return false;
      dirty--;
      return true;
    },
    go,
    walkTo,
    leave,
    stepBack,
    nudge,
    turn,
    zoomBy,
    zoomShare,
    pan,
    resetZoom,
    isCloseUp,
    toggleCloseUp,
    step,
    updateCamera,
    redraw,
  };
}
