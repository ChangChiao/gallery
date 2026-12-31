// The hung works: picture, passe-partout, frame and wall label.
import * as THREE from 'three';
import { byline } from '../data.js';
import { withoutLight } from './charts.js';
import { drawnTexture, SANS, SERIF } from './drawn.js';

/**
 * Frame styles, chosen by "frame" in data/scene.json.
 * profile: moulding cross-section from outside to inside, as [share of the width, height in m]
 */
export const FRAMES = {
  gold: {
    color: '#a87c35',
    shine: '#ffe2a0',
    gloss: 0.85,
    profile: [
      [0, 0.012],
      [0, 0.05],
      [0.12, 0.062],
      [0.3, 0.058],
      [0.42, 0.043],
      [0.72, 0.05],
      [0.86, 0.046],
      [1, 0.03],
    ],
  },
  black: {
    color: '#1a1917',
    shine: '#ffffff',
    gloss: 0.1,
    profile: [
      [0, 0.012],
      [0, 0.062],
      [0.94, 0.062],
      [1, 0.034],
    ],
  },
  oak: {
    color: '#a47d52',
    shine: '#ffe9cc',
    gloss: 0.08,
    profile: [
      [0, 0.012],
      [0, 0.062],
      [0.94, 0.062],
      [1, 0.034],
    ],
  },
  walnut: {
    color: '#4a2f1d',
    shine: '#ffdcb8',
    gloss: 0.16,
    profile: [
      [0, 0.012],
      [0, 0.05],
      [0.1, 0.06],
      [0.55, 0.062],
      [0.9, 0.046],
      [1, 0.032],
    ],
  },
  white: {
    color: '#dedad0',
    shine: '#ffffff',
    gloss: 0.1,
    profile: [
      [0, 0.012],
      [0, 0.05],
      [0.1, 0.06],
      [0.6, 0.056],
      [0.92, 0.042],
      [1, 0.032],
    ],
  },
};

