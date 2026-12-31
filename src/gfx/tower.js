import * as THREE from 'three';
import { U, patch } from './common.js';
import { P, toon } from './paint.js';
import { rockDetail, rockHole } from './rock.js';
/** how far back the hole for the close-up reaches into the plain tower */
export const holeZ = { value: 0 };
// One skin for the whole tower: green glass in rubber joints, brushed metal, gold, stone. aT holds where on the face (metres along, metres above the
// foot of its box), what it is made of and a tint; aC how much chalk hands have left.
const SKIN = `
float tR,tM,tAO; vec3 tN,tE;
float ln(float x,float w){ float f=fwidth(x); float d=abs(fract(x+.5)-.5); return mix(smoothstep(w+f,max(w-f,0.),d)*min(1.,(w*2.+f*.5)/max(f,1e-4)),w*2.,smoothstep(.25,.6,f)); }
vec3 towerSkin(vec4 T,float chalk,vec3 w,vec3 n){ float k=floor(T.z+.5),D=length(w-uCam); tN=n; tR=.45; tM=0.; tAO=1.; tE=vec3(0.); vec3 c; vec3 up=vec3(0.,1.,0.),tx=normalize(cross(up,n)+vec3(1e-4,0.,0.)); float g1=texture(uVol,w/3.7).r,g2=texture(uVol,w/.61).g; float box=floor((w.y-121.)/33.6);
  if(k<.5||abs(k-2.)<.5||abs(k-7.)<.5){ // the curtain wall
    vec2 q=vec2(T.x/1.5,T.y/4.2),id=floor(q); float fy=fract(q.y),h=h12(id+box*13.),h2=h12(id*1.3+7.+box*5.),h3=h12(vec2(floor(q.x/4.),id.y)+box*3.); float near=1.-smoothstep(.25,.7,max(fwidth(q.y),fwidth(q.x))); h=mix(.5,h,near); h2=mix(.5,h2,near); float jade=k>6.5?1.:k<.5?mix(.30,smoothstep(.69,.70,fy)*smoothstep(.995,.985,fy),near):0.;
    vec3 gl=mix(vec3(.060,.135,.125),vec3(.085,.175,.155),h2*.6+.4*g1); gl=mix(gl,vec3(.21,.255,.235),step(.80,h)*.55); c=mix(gl,vec3(.165,.285,.255)*(.88+.24*g1),jade); tM=mix(.62,.30,jade); tR=mix(.075+.05*g1,.26+.12*g2,jade);
    float dirt=smoothstep(.45,.75,texture(uVol,vec3(w.x/2.1+w.z/2.1,w.y/23.,.4)).r); c*=1.-.18*dirt; tR+=.10*dirt; // rain leaves its runs
    vec2 t=(h22(id+box)-.5)*vec2(.016,.020)*(1.-jade*.6)*(1.-smoothstep(250.,1500.,D)*.7); tN=normalize(n+tx*t.x+up*t.y); // no two panes hang quite alike
    if(k<.5){ float fin=ln(q.x,.028),bd=max(ln(q.y,.020),ln(q.y-.69,.008)*.6); float m=saturate(max(fin,bd)); c=mix(c,vec3(.52,.55,.545),m*.75); tM=mix(tM,.85,m); tR=mix(tR,.38,m); }
    float on=step(.62-.16*step(.5,h3),h3*.45+h*.55)*step(h2,.93); on=mix(.30,on,near); vec3 lc=h3<.4?vec3(1.,.74,.45):h3<.8?vec3(1.,.90,.74):vec3(.80,.92,1.); tE=lc*on*(1.-jade)*uLit*(.30+.35*h2)*(1.-.5*smoothstep(.5,.0,fy)); if(k>1.5&&k<2.5){ float bl=smoothstep(.62,.60,fy); tE*=.7+.3*bl; }
  } else if(k<1.5){ float br=texture(uVol,vec3(w.x*9.+w.z*9.,w.y*.9,T.w)).r; c=mix(vec3(.60,.62,.62),vec3(.40,.42,.43),T.w)*(.86+.28*br); tM=.92; tR=.30+.18*g2; }
  else if(k<3.5){ c=vec3(.86,.60,.22)*(.80+.35*g1); tM=1.; tR=.22+.16*g2; }
  else if(k<4.5){ vec2 u=abs(n.y)>.5?w.xz:w.xy; vec2 t=abs(fract(u/.9)-.5); float jt=smoothstep(.485,.497,max(t.x,t.y))*(1.-smoothstep(8.,40.,D)); c=vec3(.36,.355,.34)*(.75+.5*g1)*(.92+.16*h12(floor(u/.9))); c=mix(c,vec3(.10),jt*.7); tR=.72; }
  else if(k<5.5){ c=vec3(.030,.032,.035)*(.7+.6*g1); tR=.62; tAO=.55; }
  else if(k<6.5){ c=vec3(.27,.275,.27)*(.75+.5*g1); if(T.w>.5){ float lv=smoothstep(.2,.8,abs(fract(w.y*7.)-.5)*2.); c=mix(vec3(.045),vec3(.30,.31,.31),lv); } tR=.7; tAO=.62; tE=vec3(1.,.80,.52)*(.02+.30*uLit)*(1.-T.w*.5); }
  else { c=vec3(.66,.675,.66)*(.88+.2*g1); float dirt=smoothstep(.5,.8,texture(uVol,vec3(w.x/1.3,w.y/9.,w.z/1.3)).r); c*=1.-.25*dirt; tM=.25; tR=.36+.2*dirt; }
  c=mix(c,vec3(.86,.87,.88),saturate(chalk*smoothstep(.25,.75,g2*.7+g1*.5)*1.3)); tR=mix(tR,.85,saturate(chalk)); tM*=1.-saturate(chalk*1.2);
  // at night the tower wears the colour of the day, thrown up from the foot of every box
  if(uLit>.01){ float yw=w.y+.12,yb=yw>449.?-1.:yw<113.?yw-86.:yw<389.8?mod(yw-121.,33.6):yw<412.?yw-389.8:yw<430.?yw-412.:yw-430.; float wash=yb>=0.?exp(-yb/9.)*(1.-smoothstep(18.,30.,yb)):0.; tE+=c*uTowCol*wash*uLit*2.6*(k>4.5&&k<6.5?.2:k>3.5&&k<4.5?.3:1.); if(w.y>449.) tE+=c*(uTowCol*.8+.06)*uLit*(.17+.10*exp(-mod(w.y-449.,11.)/3.)); }
  return c; }
`;
const HOLE = 'if(vW.x>uHoleBox.x&&vW.x<uHoleBox.y&&vW.y>uHoleBox.z&&vW.y<uHoleBox.w&&vW.z>uHoleZ&&h12(gl_FragCoord.xy)<uDetail) discard;';
/** far: the plain tower, with a hole where the close-up stands. Otherwise the close-up itself. */
export function towerMaterial(far) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 1, specularIntensity: 1, side: THREE.DoubleSide }), un = { uHoleBox: rockHole, uDetail: rockDetail, uHoleZ: holeZ }, clip = far ? HOLE : 'if(uDetail<.999&&h12(gl_FragCoord.xy)>=uDetail) discard;';
  patch(m, { key: far ? 'towerF' : 'towerW', uniforms: un, shadeOffset: '+vNW*1.2', vertPars: 'attribute vec4 aT; attribute float aC; varying vec4 vT; varying float vC;', vert: 'vT=aT; vC=aC;', fragPars: `varying vec4 vT; varying float vC; uniform vec4 uHoleBox; uniform float uDetail,uHoleZ;\n${SKIN}`,
    albedo: `${clip}\n{ vec3 gn=normalize(vNW); if(dot(gn,uCam-vW)<0.) gn=-gn; diffuseColor.rgb=towerSkin(vT,vC,vW,gn); }`, rough: 'roughnessFactor=clamp(tR+uWet*-.15,.05,1.);', normal: 'metalnessFactor=tM; normal=normalize((viewMatrix*vec4(tN,0.)).xyz);', emissive: 'totalEmissiveRadiance+=tE;', ao: 'reflectedLight.indirectDiffuse*=tAO; reflectedLight.indirectSpecular*=tAO; reflectedLight.directDiffuse*=mix(1.,tAO,.5);' });
  m.userData.paint = () => toon(['in vec4 aT; in float aC; out vec4 vT; out float vC;', '', 'vT=aT; vC=aC;'], [`in vec4 vT; in float vC; uniform vec4 uHoleBox; uniform float uDetail,uHoleZ;\n${SKIN}`, `${clip} if(dot(n,rd)>0.) n=-n; vec3 c=towerSkin(vT,vC,vW,n); float k=floor(vT.z+.5); bool gl=k<.5||abs(k-2.)<.5; float br=dab(vW.xy/vec2(9.,13.)+vW.z*.07); c=k<.5||k>6.5&&k<7.5||gl?c*2.1+vec3(.02,.05,.05):c; c=wash(c,n,shine(vW,n),br,.05)*mix(.7,1.,tAO);
    if(gl||k>6.5&&k<7.5){ vec3 r=reflect(rd,tN); vec3 s=skyP(vec3(r.x,abs(r.y),r.z)); s=mix(s,uPC0,smoothstep(.52,.56,dab(r.xy*.35+r.z*.2+vW.xy*.004))*.55*(1.-uNight)); float f=gl?.46:.20; c=mix(c,s*vec3(.72,.98,.94),f); float gleam=smoothstep(.02,.0,abs(fract((vW.x*.7+vW.y*.45)/7.3)-.5)-.035)*(1.-smoothstep(60.,220.,D)); c+=uPL*gleam*.10; }
    if(k>.5&&k<1.5||k>2.5&&k<3.5){ vec3 h=normalize(uSunDir-rd); c+=uPL*smoothstep(.90,.94,dot(n,h))*.35; } c*=1.-.45*uLit; o=vec4(veil(c,D,rd)+tE*mix(.75,vW.y>449.?2.6:1.15,uLit),0.);`], un, { side: THREE.DoubleSide });
  return m;
}
void U; void P;
