// Pointer, wheel, keyboard and touch-stick input for the 3D view.
import * as THREE from 'three';
import { clamp } from './math.js';
import { $ } from './ui.js';

const CLICK_SLOP = 6; // pixels a press may wander and still count as a click
const DIRECTIONS = {
  KeyW: 'f',
  ArrowUp: 'f',
  KeyS: 'b',
  ArrowDown: 'b',
  KeyA: 'l',
  KeyD: 'r',
  ArrowLeft: 'tl',
  ArrowRight: 'tr',
  KeyQ: 'tl',
  KeyE: 'tr',
};

/**
 * @param targets meshes with userData.work
 * @param solids  meshes that only block the view
 * @param actions { stopTour, previous, next, closeDrawer }
 */
export function bindInput({ visitor, camera, viewport, nav, targets, solids, floor, ui, actions }) {
  const view = $('view');
  bindPointer();
  bindWheel();
  bindKeyboard();
  bindStick();

  function bindPointer() {
    const raycaster = new THREE.Raycaster();
    const meshes = [...targets, ...solids, floor.mesh];
    const pointers = new Map(); // id -> last position
    let travelled = 0;
    let pinch = 0; // finger distance at the last move, 0 before the first

    function pick(event) {
      const x = (event.clientX / viewport.w) * 2 - 1;
      const y = 1 - (event.clientY / viewport.h) * 2;
      raycaster.setFromCamera({ x, y }, camera);
      const hit = raycaster.intersectObjects(meshes, false)[0];
      if (!hit) return null;
      return {
        work: hit.object.userData.work,
        isFloor: hit.object === floor.mesh,
        point: hit.point,
        normal: hit.face.normal,
      };
    }

    function hover(event) {
      const hit = pick(event);
      const onFloor = visitor.focus < 0 && !!hit?.isFloor && nav.isFree(hit.point.x, hit.point.z);
      const onWork = hit?.work != null && hit.work !== visitor.focus;
      floor.mark(onFloor ? hit.point : null);
      if (onWork || onFloor) view.style.cursor = 'pointer';
      else view.style.cursor = hit && visitor.focus >= 0 ? 'grab' : '';
      visitor.redraw();
    }

    function pinchMove() {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) {
        if (visitor.focus >= 0) {
          actions.stopTour();
          visitor.zoomBy(pinch / distance, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        } else {
          visitor.nudge((distance - pinch) * 0.008);
        }
      }
      pinch = distance;
      travelled = 99; // never a click
    }

    function drag(event, dx, dy) {
      if (visitor.focus >= 0 && visitor.zoomShare() < 0.95) {
        actions.stopTour();
        visitor.pan(dx, dy);
        return;
      }
      if (visitor.focus >= 0 && travelled > 40) {
        actions.stopTour();
        visitor.leave();
      }
      if (visitor.focus < 0) visitor.turn(dx, dy, event.pointerType === 'touch' ? 1.5 : 1.05);
    }

    function click(event) {
      const hit = pick(event);
      if (!hit) return;
      actions.stopTour();
      if (hit.work == null) {
        const back = hit.isFloor ? 0 : 1.6; // a click on a wall leads to the floor before it
        visitor.leave();
        visitor.walkTo(hit.point.x + hit.normal.x * back, hit.point.z + hit.normal.z * back);
      } else if (hit.work !== visitor.focus) {
        visitor.go(hit.work);
      } else if (visitor.isCloseUp()) {
        visitor.resetZoom();
      } else {
        visitor.zoomBy(0.4, event.clientX, event.clientY);
      }
    }

    view.addEventListener('pointerdown', (event) => {
      if (!visitor.inside) return;
      try {
        view.setPointerCapture(event.pointerId);
      } catch {
        // the pointer is already gone; dragging still works inside the view
      }
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (pointers.size === 1) travelled = 0;
      pinch = 0;
      view.focus({ preventScroll: true });
    });
    view.addEventListener('pointermove', (event) => {
      if (!visitor.inside) return;
      const pointer = pointers.get(event.pointerId);
      if (!pointer) {
        if (event.pointerType === 'mouse') hover(event);
        return;
      }
      const dx = event.clientX - pointer[0];
      const dy = event.clientY - pointer[1];
      travelled += Math.abs(dx) + Math.abs(dy);
      pointer[0] = event.clientX;
      pointer[1] = event.clientY;
      if (pointers.size === 2) pinchMove();
      else if (travelled >= CLICK_SLOP) drag(event, dx, dy);
    });
    view.addEventListener('pointerup', (event) => {
      const wasDown = pointers.delete(event.pointerId);
      if (wasDown && visitor.inside && travelled < CLICK_SLOP && !pointers.size) click(event);
    });
    view.addEventListener('pointercancel', (event) => pointers.delete(event.pointerId));
  }

  function bindWheel() {
    const onWheel = (event) => {
      event.preventDefault();
      if (!visitor.inside) return;
      const pixels = event.deltaY * (event.deltaMode ? 16 : 1);
      const factor = Math.exp(clamp(pixels, -120, 120) * 0.0022);
      if (visitor.focus < 0) {
        visitor.stop();
        visitor.nudge((1 - factor) * 3, { audible: true });
        return;
      }
      actions.stopTour();
      if (factor > 1 && visitor.zoomShare() >= 1.08) visitor.stepBack();
      else visitor.zoomBy(factor, event.clientX, event.clientY);
    };
    view.addEventListener('wheel', onWheel, { passive: false });
  }

  function bindKeyboard() {
    addEventListener('keydown', (event) => {
      if (!visitor.inside || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'Escape') {
        if (ui.drawerOpen) {
          actions.closeDrawer();
        } else if (visitor.focus >= 0) {
          actions.stopTour();
          visitor.stepBack();
        }
        return;
      }
      if (event.code === 'BracketLeft') return actions.previous();
      if (event.code === 'BracketRight') return actions.next();
      if (ui.drawerOpen && $('drawer').contains(document.activeElement)) return;
      const direction = DIRECTIONS[event.code];
      if (!direction) return;
      event.preventDefault();
      visitor.keys.add(direction);
      visitor.redraw();
    });
    addEventListener('keyup', (event) => visitor.keys.delete(DIRECTIONS[event.code]));
    addEventListener('blur', () => visitor.keys.clear());
  }

  function bindStick() {
    const base = $('stick');
    const knob = base.firstElementChild;
    const move = (event) => {
      const box = base.getBoundingClientRect();
      const x = (event.clientX - box.left - 52) / 40;
      const y = (event.clientY - box.top - 52) / 40;
      const length = Math.max(1, Math.hypot(x, y));
      visitor.stick.x = x / length;
      visitor.stick.y = y / length;
      knob.style.transform = `translate(${visitor.stick.x * 32}px,${visitor.stick.y * 32}px)`;
      visitor.redraw();
    };
    const release = () => {
      visitor.stick.x = visitor.stick.y = 0;
      knob.style.transform = '';
    };
    base.addEventListener('pointerdown', (event) => {
      base.setPointerCapture(event.pointerId);
      move(event);
    });
    base.addEventListener('pointermove', (event) => {
      if (base.hasPointerCapture(event.pointerId)) move(event);
    });
    base.addEventListener('pointerup', release);
    base.addEventListener('pointercancel', release);
  }
}
