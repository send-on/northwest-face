import * as THREE from 'three';
import { U, COMMON, pass, draw, rt } from './common.js';

// Single-scattering atmosphere: GLSL for the sky, the same maths in JS for the lights.
const ATM = /* glsl */`
const float RE=6371e3, RA=6431e3; const vec3 BRS=vec3(5.8e-6,13.5e-6,33.1e-6), BO=vec3(.65e-6,1.881e-6,.085e-6); const float BM=3.2e-6;
float sph(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 tau(vec3 p,vec3 d){ float L=sph(p,d,RA); vec3 s=vec3(0.); float pr=0.; for(int i=0;i<8;i++){ float t=L*pow((float(i)+1.)/8.,2.); vec3 q=p+d*(pr+t)*.5; s+=dens(max(0.,length(q)-RE))*(t-pr); pr=t; } return s; }
vec3 ext(vec3 s){ return exp(-(BRS*s.x+BM*1.1*s.y+BO*s.z)); }
vec3 atmosphere(vec3 rd,vec3 sd){ vec3 ro=vec3(0.,RE+1500.,0.); rd.y=max(rd.y,.0008); rd=normalize(rd); float L=sph(ro,rd,RA),mu=dot(rd,sd),pr=0.; vec3 s=vec3(0.),R=vec3(0.),M=vec3(0.),MS=vec3(0.);
 for(int i=0;i<22;i++){ float t=L*pow((float(i)+1.)/22.,2.2),dt=t-pr; vec3 p=ro+rd*(pr+t)*.5; float h=length(p)-RE; vec3 d=dens(h); s+=d*dt; float mup=dot(normalize(p),sd); vec3 T; if(sph(p,sd,RE)>0.&&mup<0.) T=vec3(0.); else T=ext(tau(p,sd)); vec3 V=ext(s); R+=d.x*dt*T*V; M+=d.y*dt*T*V; MS+=(d.x*BRS+d.y*BM)*dt*V*exp(-8.*max(0.,.12-mup))*vec3(.62,.8,1.); pr=t; }
 float pR=3./(16.*PI)*(1.+mu*mu), pM=hg(mu,.78)*.82+hg(mu,.2)*.18; vec3 c=22.*(R*BRS*pR+M*BM*pM); return c+22.*MS*.045*smoothstep(-.2,.12,sd.y); }`;
const RE = 6371e3, RA = 6431e3, BRS = [5.8e-6, 13.5e-6, 33.1e-6], BO = [0.65e-6, 1.881e-6, 0.085e-6];
/** Colour left in sunlight after crossing the air to altitude h. */
export function sunlight(sinEl, h) {
  const y0 = RE + h, dx = Math.sqrt(Math.max(0, 1 - sinEl * sinEl)), b = y0 * sinEl, L = -b + Math.sqrt(b * b - (y0 * y0 - RA * RA));
  if (b < 0 && b * b - (y0 * y0 - RE * RE) > 0) return [0, 0, 0];
  const a = [0, 0, 0]; let pr = 0;
  for (let i = 0; i < 24; i++) {
    const t = L * ((i + 1) / 24) ** 2, m = (pr + t) / 2, y = Math.hypot(dx * m, y0 + sinEl * m) - RE;
    a[0] += Math.exp(-y / 8000) * (t - pr); a[1] += Math.exp(-y / 1300) * (t - pr); a[2] += Math.max(0, 1 - Math.abs(y - 25000) / 15000) * (t - pr); pr = t;
  }
  return BRS.map((r, i) => Math.exp(-(r * a[0] + 3.5e-6 * a[1] + BO[i] * a[2])));
}

