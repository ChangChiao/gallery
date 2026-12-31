// Wooden floor with soft reflections, and the ring that marks where a click would lead.
import * as THREE from 'three';
import { addStatic, withoutLight } from './charts.js';

const MIRROR_SIZE = 900; // longest side of the reflection image

export function buildFloor({ scene, renderer, charts, materials, texture }) {
  const target = new THREE.WebGLRenderTarget(512, 512, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const toMirror = new THREE.Matrix4(); // world position -> reflection image
  const mirrorCamera = new THREE.PerspectiveCamera();

  const c = charts.floor;
  const mesh = addStatic(
    scene,
    charts.quads([[c, c.u0, c.u1, c.v0, c.v1]]),
    materials.shader(
      { uT: { value: texture }, uR: { value: target.texture }, uP: { value: toMirror } },
      /* glsl */ `uniform sampler2D uT,uR;
uniform mat4 uP;
void main(){
  vec3 a=texture2D(uT,vW.xz/4.48).rgb;
  vec3 l=texture2D(uLight,vL).rgb*uScale;
  vec4 q=uP*vec4(vW,1.);
  vec2 s=q.xy/q.w;
  vec3 v=cameraPosition-vW;
  float D=length(v),c=v.y/D;
  float lum=dot(a,vec3(.33));
  // blur the reflection with ten samples on a randomly turned spiral
  float R=clamp(.03/(.35+D*.12),.004,.03);
  float ang=rnd(gl_FragCoord.xy)*6.283;
  vec3 r=vec3(0.);
  float W=0.;
  for(int i=0;i<10;i++){
    float t=ang+float(i)*2.39996,k=sqrt((float(i)+.5)/10.);
    vec2 o=vec2(cos(t)*.55,sin(t)*1.5)*k*R;
    float w=1.-.5*k;
    r+=min(textureLod(uR,s+o,2.2).rgb,vec3(1.6))*w;
    W+=w;
  }
  float F=.035+.42*pow(1.-c,3.2);
  gl_FragColor=show(a*l*(1.-F)+r/W*F*(.72+1.1*lum),1.,true);
}`,
    ),
  );

  const ring = addStatic(
    scene,
    withoutLight(new THREE.RingGeometry(0.17, 0.2, 48).rotateX(-Math.PI / 2)),
    materials.shader({}, `void main(){gl_FragColor=vec4(1.,1.,1.,.75);}`, {
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.matrixAutoUpdate = true;
  ring.position.y = 0.006;
  ring.visible = false;

  /** Draws the room as seen from below the floor. */
  function renderReflection(camera) {
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    const p = camera.position;
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    mirrorCamera.position.set(p.x, -p.y, p.z);
    mirrorCamera.up.set(up.x, -up.y, up.z);
    mirrorCamera.lookAt(p.x + ahead.x, -p.y - ahead.y, p.z + ahead.z);
    mirrorCamera.updateMatrixWorld();
    toMirror
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirrorCamera.projectionMatrix)
      .multiply(mirrorCamera.matrixWorldInverse);

    const ringShown = ring.visible;
    mesh.visible = ring.visible = false;
    materials.shared.uMirror.value = 1;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(null);
    materials.shared.uMirror.value = 0;
    mesh.visible = true;
    ring.visible = ringShown;
  }

  return {
    mesh,
    renderReflection,
    setSize(w, h) {
      const k = Math.min(1, MIRROR_SIZE / Math.max(w, h));
      target.setSize(Math.round(w * k), Math.round(h * k));
    },
    /** @param point where the ring goes, or null to hide it */
    mark(point) {
      ring.visible = !!point;
      if (point) ring.position.set(point.x, 0.006, point.z);
    },
  };
}
