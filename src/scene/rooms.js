// The building itself: walls, ceiling lights, wall title, door and exit sign.
import * as THREE from 'three';
import { HALL } from '../layout.js';
import { addStatic, withoutLight } from './charts.js';
import { drawnTexture, SANS, SERIF } from './drawn.js';

const SOLID = ['wall', 'jamb', 'bench'];
const BENCH_COLOR = '#93714b';

/** Returns the meshes that block the pointer. */
export function buildRooms({ scene, data, charts, materials, anisotropy, exhibition }) {
  const add = (geometry, material) => addStatic(scene, geometry, material);
  const solids = buildSurfaces(charts, materials, add);
  buildCeilingLights(data, materials, add);

  const drawn = (w, h, draw) => drawnTexture(w, h, anisotropy, draw);
  buildTitle(exhibition, charts, materials, drawn, add);
  buildEntrance(charts, materials, drawn, add);
  return solids;
}

function buildSurfaces(charts, { lit }, add) {
  const solids = [];
  const groups = new Map(); // one mesh per colour and kind
  for (const c of charts.all) {
    if (c.mat === 'floor' || c.mat === 'canvas') continue;
    const key = c.col + c.mat;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  for (const group of groups.values()) {
    const { mat, col } = group[0];
    const mesh = add(
      charts.quads(group.flatMap(charts.pieces)),
      lit(mat === 'bench' ? BENCH_COLOR : col),
    );
    if (SOLID.includes(mat)) solids.push(mesh);
  }

  // shadow gap where the wall meets the floor
  const gap = charts.all
    .filter((c) => c.mat === 'wall' || (c.mat === 'jamb' && c.ax === 2))
    .flatMap(charts.pieces)
    .filter(([, , , bottom]) => bottom < 1)
    .map(([c, u0, u1]) => [c, u0, u1, 0, 0.022, 0.003]);
  add(charts.quads(gap), lit('#15130f'));
  return solids;
}

function buildCeilingLights({ laylight, strips }, { shader, flat, glow }, add) {
  // luminous ceiling with mullions
  const [x0, x1, z0, z1] = laylight;
  const panel = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  panel.rotateX(Math.PI / 2);
  panel.translate((x0 + x1) / 2, 5.965, (z0 + z1) / 2);
  add(
    withoutLight(panel),
    shader(
      {},
      /* glsl */ `void main(){
  vec2 q=vU*vec2(4.,6.),f=abs(fract(q)-.5);
  vec2 w=fwidth(q)*.7+1e-4;
  float m=smoothstep(.5-.022-w.x,.5-.022+w.x,f.x)+smoothstep(.5-.022-w.y,.5-.022+w.y,f.y);
  vec3 c=vec3(1.5,1.56,1.62)*(1.-.35*smoothstep(.2,.5,max(f.x,f.y)));
  gl_FragColor=show(mix(c,vec3(.34,.34,.33),min(m,1.)),1.,true);
}`,
    ),
  );

  const box = (ax, bx, az, bz, y, height) => {
    const geometry = new THREE.BoxGeometry(bx - ax, height, bz - az);
    geometry.translate((ax + bx) / 2, y, (az + bz) / 2);
    return withoutLight(geometry);
  };
  const rim = 0.12;
  for (const [ax, bx, az, bz] of [
    [x0 - rim, x1 + rim, z0 - rim, z0],
    [x0 - rim, x1 + rim, z1, z1 + rim],
    [x0 - rim, x0, z0, z1],
    [x1, x1 + rim, z0, z1],
  ]) {
    add(box(ax, bx, az, bz, 5.955, 0.09), flat('#cfccc4'));
  }
  for (const strip of strips) add(box(...strip, 4.19, 0.03), glow(1.7, 1.62, 1.45));
}

/** Exhibition title on the first wall. */
function buildTitle({ title, tagline, summary }, charts, { litMap }, drawn, add) {
  const wall = charts.wallAt(0, -1, -6.25);
  const texture = drawn(1800, 900, (ctx) => {
    ctx.fillStyle = '#f4f1e8';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 330px ${SERIF}`;
    ctx.fillText(title, 20, 400);
    ctx.font = `500 84px ${SERIF}`;
    ctx.fillText(tagline, 34, 600);
    ctx.font = `400 50px ${SANS}`;
    ctx.fillText(summary, 36, 712);
  });
  add(
    charts.quads([[wall, -5.9, -2.3, 1.05, 2.85, 0.003]]),
    litMap(texture, {
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      depthWrite: false,
    }),
  );
}

/** Closed entrance door behind the visitor, with an exit sign above it. */
function buildEntrance(charts, { litMap, shader }, drawn, add) {
  const wall = charts.wallAt(0, 1, -HALL.halfLength);
  const door = drawn(920, 1160, (ctx, w, h) => {
    ctx.fillStyle = '#6f5a42';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#54432f';
    ctx.fillRect(0, 0, w, 26);
    ctx.fillRect(0, 0, 26, h);
    ctx.fillRect(w - 26, 0, 26, h);
    for (let i = 0; i < 900; i++) {
      // wood grain
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '40,25,10' : '190,160,120'},.05)`;
      ctx.fillRect(26 + Math.random() * (w - 52), 26, 1 + Math.random() * 3, h);
    }
    ctx.fillStyle = '#1d1710';
    ctx.fillRect(w / 2 - 3, 26, 6, h);
    ctx.fillStyle = '#d8c79f';
    ctx.fillRect(w / 2 - 44, 470, 16, 300);
    ctx.fillRect(w / 2 + 28, 470, 16, 300);
  });
  add(charts.quads([[wall, -1.15, 1.15, 0, 2.9, 0.006]]), litMap(door));

  const sign = drawn(480, 170, (ctx, w, h) => {
    ctx.fillStyle = '#0d7a48';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f2fff6';
    ctx.font = `700 104px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('出口', w / 2, h / 2 + 6);
  });
  add(
    charts.quads([[wall, -0.24, 0.24, 3.05, 3.22, 0.03]]),
    shader(
      { uT: { value: sign } },
      `uniform sampler2D uT;void main(){gl_FragColor=show(texture2D(uT,vU).rgb*1.05,1.,true);}`,
    ),
  );
}