const DOME = /* glsl */`
vec2 hemiUV(vec3 d){ return d.xz/(1.+max(d.y,0.))*.5*.995+.5; }
vec3 stars(vec3 d){ vec3 c=vec3(0.); for(int L=0;L<2;L++){ float s=L==0?110.:210.; vec3 a=abs(d); vec2 uv; float f; if(a.y>a.x&&a.y>a.z){uv=d.xz/a.y;f=1.;} else if(a.x>a.z){uv=d.yz/a.x;f=2.;} else {uv=d.xy/a.z;f=3.;} uv*=s*.5; vec2 id=floor(uv),h=h22(id+f*97.+float(L)*31.); float b=h12(id*1.7+f*11.); if(b>.84){ float r=length(fract(uv)-.2-h*.6); float m=pow((b-.84)/.16,6.)*5.+.25; c+=m*smoothstep(.085,.0,r)*mix(vec3(.7,.82,1.),vec3(1.,.86,.7),h.x)*(.8+.2*sin(uTime*(2.+h.y*5.)+h.x*50.)); } }
 float mw=dot(d,normalize(vec3(-.55,.25,.5))); float n=texture(uVol,d*.9+.3).r*texture(uVol,d*2.7).r; return c+vec3(.17,.19,.28)*exp(-mw*mw*14.)*(.25+n*2.8)*.7; }
vec4 cb(sampler2D t,vec2 u){ vec2 e=.85/vec2(textureSize(t,0)); return .25*(texture(t,u+e)+texture(t,u-e)+texture(t,u+vec2(e.x,-e.y))+texture(t,u+vec2(-e.x,e.y))); }
vec3 dome(vec3 d,bool disc){ vec3 c=skyCol(d); vec2 cu=hemiUV(d); vec4 cl=mix(cb(uClouds,cu),cb(uCloudsB,cu),uCloudMix); float up=smoothstep(-.01,.05,d.y); vec3 bg=vec3(0.);
 if(uNight>.01) bg+=stars(d)*uNight*.05*smoothstep(-.02,.3,d.y);
 if(disc){ float m=dot(d,uSunTrue); bg+=uSunHigh*smoothstep(.99993,.99998,m)*70.*smoothstep(-.012,0.,d.y); if(uNight>.01){ float mm=dot(d,uSunDir); bg+=(vec3(.85,.9,1.)*(.55+.45*texture(uVol,d*9.).r)*smoothstep(.99986,.99991,mm)*2.2+vec3(.3,.4,.6)*pow(max(mm,0.),900.)*.25)*uNight; } }
 c+=bg*cl.a; c=c*mix(1.,cl.a,up)+cl.rgb*up; float fl=uFlash*pow(max(dot(d,normalize(vec3(-.8,.12,-.35))),0.),6.); return c+vec3(.75,.8,1.)*fl*9.*(1.-cl.a*.7); }`;

