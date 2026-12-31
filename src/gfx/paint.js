import * as THREE from 'three';
import { U, COMMON, pass, draw, rt } from './common.js';

/**
 * The hand-painted look: gouache mountains, big cumulus, warm light and violet-blue shade, a soft brown line round things that are near.
 * It is a second set of materials over the same world, so the game underneath never notices, and it can change in the middle of a move.
 */
const lin = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); }, V3 = () => ({ value: new THREE.Vector3() });
export const P = { uP0: V3(), uP1: V3(), uP2: V3(), uPL: V3(), uPS: V3(), uPH: V3(), uPC0: V3(), uPC1: V3(), uPC2: V3(), uPG: V3(), uPan: { value: null }, uPanB: { value: null }, uPanK: { value: 0 } };
const NAMES = ['uP0', 'uP1', 'uP2', 'uPL', 'uPS', 'uPH', 'uPC0', 'uPC1', 'uPC2', 'uPG'];
// top of the sky, middle, horizon, light, shade, haze, cloud in light, half light, shade, glow round the sun
const KEYS = [
  [-0.22, ['#14255a', '#25417c', '#4a6a9c', '#8fa6dc', '#46558f', '#33507f', '#8c9fce', '#4f659c', '#2c3d70', '#5f7fc0']],
  [-0.05, ['#2f468f', '#7f6fa8', '#ee9f86', '#c9a0b0', '#6d6ba6', '#8f7ea6', '#f7b79a', '#b07fa0', '#5a558f', '#ffb27e']],
  [0.04, ['#3f66b4', '#c39ab8', '#ffc490', '#ffc08a', '#8a7fb8', '#d0a0ae', '#ffe0b8', '#f0a898', '#8674ac', '#ffd090']],
  [0.20, ['#3079d2', '#7db9e6', '#ffe6b8', '#ffe0a6', '#7f86c6', '#a9c3e2', '#fff9e8', '#f7d6bf', '#b3a8d2', '#ffe6a6']],
  [0.45, ['#3785e0', '#69b8f2', '#cdedf6', '#fff1d0', '#8598d4', '#93c4ec', '#ffffff', '#d3e3f4', '#9db6de', '#fff4c8']],
  [1.40, ['#3a88e0', '#6cb9f0', '#d4f0f7', '#fff5dc', '#8c9fd8', '#9fcdee', '#ffffff', '#cddff3', '#8fadda', '#fff8da']],
].map(([e, c]) => [e, c.map(lin)]), GREY = ['#66788e', '#8f9fad', '#c6d0d4', '#d9e0e2', '#8391ad', '#a3b3bf', '#e4eaec', '#a3b0bd', '#6c7b90', '#c8d2d6'].map(lin);
/** the palette for this hour and this weather; it also steps in for the real light where dust and leaves still ask for it */
export function palette(day) {
  const e = day.el ?? 0.5; let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < e) i++; const a = KEYS[i - 1], b = KEYS[i], t = Math.min(1, Math.max(0, (e - a[0]) / (b[0] - a[0]))), s = Math.min(1, day.storm * 0.85 + Math.max(0, day.cover - 0.6) * 0.6), dim = Math.min(1, Math.max(0.35, 0.35 + (e + 0.2) * 2.2));
  NAMES.forEach((n, k) => { const v = P[n].value; v.copy(a[1][k]).lerp(b[1][k], t); v.lerp((palette.g ||= new THREE.Vector3()).copy(GREY[k]).multiplyScalar(dim), s); }); if (day.flash > 0) { P.uP1.value.addScalar(day.flash * 0.35); P.uPS.value.addScalar(day.flash * 0.3); }
  { const v = P.uPL.value, l = (v.x + v.y + v.z) / 3; v.lerp((palette.n ||= new THREE.Vector3()).set(l * 1.06, l * 0.995, l * 0.945), 0.62 * (day.close || 0)); }
  P.uPS.value.lerp((palette.s ||= new THREE.Vector3()).copy(P.uPL.value).multiplyScalar(0.62).add(palette.k ||= new THREE.Vector3(-0.02, 0.0, 0.09)), 0.62 * (day.close || 0) * (1 - 0.5 * s)); // near the wall the eye settles into its shade
  U.uSunCol.value.copy(P.uPL.value).multiplyScalar(1.15); U.uAmb.value.copy(P.uPS.value).multiplyScalar(0.95); U.uHorizon.value.copy(P.uP2.value);
}

