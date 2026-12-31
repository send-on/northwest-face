import { world } from '../fresh.js';
import * as THREE from 'three';
import { U, COMMON, LEVELS, pass, draw, rt } from '../gfx/common.js';
import { loadImage } from './pack.js';

const G = 32;
/** One reusable patch of ground: a 32 by 32 grid with a skirt to hide seams between levels of detail. */
function patchGeometry() {
  const pos = [], idx = [], n = G + 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.push(i / G, 0, j / G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * n + i; if ((i + j) & 1) idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); else idx.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const edge = (f) => { const s = pos.length / 3; for (let i = 0; i < n; i++) { const [x, z] = f(i / G); pos.push(x, 1, z); } return s; };
  const skirt = (top, f, flip) => { const s = edge(f); for (let i = 0; i < G; i++) { const a = top(i), b = top(i + 1), c = s + i, d = s + i + 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); } };
  skirt((i) => i, (t) => [t, 0], true); skirt((i) => G * n + i, (t) => [t, 1], false); skirt((i) => i * n, (t) => [0, t], false); skirt((i) => i * n + G, (t) => [1, t], true);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const tex = (img, o = {}) => Object.assign(new THREE.Texture(img), { colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, flipY: false, needsUpdate: true, ...o });

export class Terrain {
  constructor(pack, q) { this.pack = pack; this.q = q; this.group = new THREE.Group(); this.h = [pack.h0, pack.h1, pack.h2, pack.h3]; }
  async load(aniso) {
    const geo = patchGeometry(); this.levels = [];
    for (let l = 0; l < 4; l++) {
      const h = this.h[l], n = h.w, [cx, cz, size] = LEVELS[l], res = size / n;
      const ht = new THREE.DataTexture(h.data, n, n, THREE.RedFormat, THREE.FloatType); ht.needsUpdate = true;
      const nm = new Uint8Array(n * n * 4), d = h.data;
      for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) {
        const gx = (d[i + (k < n - 1 ? 1 : 0)] - d[i - (k ? 1 : 0)]) / (2 * res), gz = (d[i + (j < n - 1 ? n : 0)] - d[i - (j ? n : 0)]) / (2 * res), L = 1 / Math.hypot(gx, 1, gz);
        nm[i * 4] = (-gx * L * 0.5 + 0.5) * 255; nm[i * 4 + 1] = L * 255; nm[i * 4 + 2] = (-gz * L * 0.5 + 0.5) * 255; nm[i * 4 + 3] = 255;
      }
      const nt = new THREE.DataTexture(nm, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); Object.assign(nt, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: aniso, needsUpdate: true });
      const [c, v] = await Promise.all([loadImage(world(`c${l}.jpg`)), loadImage(world(`v${l}.jpg`))]);
      const gi = geo.clone(); gi.instanceCount = 0; const ia = new THREE.InstancedBufferAttribute(new Float32Array(900 * 3), 3); ia.setUsage(THREE.DynamicDrawUsage); gi.setAttribute('aTile', ia); // corner x, corner z, size
      const inner = l ? LEVELS[l - 1] : [0, 0, 0];
      const mat = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, uniforms: { ...U, uH: { value: ht }, uN: { value: nt }, uC: { value: tex(c, { anisotropy: aniso }) }, uV: { value: tex(v) }, uL: { value: new THREE.Vector4(cx, cz, size, l) }, uIn: { value: new THREE.Vector3(...inner) }, uHole: { value: null } }, side: THREE.DoubleSide,
        vertexShader: `precision highp float; precision highp sampler2D; in vec3 aTile; uniform sampler2D uH; uniform vec4 uL; out vec3 vW; out vec2 vU;
          float hAt(vec2 p){ p=clamp(p,vec2(0.),vec2(1022.99)); ivec2 i=ivec2(p); vec2 f=p-vec2(i); return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y); }
          void main(){ vec2 xz=aTile.xy+position.xz*aTile.z; vec2 u=(xz-uL.xy)/uL.z+.5; vU=u; float h=hAt(u*1024.-.5)-position.y*(aTile.z*.09+2.); vW=vec3(xz.x,h,xz.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
        fragmentShader: `${COMMON}
          in vec3 vW; in vec2 vU; layout(location=0) out vec4 o; uniform sampler2D uN,uC,uV,uHole,uRockA,uRockB,uRockC,uRockD; uniform vec4 uL; uniform vec3 uIn;
          void main(){ if(uL.w>.5){ vec2 q=abs(vW.xz-uIn.xy)/uIn.z; if(max(q.x,q.y)<.493) discard; }
            vec3 n=normalize(texture(uN,vU).xyz*vec3(2.,1.,2.)-vec3(1.,0.,1.)); if(uL.w<.5&&n.y<.56){ vec2 hq=texture(uHole,vec2((vW.x+320.5)/980.,(vW.y+120.5)/718.)).rg; if(hq.r>.5&&abs(hq.g*680.-260.-vW.z)<8.5) discard; }
            vec3 c=texture(uC,vU).rgb; c=c*c*.6; if(uL.w>2.5) c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.86,.92,1.),.72)*.8; float veg=texture(uV,vU).r; vec3 rd=vW-uCam; float D=length(rd); rd/=D;
            float steep=smoothstep(.80,.45,n.y);
            // bare granite: water streaks and joints down the fall line, dark patina where it lies back; painted from three sides so it never swirls
            vec3 tw=max(pow(abs(n),vec3(6.))-.03,0.); tw/=tw.x+tw.y+tw.z; float near=exp(-D/3800.),s1=0.,s2=0.,s3=0.,s4=0.; vec4 K1=vec4(0.),K2=vec4(0.); vec3 bump=vec3(0.),gbd=vec3(0.); float nr=exp(-D/34.),nm=exp(-D/150.),stn=0.,n2=exp(-D/1000.); /* no two buttresses alike: every layer is slid about by slow noise, and the small ones let go before their repeat shows */
            for(int k=0;k<3;k++){ float w=k==0?tw.y:k==1?tw.x:tw.z; if(w<.002) continue; vec2 q=k==0?vW.xz:k==1?vW.zy:vW.xy; vec2 q0=q; q+=(vec2(vn(q/vec2(610.,840.)+3.1),vn(q/vec2(540.,910.)+17.7))-.5)*vec2(60.,110.)*(1.-nr); s1+=w*texture(uRockC,k==0?q/vec2(300.,340.):q/vec2(140.,420.)).b; s2+=w*mix(.5,texture(uRockC,(k==0?q/vec2(90.,104.):q/vec2(38.,120.))+.37).b,.45+.55*n2); s3+=w*mix(texture(uRockC,q0/613.+.1).r,texture(uRockC,q/61.).r,.35+.65*n2); s4+=w*texture(uRockC,q/19.+.2).r; vec4 a1=texture(uRockD,q/vec2(92.,140.)),a2=mix(vec4(.5,.5,.35,.5),texture(uRockD,q/vec2(23.,37.)+.3),.18+.82*n2); a1=mix(mix(vec4(.5,.5,.35,.5),a1,.55),a1,near); K1+=w*a1; K2+=w*a2; vec2 b=(a1.xy-.5)*1.5*exp(-D/9000.)+(a2.xy-.5)*1.3*near; bump+=w*(k==0?vec3(b.x,0.,b.y):k==1?vec3(0.,b.y,b.x):vec3(b.x,b.y,0.)); if(nm>.02){ vec4 st=texture(uRockA,q/15.),s5=texture(uRockA,q.yx/6.1+.3); bump+=w*nm*(k==0?vec3(st.x-.5+(s5.y-.5)*.6,0.,st.y-.5+(s5.x-.5)*.6):k==1?vec3(0.,st.yx-.5):vec3(st.xy-.5,0.))*2.2; stn+=w*(st.z*.6+s5.z*.4); } if(nr>.02) gbd+=w*texture(uRockB,q/.9).rgb*texture(uRockB,q/3.7+.3).rgb; }
            float L=dot(c,vec3(.35,.4,.25)); vec3 rock=mix(c,vec3(L)*vec3(1.05,1.,.92),mix(.45,.90,exp(-D/160.)))*.92; float pat=smoothstep(.40,.78,s1*.5+s2*.3+s3*.3)*mix(.48+.52*steep,.30+.70*steep,exp(-D/260.)); rock*=mix(vec3(1.),gbd*2.1,nr)*mix(1.,smoothstep(.12,.52,stn)*.75+.42,nm)*mix(vec3(1.),vec3(1.02,.96,.86)*.88,nm); float vr=smoothstep(.36,.64,texture(uRockC,vec2(vW.x+vW.y*.6,vW.z-vW.y*.4)/1130.).r*.7+texture(uRockC,vec2(vW.z,vW.x)/410.).r*.3); rock*=mix(1.12,mix(.78,.50,vr),pat*mix(.75,1.,steep)); rock*=mix(vec3(1.05,1.01,.95),vec3(.93,.96,1.),vr); rock*=mix(1.,.62+.76*s4,n2)*mix(1.,.55+.8*K1.w*K1.w+.1,.9)*mix(1.,.6+.7*K2.w,near); rock=mix(rock,rock*vec3(1.14,.96,.74),smoothstep(.5,.85,s3)*.5);
            // forest: clumped crowns with dark gaps, only as fine as the eye can hold
            float f1=vn(vW.xz/5.5+vW.y*.05),f2=vn(vW.xz/13.),f3=vn(vW.xz/47.); float cr=mix(.5,smoothstep(.25,.8,f1*.62+f2*.38),exp(-D/2400.)); vec3 fo=mix(vec3(.008,.015,.008),vec3(.040,.055,.022),cr)*(.7+.6*f3); fo=mix(fo,c*.6,.35);
            float vg=smoothstep(.12,.62,veg*1.1-steep*.55+(f2-.5)*.7*step(.05,veg)+(f3-.5)*.3*step(.05,veg)); vec3 a=mix(rock,fo,vg);
            vec3 nn=n+bump*(1.-vg)*mix(.55,1.,steep); vec2 tb=vec2(vn(vW.xz/5.5+vec2(.35,0.)+vW.y*.05)-f1,vn(vW.xz/5.5+vec2(0.,.35)+vW.y*.05)-f1); nn.xz-=tb*2.6*vg*exp(-D/1500.); nn=normalize(nn);
            float sun=sunVis(vW+n*8.); float nl=max(dot(nn,uSunDir),0.); float ao=mix(.55+.55*K1.w,.45+.55*cr,vg)*(.6+.4*n.y);
            vec3 col=a*(uSunCol*nl*sun*.42+(uAmb*(.5+.5*nn.y)*.62+uHorizon*.12*(1.-abs(nn.y)))*ao+uSunCol*max(uSunDir.y,0.)*.035*(1.-nn.y));
            col+=a*vg*uSunCol*sun*pow(max(dot(rd,uSunDir),0.),6.)*.10; float wet=uL.w<2.5?smoothstep(.022,.010,dot(c,vec3(.33)))*step(veg,.12)*smoothstep(.985,.998,n.y):0.; col=mix(col,skyCol(reflect(rd,vec3(0.,1.,0.)))*.55,wet*.8);
            o=vec4(col*(1.+uFlash*1.5),wet*.9); }`,
      });
      mat.userData.paint = 'ground'; const m = new THREE.Mesh(gi, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); this.levels.push({ m, ia, h, cx, cz, size, l, res });
    }
  }
  heightAt(x, z) {
    for (let l = 0; l < 4; l++) {
      const [cx, cz, s] = LEVELS[l], n = 1024, u = ((x - cx) / s + 0.5) * n - 0.5, v = ((z - cz) / s + 0.5) * n - 0.5; if (u < 1 || v < 1 || u > n - 3 || v > n - 3) continue;
      const i = u | 0, j = v | 0, a = u - i, b = v - j, d = this.h[l].data, k = j * n + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + n] * (1 - a) + d[k + n + 1] * a) * b;
    }
    return 0;
  }
  /** Chooses which patches to draw: fine near the eye, coarse far off. */
  update(cam) {
    const fr = (this.fr ||= new THREE.Frustum()), M = (this.M ||= new THREE.Matrix4()), box = (this.box ||= new THREE.Box3()), p = cam.getWorldPosition((this.p ||= new THREE.Vector3())); fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const K = 2.1 * this.q.terrain; let count = 0;
    for (const L of this.levels) {
      const a = L.ia.array; let n = 0; const inn = L.l ? LEVELS[L.l - 1] : null, y0 = -1100, y1 = 1900;
      const walk = (x, z, s) => {
        if (n >= 890) return;
        if (inn && Math.abs(x + s / 2 - inn[0]) + s / 2 < inn[2] * 0.49 && Math.abs(z + s / 2 - inn[1]) + s / 2 < inn[2] * 0.49) return;
        box.min.set(x, y0, z); box.max.set(x + s, y1, z + s); if (!fr.intersectsBox(box)) return;
        const dx = Math.max(x - p.x, 0, p.x - x - s), dz = Math.max(z - p.z, 0, p.z - z - s), dy = Math.max(0, p.y - 300) * 0.6, D = Math.hypot(dx, dz, dy);
        if (s > L.res * 33 && D < s * K) { const h = s / 2; walk(x, z, h); walk(x + h, z, h); walk(x, z + h, h); walk(x + h, z + h, h); return; }
        a[n * 3] = x; a[n * 3 + 1] = z; a[n * 3 + 2] = s; n++;
      };
      walk(L.cx - L.size / 2, L.cz - L.size / 2, L.size); L.m.geometry.instanceCount = n; L.ia.needsUpdate = true; count += n;
    }
    this.count = count;
  }
}

/** For every spot on the map: the height below which the mountains keep it in shadow. */
export class LandShade {
  constructor(r, terrain, size) {
    this.r = r; this.maps = [0, 1, 2].map(() => rt(size, size, { format: THREE.RedFormat })); this.t = terrain; this.dir = new THREE.Vector3(); this.k = 0;
    this.m = pass(`uniform sampler2D uH; uniform vec3 uDir; uniform float uSize; void main(){ vec2 d=normalize(uDir.xz)/uSize; float tn=uDir.y/length(uDir.xz); float m=-2e3,t=uSize/1024.*1.5; float g=1.085; float st=uSize/1024.*1.2; for(int i=0;i<64;i++){ vec2 u=vUv+d*t; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; m=max(m,texelFetch(uH,ivec2(u*1024.),0).r-t*tn); t+=st; st*=g; if(t*tn>2200.) break; } o=vec4(m,0.,0.,1.); }`, { uH: { value: null }, uDir: { value: this.dir }, uSize: { value: 1 } });
    this.bind();
  }
  bind() { U.uSh0.value = this.maps[0].texture; U.uSh1.value = this.maps[1].texture; U.uSh2.value = this.maps[2].texture; }
  update(all) {
    if (!all && this.k === 0 && this.dir.dot(U.uSunDir.value) > 0.99999) return; if (this.k === 0) { this.dir.copy(U.uSunDir.value); this.dir.y = Math.max(0.02, this.dir.y); if (Math.hypot(this.dir.x, this.dir.z) < 1e-3) this.dir.x = 1e-3; }
    do { this.m.uniforms.uH.value = this.t.levels[this.k].m.material.uniforms.uH.value; this.m.uniforms.uSize.value = LEVELS[this.k][2]; draw(this.r, this.m, this.maps[this.k]); this.k = (this.k + 1) % 3; } while (all && this.k);
  }
}