export class Sky {
  constructor(r, q) {
    this.r = r; this.q = q; const S = q.clouds;
    this.lut = rt(256, 128, { wrapS: THREE.RepeatWrapping }); this.pan = [rt(S, S), rt(S, S), rt(S, S)]; this.tiles = q.cloudTiles; this.cur = 0; this.phase = 0; this.tile = 0;
    U.uSky.value = this.lut.texture;
    this.mLut = pass(`${ATM}
      void main(){ float a=(vUv.x-.5)*2.*PI,v=vUv.y*2.-1.,e=sign(v)*v*v*PI*.5; vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); vec3 c=atmosphere(d,uSunTrue); float up=max(d.y,0.);
      vec3 n=mix(vec3(.010,.017,.029),vec3(.0028,.0060,.0150),pow(up,.45)); n+=vec3(.012,.017,.026)*pow(max(dot(normalize(vec3(d.x,up,d.z)),uSunDir),0.),6.)*.5; c+=n*uNight;
      float gr=dot(c,vec3(.3,.5,.2)); c=mix(c,vec3(gr)*vec3(.9,.98,1.1)*.8,uStorm*.55); if(d.y<0.) c*=mix(1.,.55,smoothstep(0.,-.5,d.y)); o=vec4(c,1.); }`);
    this.mCloud = pass(`${ATM}
      const float R0=6371e3, HB=1500., HT=4300.; uniform float uSteps,uSize;
      float remap(float v,float a,float b,float c,float d){ return c+(v-a)*(d-c)/(b-a); }
      float cden(vec3 p,float h,bool fine){ vec3 q=vec3(p.x+uCloudOff.x,p.y,p.z+uCloudOff.y); float lo=texture(uVol,(q/vec3(9000.,5200.,9000.))+vec3(0.,.35,0.)).r; float big=texture(uVol,vec3(q.xz/31000.,.7).xzy).r;
        float st=uStorm*smoothstep(26000.,9000.,length(p.xz-vec2(-17000.,-9000.))); float cov=uCover*(.62+.75*big)+st*.75; float top=mix(.42,1.,saturate(st*1.4+big*.35)); float pf=smoothstep(0.,.10,h)*smoothstep(top,top*.45,h); float d=saturate(remap(lo*pf+.02,1.-cov,1.,0.,1.)); if(d<=0.) return 0.;
        if(fine){ vec4 e=texture(uVol,q/1500.),e2=texture(uVol,q/420.+.4); d=saturate(remap(d,(1.-(e.g*.62+e2.g*.38))*.36,1.,0.,1.)); } return d*saturate(h*2.+.25); }
      void main(){ vec2 q=(gl_FragCoord.xy/uSize-.5)*2./.995; float r2=dot(q,q); if(r2>1.02){ o=vec4(0.,0.,0.,1.); return; } r2=min(r2,.9998); vec3 rd=vec3(2.*q.x,1.-r2,2.*q.y)/(1.+r2); vec3 ro=vec3(0.,R0+20.,0.);
        float t0=sph(ro,rd,R0+HB),t1=sph(ro,rd,R0+HT); float tm=min(t1,t0+30000.); float dt=(tm-t0)/uSteps,t=t0+dt*(.2+.6*h12(gl_FragCoord.xy+floor(fract(uTime*.37)*971.)));
        float mu=dot(rd,uSunDir); float ph=mix(hg(mu,.72),hg(mu,-.18),.5)*1.5+.03+.35*hg(mu,.96)*.12; vec3 sun=uSunHigh*20.; if(uNight>.5||uSunTrue.y<-.08) sun=uSunCol*1.3; vec3 amb=skyCol(vec3(0.,1.,0.))*1.5+skyCol(normalize(vec3(-uSunDir.x,.25,-uSunDir.z)))*.8; vec3 L=vec3(0.); float T=1.,wd=0.,wt=0.;
        for(float i=0.;i<uSteps;i++){ vec3 p=ro+rd*t; float h=(length(p)-R0-HB)/(HT-HB); vec3 lp0=vec3(p.x,p.y-R0,p.z); float d=cden(lp0,h,true); if(d>.001){ float od=0.,ls=90.; vec3 lp=p; for(int k=0;k<5;k++){ lp+=uSunDir*ls; float lh=(length(lp)-R0-HB)/(HT-HB); od+=cden(vec3(lp.x,lp.y-R0,lp.z),lh,k<2)*ls; ls*=1.8; }
            float s=d*.016; float be=exp(-od*.0105)+.27*exp(-od*.0026); float pw=1.-.72*exp(-d*7.); vec3 li=sun*be*pw*ph*1.25+amb*(.35+.65*saturate(h*1.3))*.6*(1.-uStorm*.45); float a=exp(-s*dt); L+=T*li*(1.-a); wd+=t*T*(1.-a); wt+=T*(1.-a); T*=a; if(T<.01) break; } t+=dt; }
        float dist=wt>0.?wd/wt:t0; vec3 air=skyCol(normalize(vec3(rd.x,max(rd.y,.02),rd.z))); L=mix(air*(1.-T),L,exp(-dist/46000.));
        float tc=sph(ro,rd,R0+7800.); vec3 pc=ro+rd*tc; vec2 cu=pc.xz+uCloudOff*1.6; float ci=texture(uVol,vec3(cu.x/52000.,.2,cu.y/17000.)).r; ci=smoothstep(.44,.95,ci)*texture(uVol,vec3(cu.x/9000.,.6,cu.y/4200.)).r; float ca=ci*.6*exp(-tc/90000.); vec3 cc=(uNight>.5?uSunCol*.5:uSunHigh*20.)*(hg(mu,.7)*.8+.03)+amb*.25; L+=T*cc*ca; T*=1.-ca; o=vec4(L,T); }`,
      { uSteps: { value: q.cloudSteps }, uSize: { value: S } });
    this.pm = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: U,
      vertexShader: 'out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }',
      fragmentShader: `${COMMON}\nin vec3 vD; layout(location=0) out vec4 o;\n${DOME}\nvoid main(){ o=vec4(dome(normalize(vD),true),0.); }`,
    }));
    this.dome.material.userData.paint = 'dome'; this.dome.frustumCulled = false; this.dome.renderOrder = 10;
    // What a climber on the wall is lit by: sky above, sunlit valley below, pale rock behind.
    this.envU = { uWallVis: { value: 1 } };
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { ...U, ...this.envU },
      vertexShader: 'out vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position*10.,1.); }',
      fragmentShader: `${COMMON}\nin vec3 vD; layout(location=0) out vec4 o; uniform float uWallVis;\n${DOME}
        void main(){ vec3 d=normalize(vD); vec3 c=min(dome(vec3(d.x,abs(d.y),d.z),false),vec3(9.)); vec3 land=vec3(.17,.165,.13)*(uAmb*.8+uSunCol*max(uSunDir.y,.05)*.45*(1.-uCover*.4)); if(uCity>.5) land=vec3(.150,.150,.150)*(uAmb*.75+uSunCol*max(uSunDir.y,.05)*.42)+vec3(1.,.66,.38)*.16*uLit; land=mix(land,skyCol(normalize(vec3(d.x,.06,d.z)))*.8,.35*exp(-max(-d.y,0.)*3.)); c=mix(land,c,smoothstep(-.04,.05,d.y));
        vec3 rock=vec3(.33,.31,.28)*(uAmb*.6+uSunCol*max(uSunDir.z,0.)*.5*uWallVis); if(uCity>.5) rock=vec3(.10,.17,.155)*(uAmb*.7+uSunCol*max(uSunDir.z,0.)*.35)+uTowCol*.05*uLit; c=mix(c,rock,smoothstep(-.12,-.3,d.z)*uWallVis); o=vec4(c,1.); }`,
    })));
  }
  renderLut() { draw(this.r, this.mLut, this.lut); }
  /** Repaints the cloud panorama a few tiles at a time and cross-fades between finished ones. */
  clouds(dt) {
    const n = this.tiles; this.phase += dt / this.q.cloudPeriod; U.uCloudMix.value = Math.min(1, this.phase);
    const want = Math.min(n * n, Math.floor(this.phase * n * n) + 1); let k = 0;
    while (this.tile < want && k++ < 1) this.paint((this.cur + 2) % 3, this.tile++);
    if (this.phase >= 1 && this.tile >= n * n) { this.cur = (this.cur + 1) % 3; this.phase = 0; this.tile = 0; this.bind(); }
  }
  paint(k, t) {
    if (t === 0) this.off = U.uCloudOff.value.clone();
    const n = this.tiles, T = this.q.clouds / n, b = this.pan[k], live = U.uCloudOff.value;
    b.viewport.set((t % n) * T, Math.floor(t / n) * T, T, T); b.scissor.copy(b.viewport); b.scissorTest = true;
    this.mCloud.uniforms.uCloudOff.value = this.off || live; draw(this.r, this.mCloud, b); this.mCloud.uniforms.uCloudOff.value = live;
  }
  bind() { U.uClouds.value = this.pan[this.cur].texture; U.uCloudsB.value = this.pan[(this.cur + 1) % 3].texture; U.uCloudMix.value = 0; }
  async prime(yieldFn) {
    const n = this.tiles * this.tiles;
    for (const k of [this.cur, (this.cur + 1) % 3]) for (let t = 0; t < n; t++) { this.paint(k, t); if (yieldFn && t % 8 === 7) await yieldFn(); }
    this.phase = 0; this.tile = 0; this.bind();
  }
  environment(scene, wallVis = 1) { this.envU.uWallVis.value = wallVis; const old = this.env; this.env = this.pm.fromScene(this.envScene, 0, 0.1, 100, { size: this.q.env }); scene.environment = this.env.texture; old?.dispose(); }
}
