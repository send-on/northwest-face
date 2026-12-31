import * as THREE from 'three';
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** One bag of uniforms shared by every material, so light, haze and weather agree everywhere. */
export const U = {
  uTime: { value: 0 }, uCam: { value: v3() }, uViewInv: { value: new THREE.Matrix4() },
  uSunDir: { value: v3(0.4, 0.4, 0.3) }, // whichever of sun or moon is lighting the scene
  uSunCol: { value: v3(1, 1, 1) }, uSunTrue: { value: v3(0, 1, 0) }, uSunHigh: { value: v3(1, 1, 1) },
  uAmb: { value: v3(0.3, 0.4, 0.6) }, uHorizon: { value: v3(0.4, 0.5, 0.6) },
  uCover: { value: 0.35 }, uStorm: { value: 0 }, uHaze: { value: 1 }, uMist: { value: 0.6 }, uNight: { value: 0 }, uWet: { value: 0 }, uGust: { value: 0.2 }, uWindDir: { value: v3(1, 0.1, 0.25) }, uFlash: { value: 0 },
  uCloudOff: { value: new THREE.Vector2() },
  uSky: { value: null }, uClouds: { value: null }, uCloudsB: { value: null }, uCloudMix: { value: 0 }, uVol: { value: null },
  uSh0: { value: null }, uSh1: { value: null }, uSh2: { value: null }, uRockA: { value: null }, uRockB: { value: null }, uRockC: { value: null }, uRockD: { value: null },
  uLs: { value: null }, uLm: { value: new THREE.Matrix4() }, uLocal: { value: 0 }, // the sun's shadow map, for dust and air
  uRelief: { value: 0 }, uPool: { value: 0.06 },
  uCity: { value: 0 }, uLit: { value: 0 }, uTowCol: { value: v3(1, 0.7, 0.3) }, // 1 in Taipei; how many lights are on; the colour the tower wears tonight
};

/** Survey squares around Half Dome: centre x, centre z, size in metres. */
export const LEVELS = [[80, 60, 2560], [0, 0, 10240], [0, 0, 30720], [0, 0, 92160]];

export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D; precision highp sampler2D;
uniform float uTime,uCover,uStorm,uHaze,uMist,uNight,uWet,uFlash,uCloudMix; uniform vec3 uCam,uSunDir,uSunCol,uSunTrue,uSunHigh,uAmb,uHorizon; uniform vec2 uCloudOff; uniform mat4 uViewInv; uniform float uCity,uLit; uniform vec3 uTowCol;
uniform sampler2D uSky,uClouds,uCloudsB,uSh0,uSh1,uSh2; uniform sampler3D uVol;
#ifndef PI
#define PI 3.14159265
#endif
#ifndef saturate
#define saturate(a) clamp(a,0.,1.)
#endif
// Phone chips follow the letter of GLSL, where these are undefined: smoothstep with its edges swapped, and pow of a negative. Ours are defined everywhere.
float ssx(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
vec2 ssx(float a,float b,vec2 x){ vec2 t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
vec3 ssx(float a,float b,vec3 x){ vec3 t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
vec3 ssx(vec3 a,vec3 b,vec3 x){ vec3 t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
float pwx(float a,float b){ return pow(max(abs(a),1e-9),b); }
vec2 pwx(vec2 a,vec2 b){ return pow(max(abs(a),1e-9),b); }
vec3 pwx(vec3 a,vec3 b){ return pow(max(abs(a),1e-9),b); }
vec4 pwx(vec4 a,vec4 b){ return pow(max(abs(a),1e-9),b); }
#define smoothstep ssx
#define pow pwx
/** a broken number never gets past here */
vec3 ok3(vec3 c,vec3 f){ float s=c.r+c.g+c.b; return s<1e6&&s>-1e6?c:f; }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1.,0.)),f.x),mix(h12(i+vec2(0.,1.)),h12(i+1.),f.x),f.y); }
vec2 skyUV(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/(PI*.5); return vec2(atan(d.z,abs(d.x)+abs(d.z)>1e-6?d.x:1.)/(2.*PI)+.5,.5+.5*sign(e)*sqrt(abs(e))); }
vec3 skyCol(vec3 d){ return textureLod(uSky,skyUV(d),0.).rgb; }
float hg(float c,float g){ float g2=g*g; return (1.-g2)/(4.*PI*pow(1.+g2-2.*g*c,1.5)); }
float cloudShade(vec3 p){ vec3 q=p+uSunDir*(1900.-p.y)/max(uSunDir.y,.12); float n=texture(uVol,vec3((q.xz+uCloudOff)/9000.,.35).xzy).r; n=smoothstep(1.02-uCover*.78,1.14-uCover*.55,n+.18); return 1.-n*.78; }
float shLevel(sampler2D m,vec2 c,float s,vec3 p,out float w){ vec2 u=(p.xz-c)/s+.5; vec2 e=min(u,1.-u); w=smoothstep(0.,.04,min(e.x,e.y)); return texture(m,u).r; }
/** the shadow of the great tower, worked out from its outline */
float towerShade(vec3 p){ vec2 s=uSunDir.xz,c=vec2(0.,-26.)-p.xz; float m=max(dot(s,s),1e-4),t=dot(c,s)/m; if(t<=0.) return 1.; float h=p.y+t*uSunDir.y,w=h<113.?mix(32.,22.5,saturate(h/113.)):h<390.?24.:h<449.?12.:h<508.?2.:0.; if(w<=0.||t*sqrt(m)<w*1.5) return 1.; float e=1.5+t*.004; return smoothstep(w-e,w+e,length(c-s*t)); }
/** 1 where the sun clears the mountains, 0 where the land shades it; in the city the buildings do the shading */
float landShade(vec3 p){ float w0,w1,w2; if(uCity>.5){ float a=shLevel(uSh0,vec2(0.),2560.,p,w0),b=shLevel(uSh1,vec2(0.),10240.,p,w1); float v=mix(1.,smoothstep(-4.,9.,p.y-b+1.),w1); return mix(v,smoothstep(-1.6,2.4,p.y-a+.4),w0)*towerShade(p); }
  float a=shLevel(uSh0,vec2(80.,60.),2560.,p,w0),b=shLevel(uSh1,vec2(0.),10240.,p,w1),c=shLevel(uSh2,vec2(0.),30720.,p,w2);
  float v=mix(1.,smoothstep(-12.,24.,p.y-c+6.),w2); v=mix(v,smoothstep(-14.,18.,p.y-b+5.),w1); return mix(v,smoothstep(-9.,9.,p.y-a+3.),w0); }
