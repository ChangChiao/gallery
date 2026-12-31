// Spotlight bodies and the ceiling tracks they hang from. Their light is already baked.
import * as THREE from 'three';
import { addStatic, withoutLight } from './charts.js';

const COLOR = '#35332f';

export function buildLamps({ scene, data, works, materials }) {
  const lamps = [
    ...works.flatMap((w) =>
      w.spots.map((spot) => ({ ...spot, ax: w.ax, track: [w.ax, w.s, w.p, w.room].join('|') })),
    ),
    ...data.titleSpots.map((spot) => ({ ...spot, ax: 0, track: 'title' })),
  ];

  const instanced = (geometry, material) => {
    const mesh = new THREE.InstancedMesh(withoutLight(geometry), material, lamps.length);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const { flat, glow, instanced: options } = materials;
  const body = instanced(
    new THREE.CylinderGeometry(0.042, 0.042, 0.17, 20).rotateX(Math.PI / 2),
    flat(COLOR, options),
  );
  const face = instanced(new THREE.CircleGeometry(0.036, 20), glow(3, 2.8, 2.4, options));
  const stem = instanced(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), flat(COLOR, options));

  const tracks = new Map();
  const dummy = new THREE.Object3D();
  const put = (mesh, i) => {
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  lamps.forEach((lamp, i) => {
    const position = new THREE.Vector3(...lamp.p);
    const direction = new THREE.Vector3(...lamp.t).sub(position).normalize();
    dummy.position.copy(position).addScaledVector(direction, -0.02);
    dummy.lookAt(position.clone().add(direction));
    put(body, i);
    dummy.position.copy(position).addScaledVector(direction, 0.0665);
    put(face, i);
    dummy.rotation.set(0, 0, 0);
    dummy.position.copy(position);
    dummy.position.y += 0.14;
    put(stem, i);

    const [x, y, z] = lamp.p;
    const along = lamp.ax ? x : z;
    const track = tracks.get(lamp.track) ?? { ax: lamp.ax, x, y, z, from: along, to: along };
    track.from = Math.min(track.from, along);
    track.to = Math.max(track.to, along);
    tracks.set(lamp.track, track);
  });

  for (const { ax, x, y, z, from, to } of tracks.values()) {
    const length = to - from + 0.7;
    const middle = (from + to) / 2;
    const geometry = ax
      ? new THREE.BoxGeometry(length, 0.035, 0.035)
      : new THREE.BoxGeometry(0.035, 0.035, length);
    geometry.translate(ax ? middle : x, y + 0.255, ax ? z : middle);
    addStatic(scene, withoutLight(geometry), flat(COLOR));
  }
}
