import * as THREE from 'three';
import { U, pass, draw, patch } from './common.js';

// Half Dome is granodiorite: pale feldspar and grey quartz, peppered with black biotite and hornblende.
// Every texture here is painted on the graphics card while the game loads.
const TILE = /* glsl */`
vec2 pm(vec2 i,float n){ return mod(i,n); }
float pn(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h12(pm(i,n)),h12(pm(i+vec2(1.,0.),n)),f.x),mix(h12(pm(i+vec2(0.,1.),n)),h12(pm(i+1.,n)),f.x),f.y); }
float pf(vec2 u,float n,int o){ float s=0.,a=.5; for(int i=0;i<o;i++){ s+=a*pn(u*n+float(i)*17.3,n); n*=2.; a*=.5; } return s; }
/** x nearest, y second nearest, zw id of the nearest cell */
vec4 pv(vec2 u,vec2 n,float jit){ vec2 p=u*n,i=floor(p),f=fract(p); vec4 r=vec4(9.,9.,0.,0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,n); vec2 o=.5+(h22(c+3.1)-.5)*jit; float d=length(g+o-f); if(d<r.x){ r.y=r.x; r.x=d; r.zw=c; } else if(d<r.y) r.y=d; } return r; }
`;
const NRM = (h, k) => `vec2 e=vec2(1./uRes,0.); float hx=${h}(fract(vUv+e.xy))-${h}(fract(vUv-e.xy)),hy=${h}(fract(vUv+e.yx))-${h}(fract(vUv-e.yx)); vec3 n=normalize(vec3(-hx*${k},-hy*${k},1.));`;

export function paintRock(r, q) {
  const S = q.rockTex, mk = (s = S, srgb) => new THREE.WebGLRenderTarget(s, s, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: q.aniso });
  const R = { uRes: { value: S } };
  const crystal = `${TILE} uniform float uRes;
    vec4 grain(vec2 u,out float kind){ vec2 w=vec2(pn(u*34.,34.),pn(u*34.+9.,34.))-.5; vec4 a=pv(u+w*.006,vec2(76.),.95); float h=h12(a.zw+1.7); kind=h<.50?0.:h<.77?1.:h<.87?2.:3.; vec4 b=pv(u*vec2(1.,1.)+w*.01+.31,vec2(58.,92.),1.); if(h12(b.zw+8.3)>.86&&b.x<.42) kind=3.; return vec4(a.x,a.y-a.x,h,b.x); }
    float height(vec2 u){ float k; vec4 g=grain(u,k); float s=smoothstep(0.,.22,g.y); float hh=(k==0.?.62:k==1.?.40:k==2.?.68:.30)+g.z*.22; hh=mix(.34,hh,s); float pit=smoothstep(.62,.80,pf(u,9.,4)); return hh*.55+pf(u,6.,5)*.9-pit*.35; }`;
  const A = mk(), B = mk(), C = mk(1024), D = mk();
  draw(r, pass(`${crystal} void main(){ ${NRM('height', 'uRes/1024.*5.2')} float k; vec4 g=grain(vUv,k); float ro=k==1.?.42:k==3.?.36:.74; o=vec4(n.xy*.5+.5,height(vUv)*.6,ro+.12*pn(vUv*40.,40.)); }`, R), A);
  draw(r, pass(`${crystal} void main(){ float k; vec4 g=grain(vUv,k); vec3 c=k==0.?mix(vec3(.60,.59,.565),vec3(.74,.725,.69),g.z*2.):k==1.?mix(vec3(.36,.36,.36),vec3(.47,.46,.45),g.z):k==2.?vec3(.66,.55,.46):vec3(.075,.07,.068)+.05*g.z; c*=.84+.32*pf(vUv,12.,4); float ed=smoothstep(0.,.10,g.y); c*=.80+.20*ed; float hh=height(vUv); o=vec4(sqrt(c),smoothstep(.25,.75,hh)); }`, R), B);
  draw(r, pass(`${TILE} void main(){ vec2 u=vUv; float a=pf(u,5.,7); vec2 w=vec2(pf(u+.1,4.,4),pf(u+.6,4.,4))-.5; vec4 v=pv(u+w*.12,vec2(9.,6.),1.),v2=pv(u+w*.1+.4,vec2(23.,15.),1.); float cr=1.-smoothstep(0.,.055,v.y-v.x)*mix(.6,1.,smoothstep(0.,.05,v2.y-v2.x)); float st=0.,am=.5; float n=7.; for(int i=0;i<5;i++){ st+=am*pn(vec2(u.x*n*6.,u.y*n)+float(i)*7.,n*6.); n*=2.; am*=.5; } o=vec4(smoothstep(.22,.78,a),1.-cr,smoothstep(.2,.8,st),h12(v.zw)); }`, R), C);
  // Weathered faces a few metres across: shallow scallops, thin exfoliation edges, hairline joints.
  const med = `${TILE} uniform float uRes;
    float plate(vec2 u,vec2 n,float sd,out float ed){ vec2 w=vec2(pf(u+sd,5.,4),pf(u+sd+.5,5.,4))-.5; vec2 p=(u+w*.16+sd)*n,i=floor(p),f=fract(p); float a=9.,b=9.,ia=0.,ib=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,n); float d=length(g+h22(c+3.1)-f),h=h12(c+sd*7.); if(d<a){ b=a; ib=ia; a=d; ia=h; } else if(d<b){ b=d; ib=h; } } ed=b-a; return ia+(ib-ia)*.5*(1.-smoothstep(0.,.05,ed)); }
    float height(vec2 u){ float e1,e2,e3; float p1=plate(u,vec2(5.,3.),.13,e1),p2=plate(u,vec2(13.,8.),.41,e2),p3=plate(u,vec2(31.,22.),.77,e3); float k=smoothstep(.42,.62,pn(u*4.,4.)); float h=p1*.20*smoothstep(.35,.6,pn(u*3.+1.,3.))+p2*.14*k+p3*.05*k; h+=pf(u,7.,6)*.62; float j=abs(pf(u,3.,5)-.47); h-=.10*(1.-smoothstep(0.,.005,j))*smoothstep(.5,.6,pn(u*5.+2.,5.)); return h; }`;
  draw(r, pass(`${med} void main(){ ${NRM('height', 'uRes/1024.*7.5')} float hh=height(vUv); float bl=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; bl+=height(fract(vUv+vec2(cos(a),sin(a))*.012)); } o=vec4(n.xy*.5+.5,hh*.7,saturate(.5+(hh-bl/8.)*5.)); }`, R), D);
  U.uRockA.value = A.texture; U.uRockB.value = B.texture; U.uRockC.value = C.texture; U.uRockD.value = D.texture;
}

