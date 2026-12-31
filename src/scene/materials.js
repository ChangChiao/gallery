import * as THREE from 'three';

// Shared by every fragment shader. The renderer output is linear, so show() tone-maps and
// encodes to sRGB itself, except while drawing the floor reflection (uMirror).
const OUTPUT = /* glsl */ `
uniform float uMirror;
float rnd(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 tone(vec3 c){
  float p=max(c.r,max(c.g,c.b));
  if(p<.72)return c;
  float d=.28,n=1.-d*d/(p+d-.72);
  c*=n/p;
  return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));
}
vec4 show(vec3 c,float a,bool t){
  if(uMirror>.5)return vec4(c,a);
  if(t)c=tone(c);
  return vec4(enc(clamp(c,0.,1.))+(rnd(gl_FragCoord.xy)-.5)/255.,a);
}
`;
const FRAGMENT_HEAD = /* glsl */ `
varying vec2 vL,vU;
varying vec3 vW,vN;
uniform sampler2D uLight;
uniform float uScale;
`;
// uvL addresses the baked light map, uv the material's own texture
const vertexShader = (model, normal) => /* glsl */ `
attribute vec2 uvL;
varying vec2 vL,vU;
varying vec3 vW,vN;
void main(){
  vL=uvL;vU=uv;
  vec4 w=${model}*vec4(position,1.);
  vW=w.xyz;
  vN=mat3(${normal})*normal;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const VERTEX = vertexShader('modelMatrix', 'modelMatrix');
const VERTEX_INSTANCED = vertexShader('modelMatrix*instanceMatrix', 'instanceMatrix');

/** @param lightScale brightness that a full light-map texel stands for */
export function createMaterials(lightScale) {
  const shared = { uLight: { value: null }, uScale: { value: lightScale }, uMirror: { value: 0 } };

  const shader = (uniforms, fragment, options = {}) =>
    new THREE.ShaderMaterial({
      uniforms: { ...shared, ...uniforms },
      vertexShader: VERTEX,
      fragmentShader: OUTPUT + FRAGMENT_HEAD + fragment,
      ...options,
    });

  return {
    shared,
    shader,
    /** One colour under the baked light. */
    lit: (color) =>
      shader(
        { uC: { value: new THREE.Color(color) } },
        /* glsl */ `uniform vec3 uC;
void main(){gl_FragColor=show(uC*texture2D(uLight,vL).rgb*uScale,1.,true);}`,
      ),
    /** A texture under the baked light. */
    litMap: (texture, options) =>
      shader(
        { uT: { value: texture } },
        /* glsl */ `uniform sampler2D uT;
void main(){vec4 t=texture2D(uT,vU);gl_FragColor=show(t.rgb*texture2D(uLight,vL).rgb*uScale,t.a,true);}`,
        options,
      ),
    /** Self-luminous; components may exceed 1. */
    glow: (r, g, b, options) =>
      shader(
        { uC: { value: new THREE.Color(r, g, b) } },
        `uniform vec3 uC;void main(){gl_FragColor=show(uC,1.,true);}`,
        options,
      ),
    /** Simple shading for small fittings that are not in the light map. */
    flat: (color, options) =>
      shader(
        { uC: { value: new THREE.Color(color) } },
        /* glsl */ `uniform vec3 uC;
void main(){vec3 n=normalize(vN);gl_FragColor=show(uC*(.55+.25*n.y+.12*n.x+.1*n.z),1.,true);}`,
        options,
      ),
    instanced: { vertexShader: VERTEX_INSTANCED },
  };
}