export const TOON = /* glsl */`
uniform vec3 uP0,uP1,uP2,uPL,uPS,uPH,uPC0,uPC1,uPC2,uPG; uniform sampler2D uRockC,uRockD; uniform highp sampler2DShadow uLs; uniform mat4 uLm; uniform float uLocal;
float local(vec3 p){ vec4 c=uLm*vec4(p,1.); vec3 q=c.xyz/c.w; vec2 e=min(q.xy,1.-q.xy); float in1=smoothstep(.0,.06,min(e.x,e.y)); if(uLocal<.5||in1<=0.||q.z>1.) return 1.; return mix(1.,texture(uLs,vec3(q.xy,q.z-.0002)),in1); }
float shine(vec3 p,vec3 n){ return landShade(p+n*3.+vec3(0.,2.,9.))*mix(1.,cloudShade(p),.6)*local(p+n*.03); }
/** colour laid in two washes: one for the light, one for the shade, with a brushed edge between */
vec3 wash(vec3 b,vec3 n,float sh,float br,float soft){ float nl=dot(n,uSunDir); float lit=smoothstep(-soft,soft,nl-.08+(br-.5)*.34)*smoothstep(.30,.62,sh+(br-.5)*.22); vec3 sd=uPS*mix(.80,1.16,n.y*.5+.5); return b*mix(sd,uPL*(1.+.10*smoothstep(.55,.9,nl+(br-.5)*.3)),lit)*(.90+.16*smoothstep(-.5,.8,dot(n,vec3(-.42,.72,.55)))); }
vec3 skyP(vec3 d){ float e=max(d.y,0.); vec3 c=mix(uP2,uP1,smoothstep(.0,.26,e)); c=mix(c,uP0,smoothstep(.12,.82,e)); float mu=max(dot(d,uSunTrue),0.); return c+uPG*(pow(mu,7.)*.16+pow(mu,60.)*.22)*(1.-uStorm*.8); }
/** ridges step back into blue, one sheet of paper behind another */
vec3 veil(vec3 c,float D,vec3 rd){ float k=1.-exp(-pow(max(D-300.,0.)/9500.,1.25)); vec3 h=mix(uPH,mix(uPH,uP2,.75),smoothstep(5000.,24000.,D)); h+=uPG*pow(max(dot(rd,uSunTrue),0.),5.)*.14*(1.-uStorm); return mix(c,h,k*.93); }
float dab(vec2 u){ return texture(uRockC,u).r*.6+texture(uRockC,u*2.7+.3).r*.4; }
vec3 granite(vec3 p,vec3 n,float D,vec4 rk,vec4 st,out float br){
  vec3 a=abs(n); vec2 u=a.y>.62?p.xz:a.x>.75?p.zy:p.xy; float up=smoothstep(.55,.85,n.y); float nr=1.-smoothstep(10.,40.,D),md=1.-smoothstep(120.,900.,D);
  float big=dab(u/vec2(61.,83.)+.1),mid=dab(u/vec2(11.,17.)+.4),sm=dab(u/vec2(2.3,3.1)); br=mix(mix(mid,big,.4),sm,.35*nr+.1); vec4 pl=mix(texture(uRockD,u/vec2(71.,117.)),texture(uRockD,u/4.7),nr);
  float f=big*.55+mid*.45; vec3 c=mix(vec3(.64,.61,.63),vec3(.76,.725,.69),smoothstep(.42,.48,f)); c=mix(c,vec3(.87,.84,.78),smoothstep(.57,.61,f+(sm-.5)*.12)); // three greys, warm on cool
  c=mix(c,vec3(.88,.75,.65),st.g*.42*smoothstep(.40,.52,mid)); c=mix(c,vec3(.55,.52,.62),smoothstep(.25,.55,st.r+(mid-.5)*.4)*.62*(1.-up)); c=mix(c,vec3(.88,.84,.76),st.b*.6);
  float moss=smoothstep(.80,.85,st.a*.42+mid*.55+up*.22); c=mix(c,mix(vec3(.40,.47,.27),vec3(.55,.62,.33),step(.5,sm)),moss*mix(.20,.50,up)*(.4+.6*md)); c=mix(c,mix(vec3(.70,.70,.60),vec3(.78,.76,.68),smoothstep(.45,.55,sm)),up*.6);
  float h=pl.z*1.6; c*=.95+.05*step(.30,h)+.05*step(.44,h)+.04*step(.56,h); // facets, each a flat tone
  float st1=texture(uRockC,u/vec2(3.4,9.)+.2).b; c*=mix(1.,.965+.06*smoothstep(.40,.62,st1),nr+.2*md); // the brush runs down the fall line
  float line=smoothstep(.20,.10,pl.w)*nr*.55; c=mix(c,vec3(.33,.26,.30),line); c=mix(c,vec3(.23,.17,.22),smoothstep(.12,.55,rk.z)*.85); c=mix(c,c*1.14+.02,smoothstep(.70,.82,pl.w)*nr*.7);
  c=mix(c,vec3(.97,.97,.98),smoothstep(.15,.6,rk.y)*.85); float tint=textureLod(uRockC,u/vec2(9.,13.)+.7,3.).r; c*=mix(vec3(1.),mix(vec3(.93,.93,1.02),vec3(1.04,.97,.91),smoothstep(.44,.56,tint)),nr*.9+md*.3); return pow(c,vec3(mix(1.5,1.7,nr)))*mix(1.05,.94,nr)*mix(vec3(.80,.78,.90),vec3(1.),smoothstep(.35,.85,rk.x)); }
`;
const VERT = (pars = '', pre = '', post = '') => `out vec3 vW,vN,vO; ${pars}
#include <common>
#include <skinning_pars_vertex>
void main(){ vec3 objectNormal=normal; vec3 transformed=position; ${pre}
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec4 q=vec4(transformed,1.); vec3 qn=objectNormal;
#ifdef USE_INSTANCING
q=instanceMatrix*q; qn=mat3(instanceMatrix)*qn;
#endif
vec4 w=modelMatrix*q; vW=w.xyz; vN=normalize(mat3(modelMatrix)*qn); vO=position; ${post} gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FRAG = (pars, body) => `${COMMON}\n${TOON}\nin vec3 vW,vN,vO; layout(location=0) out vec4 o; ${pars}\nvoid main(){ vec3 rd=vW-uCam; float D=length(rd); rd/=max(D,1e-4); vec3 n=normalize(vN); ${body} }`;
export const toon = (vs, fs, u = {}, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, ...P, ...u }, vertexShader: VERT(...vs), fragmentShader: FRAG(...fs), ...o });

import { STAIN, rockDetail, rockHole } from './rock.js';
const STAINS = STAIN.replace(/uniform sampler2D uRockA,uRockB,uRockC,uRockD;/, 'uniform sampler2D uRockA,uRockB;');
const rock = (hole) => toon(['in vec4 aRk; out vec4 vRk;', '', 'vRk=aRk;'], [`in vec4 vRk; uniform vec4 uHoleBox; uniform float uDetail; ${STAINS}`, `${hole ? 'if(vW.x>uHoleBox.x&&vW.x<uHoleBox.y&&vW.y>uHoleBox.z&&vW.y<uHoleBox.w&&h12(gl_FragCoord.xy)<uDetail) discard;' : 'if(uDetail<.999&&h12(gl_FragCoord.xy)>=uDetail) discard;'}
  vec3 sp=abs(n.y)>.88?vec3(vW.x+vW.z*.31,470.+vW.z*1.9+vW.x*.2,vW.y):vW; vec4 st=stains(sp); float br; vec3 c=granite(vW,n,D,vRk,st,br);
  float far=smoothstep(14.,64.,D); vec4 F=texture(uRockD,vW.xy/vec2(71.,117.)),G=texture(uRockD,vW.xy/4.7); vec3 m=normalize(n+vec3((mix(G.xy,F.xy,far)-.5)*mix(1.3,.7,far),0.)*(1.-smoothstep(.6,.9,n.y)));
  c=wash(c,m,shine(vW,n),br,mix(.07,.26,far)); float wet=saturate(uWet*smoothstep(.3,.7,st.r+uWet*.3)); c=mix(c,c*.72+uPS*.10,wet*.6); o=vec4(veil(c,D,rd),0.);`], { uDetail: rockDetail, uHoleBox: rockHole });
const make = {
  rockF: () => rock(true), rockW: () => rock(false),
  talus: () => toon(['out vec3 vC;', '', 'vC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif\n'], ['in vec3 vC;', 'float br; vec3 c=granite(vW,n,D+12.,vec4(1.,0.,0.,0.),vec4(.15,.35,0.,.45),br)*(.75+.25*vC.r); c*=mix(.72,1.,smoothstep(-.6,.3,vO.y)); c=mix(c,vec3(.47,.58,.28),smoothstep(.55,.8,n.y)*smoothstep(.42,.55,br)*.75); o=vec4(veil(wash(c,n,shine(vW,n),br,.05),D,rd),0.);']),
  tree: () => toon(['out vec3 vC; out float vH; uniform float uTime;', 'transformed.xz+=vec2(sin(uTime*1.3+position.y*3.),cos(uTime*1.1+position.y*2.))*.007*position.y*position.y;', 'vC=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\nvC=instanceColor;\n#endif\nvH=position.y;'], ['in vec3 vC; in float vH;', `float k=fract(vC.r*7.31+vC.g*3.7),br=dab(vW.xy/3.1+vW.zx/4.3); vec3 g0=mix(vec3(.115,.27,.16),vec3(.20,.36,.13),k),g1=mix(vec3(.27,.48,.19),vec3(.46,.62,.20),k); float t=vH*.55+n.y*.35+(br-.5)*.5; vec3 c=mix(g0,g1,smoothstep(.28,.36,t)); c=mix(c,mix(g1,vec3(.74,.80,.34),.55),smoothstep(.66,.72,t)); if(length(vO.xz)<.018&&vH<.5) c=vec3(.36,.24,.18); o=vec4(veil(wash(c,normalize(n+vec3(0.,.35,0.)),shine(vW+vec3(0.,5.,0.),n),br,.12),D,rd),0.);`], {}, { side: THREE.DoubleSide }),
  flat: (m) => { const c = m.color || new THREE.Color(1, 1, 1); return toon([], ['uniform vec3 uCol,uEmi; uniform float uShine;', 'float br=dab(vO.xy*9.); vec3 c=wash(uCol,n,shine(vW,n),br*.4+.3,.05); vec3 h=normalize(uSunDir-rd); c+=uPL*uShine*smoothstep(.90,.93,dot(n,h)); c+=uEmi; o=vec4(veil(c,D,rd),0.);'], { uCol: { value: c }, uEmi: { value: new THREE.Color(0, 0, 0) }, uShine: { value: m.metalness > 0.5 || m.roughness < 0.5 ? 0.6 : 0 } }, { side: m.side }); },
};
/** the same ground, painted: meadows, clumped forest, pale domes, blue ridges */
const GROUND = `${COMMON}\n${TOON}
in vec3 vW; in vec2 vU; layout(location=0) out vec4 o; uniform sampler2D uN,uC,uV,uHole; uniform vec4 uL; uniform vec3 uIn;
void main(){ if(uL.w>.5){ vec2 q=abs(vW.xz-uIn.xy)/uIn.z; if(max(q.x,q.y)<.493) discard; } vec3 n=normalize(texture(uN,vU).xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.)); if(uL.w<.5&&n.y<.56){ vec2 hq=texture(uHole,vec2((vW.x+320.5)/980.,(vW.y+120.5)/718.)).rg; if(hq.r>.5&&abs(hq.g*680.-260.-vW.z)<8.5) discard; }
 vec3 rd=vW-uCam; float D=length(rd); rd/=D; vec3 ph=texture(uC,vU).rgb; float veg=texture(uV,vU).r,steep=smoothstep(.82,.55,n.y); float w1=dab(vW.xz/410.),w2=dab(vW.xz/97.),w3=dab(vW.xz/23.); float nm=1.-smoothstep(500.,2600.,D);
 vec2 fl=abs(n.x)>abs(n.z)?vW.zy:vW.xy; float s1=textureLod(uRockC,fl/vec2(640.,1300.),3.).b,s2=textureLod(uRockC,fl/vec2(210.,420.)+.4,3.).b; float f=mix(w1,s1,steep)*.6+mix(w2,s2,steep)*.4;
 vec3 r=mix(vec3(.58,.55,.60),vec3(.73,.69,.66),smoothstep(.42,.48,f)); r=mix(r,vec3(.86,.82,.75),smoothstep(.55,.60,f)); r=mix(r,vec3(.50,.45,.55),smoothstep(.60,.66,s1*.6+s2*.4)*steep*.6);
 vec4 k1=texture(uRockD,fl/vec2(92.,140.)); r*=.93+.07*step(.32,k1.z*1.6)+.06*step(.5,k1.z*1.6);
 float cr=smoothstep(.40,.56,vn(vW.xz/7.+vW.y*.05)*.6+vn(vW.xz/17.)*.4); vec3 fo=mix(vec3(.125,.27,.18),vec3(.22,.41,.19),mix(.5,cr,exp(-D/3500.))); fo=mix(fo,vec3(.42,.58,.24),smoothstep(.52,.60,w1*.5+w2*.5)*.55); vec3 me=mix(vec3(.46,.62,.25),vec3(.68,.76,.36),smoothstep(.46,.54,w2*.6+w3*.4)); /* open ground turns to grass wherever soil can lie */
 float vg=smoothstep(.26,.40,veg*1.1-steep*.5+(w2-.5)*.5),gr=(1.-smoothstep(.06,.26,steep))*smoothstep(.44,.54,w1*.45+w2*.35+w3*.2+veg*.5)*smoothstep(700.,250.,vW.y); r=pow(r,vec3(1.6))*1.06; me=pow(me,vec3(1.45)); fo=pow(fo,vec3(1.18)); vec3 c=mix(mix(r,me,gr*.85),fo,vg);
 vec3 m=normalize(n+vec3((k1.xy-.5)*1.6,0.).xzy*steep*(1.-vg)); vec2 tb=vec2(vn(vW.xz/7.+vec2(.4,0.))-vn(vW.xz/7.),vn(vW.xz/7.+vec2(0.,.4))-vn(vW.xz/7.)); m.xz-=tb*1.8*vg*exp(-D/2200.); m=normalize(m); float sh=landShade(vW+n*8.)*mix(1.,cloudShade(vW),.75);
 vec3 col=wash(c,m,sh,mix(w2,w3,.4*nm),.10); float wet=uL.w<2.5?smoothstep(.022,.010,dot(ph*ph*.6,vec3(.33)))*step(veg,.12)*smoothstep(.985,.998,n.y):0.; vec3 wa=mix(skyP(normalize(reflect(rd,vec3(0.,1.,0.)))),vec3(.16,.42,.55),.45); wa+=.22*step(.80,vn(vW.xz*vec2(.12,.5)+uTime*.3)); col=mix(col,wa*mix(uPS,uPL,sh),wet);
 o=vec4(veil(col,D,rd),0.); }`;

const DOME = `${COMMON}\n${TOON}
in vec3 vD; layout(location=0) out vec4 o; uniform sampler2D uPan,uPanB; uniform float uPanK;
void main(){ vec3 d=normalize(vD); vec3 c=skyP(d); float e=asin(clamp(d.y,-1.,1.)); vec2 u=vec2(atan(d.z,d.x)/(2.*PI)+.5+uTime*.00022,pow(max(e,0.)/(PI*.5),.6)); vec2 dx=vec2(.0006,0.),dy=vec2(0.,.0015); vec4 k=mix(textureLod(uPan,u,0.),textureLod(uPanB,u,0.),uPanK);
 if(uNight>.02){ vec2 g=vec2(u.x*220.,e*70.),i=floor(g); float s=h12(i+3.); vec2 f=fract(g)-.25-.5*h22(i); c+=vec3(1.,.97,.85)*step(.90,s)*smoothstep(.16,.03,length(f)*(1.6-s))*uNight*(.55+.45*sin(uTime*(1.+s*3.)+s*90.))*(1.-k.g); float m=dot(d,uSunDir); c=mix(c,vec3(1.,.97,.86),smoothstep(.99935,.99945,m)*uNight); }
 float sun=dot(d,uSunTrue); c=mix(c,vec3(1.,.985,.90),smoothstep(.99905,.99925,sun)*(1.-uNight)*(1.-uStorm)*smoothstep(-.02,.01,d.y)*.95);
 vec3 cl=mix(uPC2,uPC1,smoothstep(.30,.46,k.r)); cl=mix(cl,uPC0,smoothstep(.52,.66,k.r)); cl+=uPG*k.b*pow(max(sun,0.),3.)*.35; cl=mix(cl,uP2,.55*exp(-max(e,0.)*11.)); c=mix(c,cl,k.g); o=vec4(c,0.); }`;
/** heaps of cumulus, puff over puff, painted once into a strip of sky: light in red, cover in green, bright rims in blue */
const CLOUDS = `uniform float uSeed,uCov; uniform vec2 uSunA; float hh(float a,float b){ return h12(vec2(a*1.37+uSeed,b*3.11+uSeed*.7)); }
float bil(vec2 p){ return 1.-texture(uVol,vec3(p,uSeed*.13)).g; }
void main(){ float a=vUv.x*2.*PI-PI,e=pow(max(vUv.y,1e-4),1./.6)*PI*.5; float L=.5,A=0.,R=0.; const int N=26; int n=int(mix(9.,26.,saturate(uCov*1.35)));
 for(int c=0;c<N;c++){ if(c>=n) break; float fc=float(c),far=1.-fc/float(N); float eb=mix(.34,.015,pow(far,.45))*(.75+.5*hh(fc,2.)),ac=hh(fc,1.)*2.*PI-PI; float w=mix(.40,.20,far)*(.5+.9*hh(fc,3.)),h=w*mix(.42,.95,hh(fc,4.))*mix(.8,1.,far); if(hh(fc,5.)>.72&&far>.35){ h*=1.5; w*=.9; }
  float x=a-ac; x-=2.*PI*floor(x/(2.*PI)+.5); float X=x*max(cos(e),.3)/h,Y=(e-eb)/h,W=w/h; if(abs(X)>W*1.25+.3||Y<-.12||Y>1.45) continue; vec2 nz=(vec2(bil(vec2(X,Y)*.55+fc*.37),bil(vec2(X,Y)*.55+fc*.37+.5))-.45); float fine=bil(vec2(X,Y)*1.7+fc*.21)-.45;
  float la=uSunA.x-ac; vec3 Ld=normalize(vec3(sin(la)*.85,.55+uSunA.y*.5,.30+.35*cos(la)));
  for(int j=0;j<20;j++){ float fj=float(j),t=fj/19.; float px=(hh(fc*31.+fj,6.)*2.-1.)*.92,T=pow(max(0.,1.-abs(px)),.62); float py=mix(.92,.06,t)*T*(.75+.4*hh(fc*31.+fj,7.)),r=mix(.15,.34,T*hh(fc*31.+fj,8.)+.25*t)*(.8+.35*t); vec2 q=(vec2(X-px*W,Y-py)+nz*.22*r*2.2+vec2(fine)*.05)/r; float d=length(q); if(d>1.1) continue; float al=smoothstep(1.03,.95,d)*smoothstep(-.07,.0,Y+nz.x*.05); vec3 nn=vec3(q,sqrt(max(0.,1.-d*d))); float l=dot(normalize(nn+vec3(nz*.7,0.)),Ld)*.5+.5; l=l*.78+.22*saturate(Y*1.1)+(fine)*.22; l-=.20*smoothstep(.18,-.02,Y); L=mix(L,saturate(l),al); A=mix(A,1.,al); R=mix(R,smoothstep(.72,.98,d)*step(.0,q.y),al); } }
 // a few long strokes of high, thin cloud
 float ci=smoothstep(.60,.80,texture(uVol,vec3(a*.55+e*.4,e*2.6,uSeed*.3)).r)*smoothstep(.30,.75,e)*.55; if(A<.5){ L=mix(L,.75,ci); A=max(A,ci*(1.-A)); } o=vec4(L,A,R,1.); }`;

const PAPER = `uniform sampler2D uC,uB,uDp; uniform vec2 uPx; uniform float uInk,uGlow,uVig,uFade,uWhite,uTunnel,uAsp,uBlurK;
void main(){ vec2 q=(vUv-.5)*vec2(uAsp,1.); float r=length(q)/length(vec2(uAsp,1.)*.5); vec3 c=ok3(texture(uC,vUv).rgb,vec3(.5)); if(uBlurK>.01){ vec3 a=c; for(int i=1;i<6;i++) a+=texture(uC,mix(vUv,vec2(.5),float(i)*.02*uBlurK*r)).rgb; c=a/6.; }
 if(uInk>0.){ float d=texture(uDp,vUv).r,k=1.-d; if(k>2e-6){ // flat ground has no edge: depth on a plane is a straight line across the screen
  float z=.12/k; float w=uInk*(1.-smoothstep(24.,140.,z)); if(w>.01){ vec2 p=uPx*uInk; float a=texture(uDp,vUv+vec2(p.x,0.)).r+texture(uDp,vUv-vec2(p.x,0.)).r-2.*d,b=texture(uDp,vUv+vec2(0.,p.y)).r+texture(uDp,vUv-vec2(0.,p.y)).r-2.*d,g=texture(uDp,vUv+p).r+texture(uDp,vUv-p).r-2.*d; float e=max(max(abs(a),abs(b)),abs(g)*.8)/k; c*=mix(vec3(1.),vec3(.36,.25,.30),smoothstep(.030,.085,e)*.80*saturate(w)); } } }
 c+=ok3(texture(uB,vUv).rgb,vec3(0.))*uGlow; c*=mix(1.,smoothstep(1.7,.35,r),.22*uVig); c*=1.-uTunnel*smoothstep(.35,1.05,r)*.8; float l=dot(c,vec3(.25,.6,.15)); c=max(mix(vec3(l),c,1.16-uTunnel*.35),0.); { vec3 k=min(c,1.); c+=(k*k*(3.-2.*k)-k)*.16; } c=c/(1.+max(max(c.r,max(c.g,c.b))-.92,0.)); c=saturate(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
 float g=h12(floor(gl_FragCoord.xy*.5))*.5+h12(gl_FragCoord.xy)*.5; c+=(g-.5)*.012; c=mix(c,vec3(.99,.98,.95),uWhite); o=vec4(c*uFade,1.); }`;

/** Puts the painted materials on, and takes them off again. */
export class Painter {
  constructor(engine) { this.e = engine; this.on = false; this.m = new WeakMap(); this.k = 0; }
  /** a painted partner for one of the real materials, or nothing for things that already float in the light */
  partner(m) {
    let t = this.m.get(m); if (t !== undefined) return t; const k = m.userData.paint ? m.userData.paint : m.isShaderMaterial ? null : m.customProgramCacheKey?.();
    if (typeof k === 'function') t = k(m); else if (k === 'ground') t = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...m.uniforms, ...P }, vertexShader: m.vertexShader, fragmentShader: GROUND }); else if (k === 'dome') t = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...P }, vertexShader: m.vertexShader, fragmentShader: DOME });
    else if (k && make[k]) t = make[k](m); else t = m.isShaderMaterial ? null : make.flat(m); this.m.set(m, t || null); return t;
  }
  dressAll() { this.e.scene.traverse((o) => { o.userData.onPaint?.(); if (o.userData.look) o.visible = o.userData.look === 'painted'; const m = o.material; if (!m || Array.isArray(m) || o.userData.real) return; const t = this.partner(m); if (t) { o.userData.real = m; o.material = t; } if (o.userData.paintGeo && !o.userData.realGeo) { o.userData.realGeo = o.geometry; o.geometry = o.userData.paintGeo; } }); }
  strip() { this.e.scene.traverse((o) => { if (o.userData.look) o.visible = o.userData.look === 'real'; if (o.userData.real) { o.material = o.userData.real; o.userData.real = null; } if (o.userData.realGeo) { o.geometry = o.userData.realGeo; o.userData.realGeo = null; } }); }
  set(on) { if (on === this.on) return; this.on = on; if (on) { this.env = this.e.scene.environment; this.stamp = null; this.dressAll(); this.sky(true); } else { this.strip(); } }
  /** repaints the clouds when the weather or the sun has moved on, and lets one strip melt into the next */
  sky(now) {
    const d = this.e.day, st = `${Math.round(d.cover * 5)},${Math.round(d.storm * 3)},${Math.round((d.el ?? 0) * 3)}`; if (this.job !== undefined && !now) { this.strip8(this.job++); if (this.job > 15) { this.job = undefined; P.uPanB.value = this.pan[this.k].texture; P.uPanK.value = 0; } return; } this.job = undefined; if (P.uPanK.value < 1 && !now) { P.uPanK.value = Math.min(1, P.uPanK.value + (this.e.dt || 0.016) * 0.25); return; } if (st === this.stamp && !now) return; const first = !this.pan || now; this.stamp = st; const w = this.e.q.id === 'light' ? 1024 : 2048; this.pan ||= [0, 1].map(() => rt(w, w / 2, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping }));
    this.mCl ||= pass(CLOUDS, { uSeed: { value: 3 }, uCov: { value: 0.4 }, uSunA: { value: new THREE.Vector2() } }); const u = this.mCl.uniforms, s = U.uSunTrue.value; u.uCov.value = Math.min(1, d.cover + d.storm * 0.6); u.uSunA.value.set(Math.atan2(s.z, s.x), Math.max(0, s.y)); this.k ^= 1; if (first) { this.strip8(-1); P.uPan.value = P.uPanB.value = this.pan[this.k].texture; P.uPanK.value = 1; } else { P.uPan.value = P.uPanB.value = this.pan[this.k ^ 1].texture; P.uPanK.value = 1; this.job = 0; }
  }
  /** one slice of the new sky, or all of it */
  strip8(i) { const t = this.pan[this.k], w = t.width; if (i < 0) { t.viewport.set(0, 0, w, w / 2); t.scissorTest = false; } else { t.viewport.set(0, 0, w, w / 2); t.scissor.set((i * w) / 16, 0, w / 16, w / 2); t.scissorTest = true; } draw(this.e.r, this.mCl, t); t.scissorTest = false; }
  frame(dt) { palette(this.e.day); this.sky(false); this.dressAll(); void dt; }
}
export const paperPass = () => pass(PAPER, { uC: { value: null }, uB: { value: null }, uDp: { value: null }, uPx: { value: new THREE.Vector2() }, uInk: { value: 1 }, uGlow: { value: 0 }, uVig: { value: 1 }, uFade: { value: 1 }, uWhite: { value: 0 }, uTunnel: { value: 0 }, uAsp: { value: 1 }, uBlurK: { value: 0 } });