/** How the great face is stained: read off photographs of the real wall, then broken up with noise. */
export const STAIN = /* glsl */`
uniform sampler2D uRockA,uRockB,uRockC,uRockD;
vec4 nt(sampler2D t,vec2 u){ float k=texture(uRockC,u*.137+.31).r*7.; float i=floor(k),f=smoothstep(.25,.75,fract(k)); vec2 a=sin(vec2(3.,7.)*i)*.5,b=sin(vec2(3.,7.)*(i+1.))*.5; vec2 dx=dFdx(u),dy=dFdy(u); return mix(textureGrad(t,u+a,dx,dy),textureGrad(t,u+b,dx,dy),f); }
float band(float x,float c,float w){ return exp(-pow((x-c)/w,2.)); }
vec4 stains(vec3 p){ // r water streak, g iron tan, b fresh rock, a lichen
  float wx=(texture(uRockC,p.xy/210.).r-.5)*9.; float fy=(texture(uRockC,vec2(p.x/9.7,.37)).r-.5)*46.+(texture(uRockC,p.xy/vec2(23.,61.)).r-.5)*14.; /* each trickle dries up at its own height */ float n1=texture(uRockC,vec2((p.x+wx*.4)/118.,(p.y+fy)/760.)).b, n2=texture(uRockC,vec2((p.x+wx*.3)/37.+.2,(p.y+fy)/310.)).b, n3=texture(uRockC,vec2(p.x/11.3+.6,(p.y+fy*.7)/97.)).b, m1=texture(uRockC,p.xy/vec2(263.,341.)+.13).r, m2=nt(uRockC,p.xy/53.).r;
  float rim=590.-abs(p.x-30.)*.22-max(p.x-200.,0.)*.12; float dn=saturate((rim-p.y)/480.);
  float dark=band(p.x,152.,38.)*1.2+band(p.x,58.,18.)*.7+band(p.x,206.,24.)*.75+band(p.x,372.,50.)*.9+band(p.x,470.,46.)*.8+band(p.x,-22.,14.)*.6+.20; float s=n1*.42+n2*.36+n3*.22; float w=smoothstep(.50,.80,s+dark*.30-dn*.20-.05)*(1.-.35*dn);
  float tan=smoothstep(.40,.80,m1*.62+n2*.28+m2*.16+band(p.x,265.,70.)*.20+band(p.x,20.,60.)*.12-.06);
  vec2 q=(p.xy-vec2(92.,238.))/vec2(23.,27.); float fr=smoothstep(1.12,.72,length(q)+(m2-.5)*.55+(n3-.5)*.2);
  float li=smoothstep(.45,.85,m1*.5+m2*.55+dark*.12-.05);
  return vec4(w*(1.-fr*.9),tan*(1.-fr*.8),fr,li*(1.-fr)); }
`;
const ROCK_FRAG = /* glsl */`
${STAIN}
uniform vec3 uNear; varying vec4 vRk; // vRk: baked shade, chalk, crack depth, spare
vec3 rkN; float rkR,rkAO,rkPool; uniform float uRelief,uPool; float rkH(vec2 p,float l){ return saturate((textureLod(uRockD,p/4.7,l).z-.16)*2.6); }
vec4 wild(sampler2D t,vec2 u,float k){ return k>.01?mix(texture(t,u),nt(t,u),k):texture(t,u); }
void rkPlane(vec2 u,float w,float kA,float kD,float kN,inout vec4 A,inout vec4 B,inout vec4 D){ if(w<.02) return; if(kA>.01){ vec2 r=mat2(.8,-.6,.6,.8)*u; A+=w*texture(uRockA,u/.55); B+=w*mix(texture(uRockB,u/.55),texture(uRockB,r/.83),.35);} else { A+=w*vec4(.5,.5,.3,.62); B+=w*vec4(.70,.69,.67,.6);} D+=w*mix(wild(uRockD,u/4.7,kN),texture(uRockD,(mat2(.6,.8,-.8,.6)*u)/13.3+.3),kD); }
`;
const ROCK_ALBEDO = /* glsl */`
{ vec3 gn=normalize(vNW); vec3 w=pow(abs(gn),vec3(5.)); w/=w.x+w.y+w.z; float dist=length(vW-uCam); float kA=1.-smoothstep(8.,24.,dist),kN=uRelief>.5?smoothstep(4.,9.,dist):0.; float kD=smoothstep(14.,60.,dist),fD=1.-smoothstep(70.,300.,dist);
  vec4 A=vec4(0.),B=vec4(0.),D=vec4(0.); vec4 A1=vec4(0.),D1=vec4(0.),t=vec4(0.);
  // relief you can look along: the eye's ray is walked down into the height of the rock, then the sun's ray back out of it
  vec2 pz=vW.xy; float rf=uRelief*(1.-smoothstep(7.,13.,dist))*smoothstep(.45,.75,w.z); if(rf>.5){ const float DEP=.050; vec3 E=(uCam-vW)/dist; float sg=gn.z<0.?-1.:1.; vec2 e=E.xy/max(E.z*sg,.32)*DEP; float l=max(0.,log2(length(dFdx(vW.xy))/4.7*float(textureSize(uRockD,0).x)+1e-6)); float n=floor(min(uRelief,rf+2.)),d=0.,h=1.-rkH(pz,l),ph=h,pd=0.; for(float i=0.;i<n;i++){ if(d>=h) break; pd=d; ph=h; d+=1./n; h=1.-rkH(vW.xy-e*d,l); } float k=saturate((ph-pd)/max((ph-pd)-(h-d),1e-4)); d=mix(pd,d,k); float fk=saturate(rf/uRelief); pz=vW.xy-e*d*fk;
    float sz=uSunDir.z*sg; if(gSun>.02&&sz>.02){ vec2 s=uSunDir.xy/max(sz,.16)*DEP; float h0=1.-d,sh=0.; for(float i=1.;i<=4.;i++){ float f=i*.25*(1.-h0); sh=max(sh,rkH(pz+s*f,l)-h0-f); } gSun*=1.-saturate(sh*7.)*.72*fk; } }
  rkPlane(pz,w.z,kA,kD,kN,A,B,D); vec2 az=(A.xy-.5*w.z)*2.,dz=(D.xy-.5*w.z)*2.; vec3 dn=vec3(az*.85*kA+dz*fD,0.);
  if(w.x>.02){ vec4 a=vec4(0.),b=vec4(0.),d=vec4(0.); rkPlane(vW.zy,w.x,kA,kD,0.,a,b,d); vec2 q=(a.xy-.5*w.x)*2.*.85*kA+(d.xy-.5*w.x)*2.; dn+=vec3(0.,q.y,q.x); A+=a; B+=b; D+=d; }
  if(w.y>.02){ vec4 a=vec4(0.),b=vec4(0.),d=vec4(0.); rkPlane(vW.xz,w.y,kA,kD,0.,a,b,d); vec2 q=(a.xy-.5*w.y)*2.*.85*kA+(d.xy-.5*w.y)*2.; dn+=vec3(q.x,0.,q.y); A+=a; B+=b; D+=d; }
  // from far away the wall still needs relief: flakes, corners and buttresses too fine for the survey
  float far=smoothstep(14.,64.,dist),rel=.5; if(far>.01){ vec4 F=nt(uRockD,vW.xy/vec2(71.,117.)),F2=nt(uRockD,vW.xy/vec2(23.,47.)+.4); float f2=1.-smoothstep(300.,1500.,dist)*.6; dn+=vec3((F.xy-.5)*2.6+(F2.xy-.5)*1.7*f2*(.45+.55*smoothstep(50.,220.,dist)),0.)*far; rel=mix(.5,F.w*.6+F2.w*.4,.55+.45*smoothstep(60.,300.,dist)); D.w=mix(D.w,rel,far); }
  D.w=mix(D.w,.56,.75*smoothstep(8.,26.,dist)*(1.-smoothstep(60.,420.,dist))); // hollows an inch deep are lost across a street
  rkN=normalize(gn+dn*(1.-.25*far));
  vec3 c=B.rgb*B.rgb; vec3 sp=abs(gn.y)>.88?vec3(vW.x+vW.z*.31,470.+vW.z*1.9+vW.x*.2,vW.y):vW; vec4 s=stains(sp); float cav=D.w; float med=mix(texture(uRockC,sp.xy/2.9).r*.5+texture(uRockC,sp.xy/.93+sp.z).r*.5,nt(uRockC,sp.xy/19.).r,far*.8);
  c*=mix(vec3(.52,.515,.51),vec3(.80,.78,.745),smoothstep(.15,.85,med*.6+nt(uRockC,sp.xy/87.).r*.4));
  c=mix(c,c*vec3(1.02,.80,.56)+vec3(.025,.012,0.),s.g*(.30+.5*med)*(1.-.6*smoothstep(.45,.8,abs(gn.y)))); // iron
  c=mix(c,c*1.18+vec3(.055,.055,.052),s.b*.85);                       // clean scar
  float li=s.a*mix(smoothstep(.38,.74,med*.75+.35*mix(cav,.5,smoothstep(8.,30.,dist))-.05+(texture(uRockC,sp.xy/.61).r-.5)*.35*(1.-far)),.45,.85*smoothstep(8.,26.,dist)*(1.-smoothstep(60.,420.,dist))); c=mix(c,vec3(.105,.106,.100)*(1.+B.a*.6),li*.55);
  float flat1=smoothstep(.45,.8,abs(gn.y)); float st=saturate(s.r*(.55+.75*med))*(1.-flat1); c=mix(c,c*vec3(.15,.145,.15)+.008,st*.86);
  float hair=smoothstep(.30,.12,D.w); c*=1.-.35*hair; float bold=smoothstep(60.,420.,dist); c*=mix(.80+.34*cav,mix(.76+.46*cav,.45+1.05*cav,bold),far*.8);
  float ck=vRk.z; c=mix(c,c*vec3(.50,.46,.42),ck*.55);                  // old dirt inside cracks
  // ridges take the wear: a century of hands, ice and grit leaves them paler and smoother than the hollows, which keep the grime
  float edge=smoothstep(.58,.86,cav)*(1.-far)*(1.-li),grime=smoothstep(.42,.16,cav)*(1.-far); float smud=texture(uRockC,sp.xy/1.7+.4).r*.6+texture(uRockC,sp.xy/.37).r*.4; c*=1.+.20*edge*smud; c=mix(c,c*vec3(.62,.58,.53),grime*.55);
  float ch=vRk.y*smoothstep(.15,.75,B.a*.55+med*.5+vRk.y*.35); c=mix(c,vec3(.86,.87,.88),saturate(ch)*.80);
  float wet=saturate(uWet*smoothstep(.35,.8,s.r+uWet*.35*med)); float pl=texture(uRockC,vW.xz/3.7).r*.45+texture(uRockC,vW.xz/11.3+.3).r*.40+(1.-cav)*.30; rkPool=smoothstep(.965,.990,gn.y)*smoothstep(.84,.87,pl+uPool+uWet*.20)*(1.-smoothstep(90.,160.,dist)); // rain left standing where the rock is flat c*=1.-.45*wet;
  rkR=mix(A.w*.72+.26,.80,saturate(ch)); rkR=clamp(rkR+(smud-.5)*.22-edge*.16+grime*.10,.2,1.); rkR=mix(rkR,.95,li); rkR=mix(rkR,.55,st*.6); rkR=mix(rkR,.16,wet); rkR=mix(rkR,.78,far*(1.-wet*.6)); if(rkPool>.001){ rkN=normalize(mix(rkN,vec3(0.,1.,0.)+vec3(vn(vW.xz*17.+uTime*1.6)-.5,0.,vn(vW.xz*17.-uTime*1.3+9.)-.5)*(.02+.05*uGust+.14*uStorm),rkPool)); c*=mix(1.,.42,rkPool); rkR=mix(rkR,.05,rkPool); gGloss=rkPool; } gGloss=max(gGloss,wet*.75);
  rkAO=mix(vRk.x*mix(.62,1.08,cav),1.,rkPool*.8); diffuseColor.rgb=c; }
`;
/** The one granite material, used for the whole face from a kilometre away down to a fingertip. */
export function rockMaterial(extra = {}) {
  const { hole, key, ...rest } = extra, m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 0, specularIntensity: 0.75, ...rest });
  return patch(m, {
    key: 'rock' + (extra.key || ''), uniforms: { uNear: { value: new THREE.Vector3() }, uHoleBox: rockHole, uDetail: rockDetail }, shadeOffset: '+vNW*3.+vec3(0.,0.,9.)',
    vertPars: 'attribute vec4 aRk; varying vec4 vRk;', vert: 'vRk=aRk;', fragPars: `${ROCK_FRAG}\nuniform vec4 uHoleBox; uniform float uDetail,uGust;`,
    albedo: `${extra.hole ? 'if(vW.x>uHoleBox.x&&vW.x<uHoleBox.y&&vW.y>uHoleBox.z&&vW.y<uHoleBox.w&&h12(gl_FragCoord.xy)<uDetail) discard;' : 'if(uDetail<.999&&h12(gl_FragCoord.xy)>=uDetail) discard;'}\n${ROCK_ALBEDO}`,
    rough: 'roughnessFactor=clamp(rkR,.08,1.);', normal: 'normal=normalize((viewMatrix*vec4(rkN,0.)).xyz);',
    emissive: 'float spD=length(vW-uCam); if(spD<6.){ vec2 sg=floor((abs(vNW.z)>.5?vW.xy:abs(vNW.x)>abs(vNW.y)?vW.zy:vW.xz)*330.); float sh=h12(sg); if(sh>.9955){ float tw=.5+.5*sin(sh*9000.+dot(uCam,vec3(41.,37.,29.))*1.7); totalEmissiveRadiance+=uSunCol*gSun*saturate(dot(rkN,uSunDir)+.1)*smoothstep(.90,1.,tw)*smoothstep(6.,2.5,spD)*(1.-saturate(vRk.y))*.32; } }', // mica that winks as you move
    ao: 'float ambientOcclusion=rkAO; reflectedLight.indirectDiffuse*=ambientOcclusion; reflectedLight.indirectSpecular*=ambientOcclusion*ambientOcclusion; reflectedLight.directDiffuse*=mix(1.,ambientOcclusion,.35);',
  });
}
/** 1 shows the close-up rock, 0 only the surveyed face; between, they dissolve */
export const rockDetail = { value: 1 };
export const rockHole = { value: new THREE.Vector4(0, 0, 0, 0) };
