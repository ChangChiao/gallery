// A chart is one flat rectangle of the building with its own area in the baked light map.
//   ax, s, p     axis it faces, direction (1 or -1), position along that axis
//   u0 u1 v0 v1  extent in world coordinates along its two other axes
//   uv           [x, y, width, height] in the light map, in texels
//   hole         doorway as [u0, u1, v0, v1], or null
//   added        part of the later rooms, lit by scripts/lib/light.js instead of the original bake
import * as THREE from 'three';

const close = (a, b) => Math.abs(a - b) < 0.01;

export function createCharts({ charts, atlas }) {
  const lightUv = (c, u, v) => [
    (c.uv[0] + ((u - c.u0) / (c.u1 - c.u0)) * c.uv[2]) / atlas,
    1 - (c.uv[1] + ((v - c.v0) / (c.v1 - c.v0)) * c.uv[3]) / atlas,
  ];

  function toWorld(c, u, v, offset) {
    const p = c.p + c.s * offset;
    if (c.ax === 0) return [p, v, u];
    if (c.ax === 1) return [u, p, v];
    return [u, v, p];
  }

  /** Builds one geometry from pieces of charts: [chart, u0, u1, v0, v1, offset from the surface]. */
  function quads(pieces) {
    const position = [];
    const normal = [];
    const uvL = [];
    const uv = [];
    const index = [];
    for (const [c, u0, u1, v0, v1, offset = 0] of pieces) {
      const first = position.length / 3;
      const n = [0, 0, 0];
      n[c.ax] = c.s;
      const mirrored = c.ax === 0 ? c.s > 0 : c.s < 0;
      for (const [u, v] of [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ]) {
        const across = (u - u0) / (u1 - u0);
        position.push(...toWorld(c, u, v, offset));
        normal.push(...n);
        uvL.push(...lightUv(c, u, v));
        uv.push(mirrored ? 1 - across : across, (v - v0) / (v1 - v0));
      }
      const counterClockwise = c.ax === 2 ? c.s > 0 : c.s < 0;
      const corners = counterClockwise ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      index.push(...corners.map((i) => i + first));
    }
    const geometry = new THREE.BufferGeometry();
    const set = (name, data, size) =>
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    set('position', position, 3);
    set('normal', normal, 3);
    set('uvL', uvL, 2);
    set('uv', uv, 2);
    geometry.setIndex(index);
    return geometry;
  }

  /**
   * All pieces of a chart, leaving out its doorway. Walls overlap the ceiling, and the lintel
   * its neighbours, by 1 cm so no seam can open.
   */
  function pieces(c) {
    const top = c.v1 + (c.mat === 'wall' ? 0.01 : 0);
    if (!c.hole) return [[c, c.u0, c.u1, c.v0, top]];
    const [left, right, , lintel] = c.hole;
    return [
      [c, c.u0, left, c.v0, top],
      [c, right, c.u1, c.v0, top],
      [c, left - 0.01, right + 0.01, lintel, top],
    ];
  }

  return {
    all: charts,
    lightUv,
    quads,
    pieces,
    floors: charts.filter((c) => c.mat === 'floor'),
    canvasOf: (work) => charts.find((c) => c.mat === 'canvas' && c.work === work.id),
    wallAt: (ax, s, p) =>
      charts.find((c) => c.mat === 'wall' && c.ax === ax && c.s === s && close(c.p, p)),
    wallBehind: ({ ax, s, p, al }) =>
      charts.find(
        (c) =>
          c.mat === 'wall' && c.ax === ax && c.s === s && close(c.p, p) && al > c.u0 && al < c.u1,
      ),
  };
}

/** Adds an empty uvL so geometry outside the light map can use the shared vertex shader. */
export function withoutLight(geometry) {
  const count = geometry.attributes.position.count;
  geometry.setAttribute('uvL', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  return geometry;
}

/** Adds a mesh that never moves. */
export function addStatic(scene, geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  scene.add(mesh);
  return mesh;
}