float sunVis(vec3 p){ return landShade(p)*cloudShade(p); }
const vec3 BR=vec3(5.8,13.5,33.1)*1.5e-6;
/** what the air between the eye and a surface does to its colour */
vec3 aerial(vec3 col,vec3 ro,vec3 rd,float dist){ float hm=exp(-max(ro.y+rd.y*dist*.5+900.,0.)/2600.); vec3 b=BR+vec3(8.5e-6)*uHaze*(.4+1.4*exp(-max(ro.y+rd.y*dist*.6+900.,0.)/900.)); vec3 T=exp(-b*dist*hm*(1.6+dist*.00006)); vec3 d=normalize(vec3(rd.x,max(rd.y,0.)*.35+.05,rd.z)); return col*T+skyCol(d)*(1.-T); }
`;

const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null);
quad.frustumCulled = false;
const quadScene = new THREE.Scene(), quadCam = new THREE.Camera(); quadScene.add(quad); quadScene.matrixWorldAutoUpdate = false;

/** A full-screen shader pass. */
export function pass(frag, uniforms = {}, opts = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { ...U, ...uniforms }, ...opts,
    vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `${COMMON}\nin vec2 vUv;\nlayout(location=0) out vec4 o;\n${frag}`,
  });
}
export function draw(r, mat, target, layer) {
  quad.material = mat; const a = r.autoClear; r.autoClear = false; r.setRenderTarget(target, layer); r.render(quadScene, quadCam); r.autoClear = a;
}
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, {
  type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o,
});

/** Teaches a three.js PBR material about mountain shade, cloud shade and our extra shading code.
 *  gKey is the sunlight that really arrives, shadows included; gGloss, written to alpha, asks for a screen-space reflection; gCoat drives clearcoat. */
export function patch(mat, { key = 'nf', vertPars = '', vert = '', fragPars = '', albedo = '', rough = '', normal = '', ao = '', emissive = '', coat = '', uniforms = {}, shadeOffset = '' } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vNW; varying vec3 vObj; uniform float uTime;\n${vertPars}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvObj=position;`)
      .replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\n{ vec4 q=vec4(transformed,1.); vec3 qn=objectNormal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q; qn=mat3(instanceMatrix)*qn;\n#endif\nvW=(modelMatrix*q).xyz; vNW=normalize(mat3(modelMatrix)*qn); }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vNW; varying vec3 vObj;\n${COMMON.replace(/precision[^;]*;/g, '')}\nfloat gSun=1.,gCoat=0.,gGloss=0.; vec3 gKey=vec3(0.);\n${fragPars}`)
      .replace('#include <clipping_planes_fragment>', `gSun=sunVis(vW${shadeOffset});\n#include <clipping_planes_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${albedo}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${coat ? `#ifdef USE_CLEARCOAT\n${coat}\n#endif` : ''}`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef OPAQUE\ngl_FragColor.a=saturate(max(gGloss,smoothstep(.45,.10,roughnessFactor)));\n#endif')
      .replace('#include <aomap_fragment>', `${ao}\n#include <aomap_fragment>`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, directLight \);/g, 'getDirectionalLightInfo( directionalLight, directLight ); if(UNROLLED_LOOP_INDEX==0) directLight.color*=gSun;')
        .replace(/getShadow\( directionalShadowMap\[ i \]([^;]*?)\) : 1\.0;/g, 'mix( 1., getShadow( directionalShadowMap[ i ]$1), smoothstep(0.,.10,min(min(vDirectionalShadowCoord[ i ].x,vDirectionalShadowCoord[ i ].y),min(1.-vDirectionalShadowCoord[ i ].x,1.-vDirectionalShadowCoord[ i ].y))) ) : 1.0;') // cast shadows fade out at the rim of the map instead of stopping at a line
        .replace(/(getDirectionalLightInfo[\s\S]*?)(RE_Direct\()/g, '$1if(UNROLLED_LOOP_INDEX==0) gKey=directLight.color;\n\t\t$2'));
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
/** 1 when the picture setting pays for clearcoat on the climbers */
export const looks = { coat: 0 };
export const nap = () => new Promise((r) => setTimeout(r, 0));
