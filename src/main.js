// Entry point: loads the data, builds the scene and wires the modules together.
import * as THREE from 'three';
import { createProgress, createTextureLoader } from './assets.js';
import { loadGallery } from './data.js';
import { bindInput } from './input.js';
import { createNavigation } from './navigation.js';
import { createPictures } from './pictures.js';
import { createCharts } from './scene/charts.js';
import { loadFonts } from './scene/drawn.js';
import { buildFloor } from './scene/floor.js';
import { buildLamps } from './scene/lamps.js';
import { createMaterials } from './scene/materials.js';
import { buildRooms } from './scene/rooms.js';
import { buildWorks } from './scene/works.js';
import { createSound } from './sound.js';
import { createTour } from './tour.js';
import { $, createUi, startButton } from './ui.js';
import { createVisitor } from './visitor.js';

function createRenderer() {
  try {
    const renderer = new THREE.WebGLRenderer({
      canvas: $('view'),
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders encode sRGB themselves
    renderer.setClearColor(0x6b655b);
    return renderer;
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function start(renderer) {
  const { exhibition, scene: data, works } = await loadGallery();
  const anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 90);
  camera.rotation.order = 'YXZ';
  const viewport = { w: 1, h: 1 };

  /* ---------- scene ---------- */
  await loadFonts(
    [exhibition.title, exhibition.tagline, exhibition.summary, '出口']
      .concat(works.flatMap((w) => [w.title, w.artist, w.medium, w.year]))
      .join(''),
  );
  const charts = createCharts(data);
  const materials = createMaterials(data.scale);
  const solids = buildRooms({ scene, data, charts, materials, anisotropy, exhibition });
  buildLamps({ scene, data, works, materials });
  const hung = buildWorks({ scene, works, charts, materials, anisotropy });

  /* ---------- visitor and interface ---------- */
  const textures = createTextureLoader(anisotropy);
  const sound = createSound();
  const nav = createNavigation(data.benches);
  const pictures = createPictures({
    works,
    materials: hung.pictures,
    placeholder: hung.placeholder,
    textures,
    onChange: () => visitor.redraw(),
  });
  const ui = createUi({
    exhibition,
    works,
    benches: data.benches,
    onPick(i) {
      tour.stop();
      if (innerWidth < 900) ui.setDrawer(false);
      visitor.go(i);
      if (ui.drawerOpen) updatePlan();
    },
  });
  const tour = createTour({ onChange: ui.setTour, next: () => visitor.go(visitor.last + 1) });
  const visitor = createVisitor({
    works,
    nav,
    camera,
    viewport,
    sound,
    reducedMotion: matchMedia('(prefers-reduced-motion:reduce)').matches,
    events: {
      select(i) {
        pictures.loadLarge(i);
        ui.hideLabel({ showStick: visitor.inside });
        ui.setCount(i);
      },
      arrive(i) {
        ui.showLabel(works[i]);
        ui.setCloseUp(visitor.isCloseUp());
        tour.arrived();
      },
      leave: () => ui.hideLabel({ showStick: visitor.inside }),
      zoom: () => ui.setCloseUp(visitor.isCloseUp()),
      takeOver: () => tour.stop(),
      fade: ui.setFade,
    },
  });
  const updatePlan = () => ui.updatePlan(visitor.me, visitor.last);
  const setDrawer = (open) => {
    ui.setDrawer(open);
    if (!open) return;
    updatePlan();
    ui.centrePlan();
  };

  const actions = {
    stopTour: tour.stop,
    previous() {
      tour.stop();
      visitor.go(Math.max(visitor.last, 0) - 1);
    },
    next() {
      tour.stop();
      visitor.go(visitor.last + 1);
    },
    closeDrawer: () => setDrawer(false),
  };
  $('prev').onclick = actions.previous;
  $('next').onclick = actions.next;
  $('tour').onclick = () => tour.toggle(visitor.focus >= 0);
  $('sound').onclick = () => ui.setSound(sound.toggle());
  $('list').onclick = () => setDrawer(!ui.drawerOpen);
  $('shut').onclick = actions.closeDrawer;
  $('close-up').onclick = () => {
    tour.stop();
    visitor.toggleCloseUp();
  };
  $('leave').onclick = () => {
    tour.stop();
    visitor.stepBack();
  };
  $('enter').onclick = () => {
    sound.start();
    ui.showBar();
    ui.setCount(-1);
    visitor.enter();
    ui.hideLabel({ showStick: true });
    $('view').focus();
    ui.tip(
      matchMedia('(pointer:coarse)').matches
        ? '點地板走動，點畫作走到畫前'
        : '點地板走動，點畫作走到畫前，拖曳可以轉頭',
    );
  };

  /* ---------- pictures and light ---------- */
  const first = exhibition.preload.map((id) => works.findIndex((w) => w.id === id));
  const track = createProgress(first.length + 2, startButton.progress);
  const loadPicture = async (i, onProgress) =>
    ui.setThumbnail(i, await pictures.loadSmall(i, onProgress));
  const [light, wood] = await Promise.all([
    textures.load('light.webp', { mipmaps: false, onProgress: track() }),
    textures.load('floor.jpg', { repeat: true, onProgress: track() }),
    ...first.map((i) => loadPicture(i, track())),
  ]);
  materials.shared.uLight.value = light;
  const floor = buildFloor({ scene, renderer, charts, materials, texture: wood });
  bindInput({
    visitor,
    camera,
    viewport,
    nav,
    targets: hung.targets,
    solids,
    floor,
    ui,
    actions,
  });

  /* ---------- frame loop ---------- */
  let pixelRatio = Math.min(devicePixelRatio || 1, 2);
  function resize() {
    viewport.w = innerWidth;
    viewport.h = innerHeight;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(viewport.w, viewport.h, false);
    camera.aspect = viewport.w / viewport.h;
    camera.fov = viewport.w < viewport.h ? 68 : 54;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    floor.setSize(viewport.w, viewport.h);
    visitor.viewportChanged();
  }

  let slowFrames = 0;
  /** Lowers the resolution if the device can't keep up. */
  function adaptResolution(elapsed) {
    if (elapsed >= 200) return;
    slowFrames = elapsed > 30 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 45 && pixelRatio > 1) {
      pixelRatio = Math.max(1, pixelRatio - 0.35);
      slowFrames = 0;
      resize();
    }
  }

  let previousTime = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = now - previousTime;
    previousTime = now;
    const dt = Math.min(0.25, elapsed / 1000);
    const steps = Math.ceil(dt / 0.05);
    for (let i = 0; i < steps; i++) visitor.step(dt / steps);
    tour.tick(now, visitor.focus >= 0);
    if (!visitor.takeFrame()) return;
    visitor.updateCamera();
    floor.renderReflection(camera);
    renderer.render(scene, camera);
    if (ui.drawerOpen) updatePlan();
    adaptResolution(elapsed);
  }

  resize();
  new ResizeObserver(resize).observe(document.documentElement);
  requestAnimationFrame(frame);
  startButton.ready();

  // for trying things out in the browser console
  window.gallery = {
    go: visitor.go,
    step: visitor.step,
    poke: visitor.redraw,
    me: visitor.me,
    get state() {
      const { focus, walking, last, zoom } = visitor;
      return {
        focus,
        walk: walking,
        last,
        zoom,
        vw: viewport.w,
        vh: viewport.h,
        ratio: pixelRatio,
      };
    },
  };

  // the rest one by one, so the visitor's own requests are not held up
  for (let i = 0; i < works.length; i++) {
    if (!first.includes(i)) await loadPicture(i).catch(console.warn);
  }
}

const renderer = createRenderer();
if (!renderer) {
  startButton.fail('這個瀏覽器無法顯示 3D 畫面');
} else {
  start(renderer).catch((error) => {
    console.error(error);
    startButton.fail('載入失敗，請重新整理頁面');
  });
}