/** Mitred moulding in local space: x right, y up, z out of the wall. */
function frameGeometry(work) {
  const position = [];
  const normal = [];
  const index = [];
  const profile = FRAMES[work.frame].profile.map(([share, z]) => [share * work.fw, z]);
  const { outerW, outerH } = work;
  // each side: direction it runs in, its length, and the size of the frame across it
  for (const [tx, ty, length, across] of [
    [1, 0, outerW, outerH],
    [0, 1, outerH, outerW],
    [-1, 0, outerW, outerH],
    [0, -1, outerH, outerW],
  ]) {
    const nx = ty; // outward direction
    const ny = -tx;
    for (let i = 0; i + 1 < profile.length; i++) {
      const [a, za] = profile[i];
      const [b, zb] = profile[i + 1];
      const first = position.length / 3;
      const slope = Math.hypot(b - a, zb - za);
      const inward = -(zb - za) / slope;
      const outOfWall = (b - a) / slope;
      for (const [inset, z, end] of [
        [a, za, -1],
        [a, za, 1],
        [b, zb, 1],
        [b, zb, -1],
      ]) {
        const r = across / 2 - inset;
        const t = end * (length / 2 - inset);
        position.push(nx * r + tx * t, ny * r + ty * t, z);
        normal.push(-nx * inward, -ny * inward, outOfWall);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  const uv = new Float32Array((position.length / 3) * 2);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return withoutLight(geometry);
}

function frameMaterial(work, brightness, { shader }) {
  const { color, shine, gloss } = FRAMES[work.frame];
  const wallNormal = work.ax ? `vec3(0.,0.,${work.s}.)` : `vec3(${work.s}.,0.,0.)`;
  return shader(
    {
      uC: { value: new THREE.Color(color) },
      uS: { value: new THREE.Color(shine) },
      uK: { value: gloss },
      uB: { value: brightness },
    },
    /* glsl */ `uniform vec3 uC,uS;
uniform float uK,uB;
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vW),r=reflect(-v,n);
  vec3 l=normalize(vec3(0.,.86,0.)+${wallNormal}*.5);
  float d=max(dot(n,l),0.);
  float e=.10+.55*smoothstep(.1,.95,r.y)+1.6*pow(max(dot(r,l),0.),18.)+.12*max(-r.y,0.);
  gl_FragColor=show((uC*(.34+.8*d)+uS*uC*uK*e*1.5+uK*.03*e)*uB,1.,true);
}`,
  );
}

// The picture takes only part of the baked light, so its own colours stay true.
const pictureMaterial = (texture, brightness, { shader }) =>
  shader(
    { uT: { value: texture }, uM: { value: brightness } },
    /* glsl */ `uniform sampler2D uT;
uniform float uM;
void main(){
  vec3 l=texture2D(uLight,vL).rgb*uScale/uM;
  vec3 light=clamp(mix(vec3(1.),vec3(dot(l,vec3(.333))),.45),.6,1.12);
  gl_FragColor=show(texture2D(uT,vU).rgb*light,1.,false);
}`,
  );

function labelTexture(work, anisotropy) {
  return drawnTexture(640, 396, anisotropy, (ctx, w, h) => {
    const credit = byline(work);
    ctx.fillStyle = '#faf8f2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1c1b19';
    let size = 58;
    do ctx.font = `700 ${size}px ${SERIF}`;
    while (ctx.measureText(work.title).width > w - 80 && --size);
    ctx.fillText(work.title, 40, 100);
    ctx.font = `500 36px ${SANS}`;
    ctx.fillText(credit, 40, 172);
    ctx.fillStyle = '#55524b';
    ctx.font = `400 30px ${SANS}`;
    ctx.fillText(work.medium, 40, credit ? 248 : 172);
  });
}

/**
 * Returns the picture materials by work index, their placeholder texture, and the meshes that
 * react to the pointer (userData.work holds the index).
 */
export function buildWorks({ scene, works, charts, materials, anisotropy }) {
  const placeholder = new THREE.DataTexture(new Uint8Array([150, 145, 136, 255]), 1, 1);
  placeholder.colorSpace = THREE.SRGBColorSpace;
  placeholder.needsUpdate = true;
  const targets = [];

  const pictures = works.map((work, i) => {
    const group = new THREE.Group();
    group.position.set(work.x, work.cy, work.z);
    group.rotation.y = Math.atan2(work.normal[0], work.normal[1]);
    group.updateMatrixWorld();
    scene.add(group);

    const canvas = charts.canvasOf(work);
    // position along the wall: x to the right as seen by the viewer
    const alongWall = work.ax ? work.right[0] : work.right[1];
    const plane = (w, h, z, material, chart, x = 0, y = 0) => {
      const geometry = new THREE.PlaneGeometry(w, h);
      geometry.translate(x, y, z);
      const corners = geometry.attributes.position;
      const uvL = [];
      for (let j = 0; j < corners.count; j++) {
        const u = work.al + alongWall * corners.getX(j);
        uvL.push(...charts.lightUv(chart, u, work.cy + corners.getY(j)));
      }
      geometry.setAttribute('uvL', new THREE.Float32BufferAttribute(uvL, 2));
      const mesh = new THREE.Mesh(geometry, material);
      group.add(mesh);
      return mesh;
    };
    const clickable = (mesh) => {
      mesh.userData.work = i;
      targets.push(mesh);
    };

    const material = pictureMaterial(placeholder, canvas.mean, materials);
    clickable(plane(work.w, work.h, work.mat ? 0.033 : 0.036, material, canvas));
    if (work.mat) {
      const { w, h, mat } = work;
      clickable(plane(w + 2 * mat, h + 2 * mat, 0.031, materials.lit('#f3f0e6'), canvas));
      plane(w + 0.012, h + 0.012, 0.032, materials.lit('#c9c4b4'), canvas); // cut edge
    }
    const frame = new THREE.Mesh(frameGeometry(work), frameMaterial(work, canvas.mean, materials));
    group.add(frame);
    clickable(frame);

    const labelW = work.outerW > 1.4 ? 0.2 : 0.15;
    plane(
      labelW,
      labelW * 0.62,
      0.004,
      materials.litMap(labelTexture(work, anisotropy)),
      charts.wallBehind(work),
      work.outerW / 2 + 0.12 + labelW / 2,
      1.28 - work.cy,
    );
    return material;
  });

  return { pictures, placeholder, targets };
}
