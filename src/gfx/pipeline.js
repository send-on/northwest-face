import * as THREE from 'three';
import { U, pass, draw, rt } from './common.js';

/** Scene, contact shade, volumetric light, haze, bloom, lens and film. */
export class Pipeline {
  constructor(r, q, scene) {
    this.r = r; this.q = q; this.scene = scene; this.over = new THREE.Scene(); this.exposure = 1; this.safe = 0; this.brk = new URLSearchParams(location.search).get('break');
    this.fx = { vig: 1, fade: 1, white: 0, blur: 0, tunnel: 0, warm: 0, dof: 0, focus: 4, ca: 0 };
    const inv = { value: new THREE.Matrix4() };
    this.mAO = q.aoTaps ? pass(`uniform sampler2D uDp; uniform mat4 uPInv,uP; uniform vec2 uPx;
      vec3 vp(vec2 u){ float z=texture(uDp,u).r; vec4 p=uPInv*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 P=vp(vUv); if(-P.z>90.){ o=vec4(1.); return; } vec3 r1=vp(vUv+vec2(uPx.x,0.))-P,l1=P-vp(vUv-vec2(uPx.x,0.)),t1=vp(vUv+vec2(0.,uPx.y))-P,b1=P-vp(vUv-vec2(0.,uPx.y)); vec3 dx=abs(r1.z)<abs(l1.z)?r1:l1,dy=abs(t1.z)<abs(b1.z)?t1:b1; vec3 n=normalize(cross(dx,dy)); float a=h12(gl_FragCoord.xy)*6.283; float occ=0.; float R=clamp(-P.z*.09,.16,1.6);
        for(int i=0;i<${q.aoTaps};i++){ float f=(float(i)+.6)/${q.aoTaps.toFixed(1)}; float th=a+float(i)*2.39996; vec2 d=vec2(cos(th),sin(th))*f*R*vec2(uP[0][0],uP[1][1])*.5/(-P.z); vec3 q=vp(vUv+d)-P; float l=length(q); occ+=max(0.,dot(n,q)/(l+1e-4)-.09)*smoothstep(R*1.6,R*.3,l); }
        occ=occ<1e4?occ:0.; o=vec4(saturate(1.-occ*2.1/${q.aoTaps.toFixed(1)}*1.6)); }`, { uDp: { value: null }, uPInv: inv, uP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } }) : null;
    this.mFog = pass(`uniform sampler2D uDp; uniform highp sampler2DShadow uLs; uniform mat4 uPInv,uLm; uniform float uSteps,uLocal,uDust;
      float local(vec3 p){ vec4 c=uLm*vec4(p,1.); vec3 q=c.xyz/c.w; if(uLocal<.5||min(q.x,q.y)<.01||max(q.x,q.y)>.99||q.z>1.) return 1.; return texture(uLs,q); }
      void main(){ float z=texture(uDp,vUv).r; vec4 pp=uPInv*vec4(vec3(vUv,z)*2.-1.,1.); vec3 rd=(uViewInv*vec4(pp.xyz/pp.w,1.)).xyz-uCam; float D=length(rd); rd/=D; bool sky=z>=.9999988; if(sky) D=14000.;
        ivec2 pc=ivec2(gl_FragCoord.xy)&3; const float B[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); float j=(B[pc.x+pc.y*4]+.5)/16.;
        float mu=dot(rd,uSunDir); float ph=hg(mu,.72)*.75+hg(mu,.2)*.35+.02; vec3 sun=uSunCol*ph*2.6,amb=uAmb*.5+uHorizon*.25; vec3 S=vec3(0.); float T=1.,pr=0.;
        // near air: dust and light between the climber and the wall
        float Ln=min(D,26.),sn=Ln/6.; for(float i=0.;i<6.;i++){ vec3 p=uCam+rd*sn*(i+j); float d=.0011*uDust*(.4+1.2*texture(uVol,p/5.+vec3(uTime*.01,uTime*.006,0.)).g); float v=local(p); float a=1.-exp(-d*sn); if(i<1.) v*=1.; S+=T*a*(sun*v*landShade(p)*1.6+amb*.35); T*=1.-a; }
        float L=min(D,11000.); for(float i=0.;i<uSteps;i++){ float f=(i+1.)/uSteps,t=L*f*f*f*.9+L*f*.1,dt=t-pr,tm=mix(pr,t,j); pr=t; vec3 p=uCam+rd*tm; float y=p.y+900.;
          float n=texture(uVol,vec3((p.xz+uCloudOff*.3)/2100.,p.y/900.+uTime*.0015).xzy).r; float d=.000040*exp(-max(y,0.)/700.)*(.35+1.3*n)*uHaze; float m=texture(uVol,vec3((p.xz+uCloudOff*.7)/900.,p.y/260.).xzy).r; d+=.00075*uMist*exp(-max(y+40.,0.)/110.)*smoothstep(.45,.85,m); d+=uStorm*.00006;
          float v=sunVis(p); float a=1.-exp(-d*dt); S+=T*a*(sun*v+amb); T*=1.-a; if(T<.02) break; } o=vec4(ok3(S,vec3(0.)),T>=0.&&T<=1.?T:1.); }`,
      { uDp: { value: null }, uPInv: inv, uSteps: { value: q.fogSteps }, uLs: { value: null }, uLm: { value: new THREE.Matrix4() }, uLocal: { value: 0 }, uDust: { value: 1 } });
    this.mBlur = pass(`uniform sampler2D uC,uDp; uniform vec2 uPx; void main(){ float l=1./(1.-texture(uDp,vUv).r+2e-6); vec4 s=vec4(0.); float w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vUv+vec2(x,y)*uPx; float k=1./(1.-texture(uDp,u).r+2e-6); float g=exp(-abs(k-l)/(l*.12+1.)); s+=texture(uC,u)*g; w+=g; } o=s/max(w,1e-4); }`, { uC: { value: null }, uDp: { value: null }, uPx: { value: new THREE.Vector2() } });
    this.mComp = pass(`uniform sampler2D uC,uDp,uF,uA; uniform mat4 uPInv; uniform float uAO;
      void main(){ float z=texture(uDp,vUv).r; vec4 p=uPInv*vec4(vec3(vUv,z)*2.-1.,1.); vec3 rd=(uViewInv*vec4(p.xyz/p.w,1.)).xyz-uCam; float D=length(rd); rd/=D; vec3 c=ok3(texture(uC,vUv).rgb,vec3(.25,.24,.22)); if(z<.9999988){ if(uAO>.5) c*=mix(vec3(.10,.085,.075),vec3(1.),texture(uA,vUv).r); c=aerial(c,uCam,rd,D); } vec4 f=texture(uF,vUv); c=c*f.a+f.rgb; o=vec4(clamp(ok3(c,vec3(.2)),0.,80.),min(D,60000.)); }`, { uC: { value: null }, uDp: { value: null }, uF: { value: null }, uA: { value: null }, uPInv: inv, uAO: { value: 0 } });
    this.mDown = pass(`uniform sampler2D uC; uniform vec2 uPx; uniform float uFirst; void main(){ vec3 s=vec3(0.); float w=0.; vec2 O[5]=vec2[5](vec2(0.),vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.)); for(int i=0;i<5;i++){ vec3 c=min(ok3(texture(uC,vUv+O[i]*uPx).rgb,vec3(0.)),vec3(80.)); float k=(i==0?.5:.125)*(uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))*.35):1.); s+=c*k; w+=k; } o=vec4(s/w,1.); }`, { uC: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mUp = pass(`uniform sampler2D uC; uniform vec2 uPx; void main(){ vec3 s=texture(uC,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i<2?float(i*2-1):0.,i<2?0.:float(i*2-5)); s+=texture(uC,vUv+d*uPx).rgb*2.; s+=texture(uC,vUv+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb; } o=vec4(s/16.,.62); }`, { uC: { value: null }, uPx: { value: new THREE.Vector2() } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.mFinal = pass(`uniform sampler2D uC,uB; uniform float uEx,uVig,uFade,uWhite,uBlurK,uTunnel,uWarm,uAsp,uDof,uFocus,uCa; uniform vec2 uPx;
      vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
      void main(){ vec2 q=(vUv-.5)*vec2(uAsp,1.); float r=length(q)/length(vec2(uAsp,1.)*.5); vec4 s=texture(uC,vUv); vec3 c=ok3(s.rgb,vec3(.2));
        if(uDof>.01){ float co=clamp((s.a-uFocus)/uFocus*.55,-1.,1.); co=(co<0.?-co*1.4:smoothstep(.12,1.,co))*uDof; if(co>.03){ vec3 a=c; float w=1.; for(int i=0;i<10;i++){ float th=float(i)*2.39996,rr=sqrt((float(i)+.5)/10.); vec4 t=texture(uC,vUv+vec2(cos(th),sin(th))*rr*co*7.*uPx); float k=t.a>uFocus*.8||co>.5?1.:.15; a+=t.rgb*k; w+=k; } c=a/w; } }
        if(uCa>.001){ vec2 d=(vUv-.5)*uCa*r; c.r=texture(uC,vUv-d).r; c.b=texture(uC,vUv+d).b; }
        if(uBlurK>.01){ vec3 a=c; for(int i=1;i<8;i++) a+=texture(uC,mix(vUv,vec2(.5),float(i)*.018*uBlurK*r)).rgb; c=a/8.; }
        vec3 b=ok3(texture(uB,vUv).rgb,c); c=mix(c,b,.060); c+=b*.010; c*=uEx; c*=mix(1.,smoothstep(1.45,.25,r),.55*uVig); c*=1.-uTunnel*smoothstep(.35,1.05,r)*.85;
        c=aces(c*1.45); c=mix(c,c*c*(3.-2.*c),.34); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,1.14-uTunnel*.35); c=mix(c,c*vec3(.95,.995,1.06),(1.-l)*.30); c=mix(c,c*vec3(1.045,1.,.93),l*(.35+uWarm)); c=pow(max(c,0.),vec3(1./2.2)); c+=(h12(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.016; c=mix(c,vec3(.93,.95,.97),uWhite); o=vec4(c*uFade,1.); }`,
      { uC: { value: null }, uB: { value: null }, uEx: { value: 1 }, uVig: { value: 1 }, uFade: { value: 1 }, uWhite: { value: 0 }, uBlurK: { value: 0 }, uTunnel: { value: 0 }, uWarm: { value: 0 }, uAsp: { value: 1 }, uDof: { value: 0 }, uFocus: { value: 4 }, uCa: { value: 0 }, uPx: { value: new THREE.Vector2() } });
  }
  /** 0 full picture; 1 no air, shade or glow; 2 also no smoothed edges and no cast shadows; 3 also plain 8-bit colour */
  setSafe(k) { this.safe = k; if (k > 1) { this.q.msaa = 0; if (this.r.shadowMap.enabled) { this.r.shadowMap.enabled = false; this.scene.traverse((o) => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; }); } } const { w, h, pr } = this.last || {}; this.W = 0; if (w) this.resize(w, h, pr); }
  /** Looks at a thumbnail of each step. Phones differ, and a black step should never be the end of the game. */
  look() {
    const r = this.r, N = 12, t = (this.tiny ||= rt(N, N, { type: THREE.UnsignedByteType })), buf = (this.tbuf ||= new Uint8Array(N * N * 4)), out = {};
    this.mLook ||= pass('uniform sampler2D uC; uniform float uA; void main(){ vec4 c=textureLod(uC,vUv,0.); float s=c.r+c.g+c.b; bool good=s<1e6&&s>-1e6; if(!good) c=vec4(0.); o=vec4(good?0.:1.,saturate(max(c.r,max(c.g,c.b))*2.),saturate(c.a),1.); }', { uC: { value: null } });
    const read = (m) => { draw(r, m, t); r.readRenderTargetPixels(t, 0, 0, N, N, buf); let a = 0, b = 0, c = 0; for (let i = 0; i < buf.length; i += 4) { a += buf[i]; b += buf[i + 1]; c += buf[i + 2]; } const k = 1 / (N * N * 255); return [a * k, b * k, c * k]; };
    const see = (n, x) => { this.mLook.uniforms.uC.value = x.texture; const [bad, lum, al] = read(this.mLook); out[n] = bad > 0.25 ? 'broken' : n === 'air' ? (al < 0.02 && lum < 0.02 ? 'dark' : 'ok') : lum < 0.004 ? 'dark' : 'ok'; };
    see('scene', this.A); if (!this.safe) { see('air', this.F2); see('mix', this.C); see('glow', this.bl[0]); } see('sky', { texture: U.uSky.value }); const f = read(this.mFinal), l = (f[0] + f[1] + f[2]) / 3; out.screen = l < 0.012 ? 'dark' : 'ok'; r.setRenderTarget(null); return out;
  }
  resize(w, h, pr) {
    this.last = { w, h, pr };
    const W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)), q = this.q; if (W === this.W && H === this.H) return; this.W = W; this.H = H;
    for (const t of [this.A, this.C, this.F, this.F2, this.O, this.O2, ...(this.bl || [])]) t?.dispose();
    const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.A = rt(W, H, { ...(this.safe > 2 ? { type: THREE.UnsignedByteType } : null), depthBuffer: true, samples: q.msaa, depthTexture: d }); this.C = rt(W, H); const s = (k) => [Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k))];
    this.F = rt(...s(q.fogScale)); this.F2 = rt(...s(q.fogScale)); if (q.aoTaps) { const o = { format: THREE.RedFormat, type: THREE.UnsignedByteType }; this.O = rt(...s(q.aoScale), o); this.O2 = rt(...s(q.aoScale), o); }
    this.bl = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < q.bloom && a > 4 && b > 4; i++) { this.bl.push(rt(a, b)); a >>= 1; b >>= 1; }
    this.r.setPixelRatio(1); this.r.setSize(W, H, false);
  }
  render(cam, sun, strain = 0) {
    const r = this.r; r.autoClear = false; r.info.reset(); cam.updateMatrixWorld(); U.uViewInv.value.copy(cam.matrixWorld); cam.getWorldPosition(U.uCam.value);
    r.setRenderTarget(this.A); r.clear(true, true, false); r.render(this.scene, cam);
    if (this.brk) this.sabotage('scene');
    if (this.safe) { const n = this.mFinal.uniforms, x = this.fx; n.uC.value = n.uB.value = this.A.texture; n.uEx.value = this.exposure; n.uVig.value = x.vig; n.uFade.value = x.fade; n.uWhite.value = x.white; n.uBlurK.value = 0; n.uTunnel.value = x.tunnel; n.uWarm.value = x.warm; n.uDof.value = n.uCa.value = 0; n.uAsp.value = this.W / this.H; draw(r, this.mFinal, null); if (this.over.children.length) { r.setRenderTarget(null); r.render(this.over, cam); } return; }
    const dp = this.A.depthTexture; if (this.mAO && strain < 2) { const u = this.mAO.uniforms; u.uDp.value = dp; u.uPInv.value.copy(cam.projectionMatrixInverse); u.uP.value.copy(cam.projectionMatrix); u.uPx.value.set(1 / this.O.width, 1 / this.O.height); draw(r, this.mAO, this.O); this.blur(this.O, this.O2, dp); }
    const f = this.mFog.uniforms, sh = sun.shadow.map; f.uDp.value = dp; f.uPInv.value.copy(cam.projectionMatrixInverse); f.uLocal.value = sh ? 1 : 0; if (sh) { f.uLs.value = sh.depthTexture; f.uLm.value.copy(sun.shadow.matrix); } f.uSteps.value = strain > 1 ? 6 : this.q.fogSteps; draw(r, this.mFog, this.F); this.blur(this.F, this.F2, dp);
    if (this.brk) this.sabotage('air');
    const c = this.mComp.uniforms; c.uC.value = this.A.texture; c.uDp.value = dp; c.uF.value = this.F2.texture; c.uAO.value = this.mAO && strain < 2 ? 1 : 0; c.uA.value = this.O2?.texture || null; draw(r, this.mComp, this.C);
    let src = this.C; const dn = this.mDown.uniforms, up = this.mUp.uniforms; this.bl.forEach((t, i) => { dn.uC.value = src.texture; dn.uPx.value.set(1 / src.width, 1 / src.height); dn.uFirst.value = i ? 0 : 1; draw(r, this.mDown, t); src = t; });
    for (let i = this.bl.length - 1; i > 0; i--) { up.uC.value = this.bl[i].texture; up.uPx.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); draw(r, this.mUp, this.bl[i - 1]); }
    const n = this.mFinal.uniforms, x = this.fx; n.uC.value = this.C.texture; n.uB.value = this.bl[0].texture; n.uEx.value = this.exposure; n.uVig.value = x.vig; n.uFade.value = x.fade; n.uWhite.value = x.white; n.uBlurK.value = x.blur; n.uTunnel.value = x.tunnel; n.uWarm.value = x.warm; n.uDof.value = this.q.lite ? 0 : x.dof; n.uFocus.value = x.focus; n.uCa.value = x.ca; n.uAsp.value = this.W / this.H; n.uPx.value.set(1 / this.W, 1 / this.H); draw(r, this.mFinal, null);
    if (this.over.children.length) { r.setRenderTarget(null); r.render(this.over, cam); }
  }
  /** ?break=air, scene or half pretends that a step fails, to try the way out */
  sabotage(at) { const b = this.brk, hit = at === 'air' ? b === 'air' : b === 'scene' ? !(this.safe > 1) : b === 'half' ? !(this.safe > 2) : false; if (!hit) return; const r = this.r; r.setRenderTarget(at === 'air' ? this.F2 : this.A); r.setClearColor(0, 0); r.clear(true, false, false); }
  blur(a, b, dp) { const u = this.mBlur.uniforms; u.uC.value = a.texture; u.uDp.value = dp; u.uPx.value.set(1 / a.width, 1 / a.height); draw(this.r, this.mBlur, b); }
}
