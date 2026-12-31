import * as THREE from 'three';
import { patch } from '../gfx/common.js';
const v3 = (a) => new THREE.Vector3(...a);
async function inflate(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
const cache = new Map();
/** Downloads one sculpted body. */
export function loadBody(key, lod) {
  const url = `/world/climber-${key}-${lod}.bin`; if (cache.has(url)) return cache.get(url);
  const p = (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const buf = new Uint8Array(await r.arrayBuffer()), hl = new DataView(buf.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + hl))); h.geo = {};
    await Promise.all(h.meshes.map(async (m) => {
      const raw = await inflate(buf.subarray(4 + hl + m.off, 4 + hl + m.off + m.len)), n = m.n, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), id = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { pos[i * 3 + c] = (((raw[c * 2 * n + i] | (raw[(c * 2 + 1) * n + i] << 8)) << 16) >> 16) / 12000; nor[i * 4 + c] = raw[(6 + c) * n + i]; } id[i * 4] = raw[9 * n + i]; for (let c = 0; c < 4; c++) { si[i * 4 + c] = raw[(10 + c) * n + i]; sw[i * 4 + c] = raw[(14 + c) * n + i]; } }
      const ix = new Uint32Array(m.t), o = 20 * n; let p0 = 0; for (let i = 0; i < m.t; i++) ix[i] = p0 += raw[o + i] | (raw[o + m.t + i] << 8) | (raw[o + 2 * m.t + i] << 16) | (raw[o + 3 * m.t + i] << 24);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aId', new THREE.BufferAttribute(id, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); h.geo[m.name] = g;
    })); return h;
  })(); cache.set(url, p); p.catch(() => cache.delete(url)); return p;
}

const SKIN_FRAG = /* glsl */`
varying float vId; uniform vec3 uSkin,uShirt,uTrim,uPants,uShoe,uHair,uLip,uNeck,uAccent,uSole; uniform vec3 uHeadC; uniform float uHeadK,uBlink,uBrow,uMale,uJacket,uSmile,uChalkL,uChalkR,uSweat; uniform vec4 uHL,uHR; uniform vec2 uLook; uniform vec3 uFace; float gRough,gFuzz,gSpec; vec3 gBump;
float fbm3(vec3 p){ return texture(uVol,p).r*.6+texture(uVol,p*2.7+.3).g*.4; }
vec3 paint(vec3 p,vec3 n){ gRough=.6; gFuzz=0.; gSpec=1.; gBump=vec3(0.); float id=floor(vId+.5); float kn=1.-smoothstep(.25,1.1,length(fwidth(p))*1400.); float mott=fbm3(p*3.)-.5; vec3 skin=uSkin*(1.+mott*.10); vec3 c=skin;
  if(id<.5||id>5.5&&id<7.5){ gRough=.52-.14*uSweat; float por=texture(uVol,p*42.).g; gBump=vec3(por-.5)*.10; c=mix(c,c*vec3(1.10,.86,.80),smoothstep(.45,.75,fbm3(p*6.+.2))*.22);
    if(id>5.5&&id<6.5){ vec3 q=(p-uHeadC)/uHeadK; float ax=abs(q.x); float fr=smoothstep(-.02,-.05,q.z);
      c=mix(c,c*vec3(1.13,.82,.78),fr*exp(-dot(vec2(ax-.040,q.y+.030)*vec2(1.,1.2),vec2(ax-.040,q.y+.030))/.0004)*.30); // cheeks
      vec2 e=vec2(ax-.0315,q.y+.001); float tilt=e.x*uFace.x; float up=.0056*uFace.y*(1.-pow(abs(e.x+.0012)/.0145,2.2)),lo=-.0050*(1.-pow(abs(e.x)/.0142,2.)); float open=1.-uBlink; float ye=e.y-tilt; float in1=fr*smoothstep(.0011,-.0004,ye-mix(lo*.8,up,open))*smoothstep(-.0011,.0004,ye-lo)*step(abs(e.x),.0142);
      vec2 ir=vec2(q.x-sign(q.x)*.0315,q.y+.0006)-uLook*vec2(.0045,.0022); float r=length(ir); vec3 eye=vec3(.80,.79,.77)*(.62+.38*smoothstep(.0145,.004,abs(e.x))); eye*=mix(.55,1.,smoothstep(up+.0002,up-.0032,ye)); eye=mix(eye,mix(vec3(.052,.026,.014),vec3(.015,.008,.005),smoothstep(.0035,.0056,r)),smoothstep(.0062,.0055,r)); eye=mix(eye,vec3(.004),smoothstep(.0027,.0022,r)); eye+=vec3(1.1)*smoothstep(.0013,.0006,length(ir-vec2(-.0016,.0021)));
      c=mix(c,eye,in1); gRough=mix(gRough,.10,in1); float lash=fr*smoothstep(.0020,.0004,abs(ye-mix(lo*.8,up,open)-.0004))*smoothstep(.0162,.0125,abs(e.x+.0004)); c=mix(c,vec3(.012,.009,.008),lash*mix(.92,.6,uMale)); float ll=fr*smoothstep(.0011,.0003,abs(ye-lo))*smoothstep(.0150,.010,abs(e.x)); c=mix(c,c*.45,ll*.45); c*=1.-.24*fr*exp(-pow((ye-up-.0042)/.0022,2.))*smoothstep(.017,.010,abs(e.x)); // lid crease
      vec2 b=vec2(ax-.0330,q.y-.0175); float arc=b.y-(.0032-.0032*pow((b.x+.002)/.016,2.))-b.x*.04; float bw=mix(.0027,.0038,uMale)*(1.-.55*smoothstep(-.004,.019,b.x)); float br=fr*smoothstep(bw,bw*.35,abs(arc))*smoothstep(.0190,.0150,abs(b.x)); c=mix(c,uHair*1.4+.008,br*(.66+.3*texture(uVol,p*vec3(130.,40.,60.)).g));
      float lipW=.0212*(1.-.0); float lx=ax/lipW; float mu=-.0585+(.0006+.0030*uSmile*lx)*lx; float ub=.0068*uFace.z*(1.-pow(lx,2.2))-.0012*smoothstep(.35,0.,lx),lb=-.0078*uFace.z*(1.-pow(lx,2.4)); float ly=q.y-mu; float li=fr*step(lx,1.)*smoothstep(.0009,-.0005,ly-ub)*smoothstep(-.0009,.0005,ly-lb); c=mix(c,uLip*(1.+.15*mott),li*mix(.78,.42,uMale)); gRough=mix(gRough,.36,li); c*=1.-.62*fr*smoothstep(.0013,.0003,abs(ly))*smoothstep(1.02,.9,lx);
      c*=1.-.55*fr*smoothstep(.0038,.0018,length(vec2(ax-.0068,(q.y+.0385)*1.3))); if(uMale>.5) c=mix(c,c*vec3(.80,.82,.86),smoothstep(-.035,-.055,q.y)*smoothstep(.02,-.03,q.z)*.42*(.7+.6*texture(uVol,p*80.).g)); }
    if(id>6.5){ vec4 h=p.x<0.?uHL:uHR; float t=dot(p,h.xyz)-h.w; float back=smoothstep(-.2,.25,n.y); float gl=smoothstep(.084,.080,t+.004*sin(p.z*190.))*smoothstep(-.030,-.026,t); float strap=smoothstep(.016,.012,abs(t+.008)); float g=max(gl*smoothstep(-.35,-.05,n.y),strap); vec3 glove=vec3(.030,.031,.034)*(1.+.8*step(.5,fract(p.z*260.))*step(.5,fract(t*260.))); c=mix(c,glove,g); gRough=mix(gRough,.85,g); c=mix(c,uTrim*.8,strap*smoothstep(.010,.006,abs(t+.008))*.9);
      float ch=(p.x<0.?uChalkL:uChalkR); float k=ch*smoothstep(.30,.75,texture(uVol,p*9.).r*.5+texture(uVol,p*31.).g*.5+ch*.35)*(1.-g*.45)*smoothstep(-.01,.05,t); c=mix(c,vec3(.80,.80,.79),k*.88); gRough=mix(gRough,.95,k); } }
  else if(id<1.5){ c=uShirt; float w=sin(p.x*1500.)*sin(p.y*1500.)*kn; gBump=vec3(w*.12+(texture(uVol,p*7.).g-.5)*.35); c*=.90+.10*w; c*=1.+mott*.16; float zp=uJacket*step(p.z,0.)*smoothstep(.0045,.0032,abs(p.x)); c=mix(c,uTrim,zp*.9); gBump+=vec3(zp*.6*sin(p.y*1400.)); float bf=uJacket*smoothstep(.985,1.,sin(p.y*150.+.6))*step(abs(p.x),uHeadC.y*.115); c*=1.-.28*bf; gRough=mix(.84,.52,uJacket); gFuzz=mix(.35,.1,uJacket); }
  else if(id<2.5){ c=uPants; float w=sin((p.x+p.y)*1300.)*.5*kn+.5; gBump=vec3(w*.10+(texture(uVol,p*6.).g-.5)*.45); c*=.86+.14*w; c*=1.+mott*.22; float dust=smoothstep(.55,.95,texture(uVol,p*11.+.1).r*.55+texture(uVol,p*29.).g*.35+.18*smoothstep(-.1,-.6,n.z)); c=mix(c,vec3(.50,.48,.45),dust*.16); float seam=smoothstep(.0022,.0010,abs(abs(p.x)-uHeadC.y*.062)); c*=1.-.35*seam*step(.1,n.z*n.z); gRough=.86; gFuzz=.25; }
  else if(id<3.5){ c=uShoe; float rand=smoothstep(.0,.004,uHeadC.x+.0); gRough=.55; float st=texture(uVol,p*18.).g; gBump=vec3(st-.5)*.25; float y=p.y/uHeadC.y; c=mix(c,vec3(.030),smoothstep(.040,.030,y)); c=mix(c,uTrim,smoothstep(.0025,.0010,abs(y-.044))*.7); }
  else if(id<4.5){ float a=atan(p.x-uHeadC.x,p.z-uHeadC.z+.02); float s=texture(uVol,vec3(a*9.,p.y*2.2,p.z*3.)).g,s2=texture(uVol,vec3(a*24.,p.y*3.1,.3)).g; float s3=texture(uVol,vec3(p.x*22.,p.y*3.,p.z*22.)).g; c=uHair*(.35+.7*s+.6*s2+1.1*pow(s3,3.)); gRough=.42+.16*s; float fd=uMale*smoothstep(.030,-.012,p.y-uHeadC.y)*smoothstep(.045,.062,length(vec2(p.x,p.z*.55))); c=mix(c,uSkin*.42,fd*.55*(.5+.7*s3)); gBump=vec3((s2-.5)*1.3+(s3-.5)*.8,0.,(s-.5)*.9+(s3-.5)*.8); gSpec=1.6; }
  else if(id<5.5){ c=vec3(.026)+.03*smoothstep(.5,.8,texture(uVol,p*16.).g); gRough=.78; }
  else if(id>8.5&&id<9.5){ c=uNeck; float w=sin(p.y*2100.)*.5*kn+.5,w2=sin(atan(p.x,p.z)*190.)*.5*kn+.5; gBump=vec3((w-.5)*.25+(texture(uVol,p*14.).g-.5)*.4); c*=.78+.22*w*w2+.25*texture(uVol,p*9.).r; gRough=.9; gFuzz=.4; }
  else if(id>9.5){ c=uAccent; float w=sin((p.x-p.y)*1500.)*kn; gBump=vec3(w*.10+(texture(uVol,p*9.).g-.5)*.5); c*=.88+.10*w+mott*.2; gRough=.8; gFuzz=.4; }
  else { c=uTrim; float r=sin(atan(p.x,p.z)*46.); gBump=vec3(r*.3); c*=.8+.25*r; gRough=.92; gFuzz=.6; }
  return c; }`;

/** The one material that dresses a climber: skin, cloth, rubber, hair and a painted face. */
function climberMaterial(h) {
  const u = { uSkin: { value: new THREE.Color() }, uShirt: { value: new THREE.Color() }, uTrim: { value: new THREE.Color() }, uPants: { value: new THREE.Color() }, uShoe: { value: new THREE.Color() }, uHair: { value: new THREE.Color() }, uLip: { value: new THREE.Color() }, uNeck: { value: new THREE.Color('#2b2f36') }, uAccent: { value: new THREE.Color('#d06a2a') }, uSole: { value: new THREE.Color('#16181b') }, uHeadC: { value: v3(h.head.c) }, uHeadK: { value: h.head.k }, uBlink: { value: 0 }, uBrow: { value: 0 }, uMale: { value: h.male }, uJacket: { value: h.jacket ? 1 : 0 }, uSmile: { value: 0.6 }, uHgt: { value: h.H }, uFlap: { value: h.jacket ? 1 : 0.8 }, uChalkL: { value: 0.6 }, uChalkR: { value: 0.6 }, uSweat: { value: 0 }, uHL: { value: new THREE.Vector4() }, uHR: { value: new THREE.Vector4() }, uLook: { value: new THREE.Vector2() }, uFace: { value: new THREE.Vector3(0.08, 1, 1) } };
  for (const [n, k] of [['L', 'uHL'], ['R', 'uHR']]) { const f = h.J['axis' + n].f, w = h.J['hand' + n]; u[k].value.set(f[0], f[1], f[2], f[0] * w[0] + f[1] * w[1] + f[2] * w[2]); }
  const m = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.25, 0.25, 0.28) }), {
    key: 'climber', uniforms: u, vertPars: 'uniform float uGust,uHgt,uFlap; uniform vec3 uWindDir; attribute vec4 aId; varying float vId; varying vec3 vBn;', vert: `vId=aId.x; vBn=normal; if(aId.x>.5&&aId.x<2.5){ float lo=aId.x<1.5?smoothstep(.80,.52,position.y/uHgt)+.35*smoothstep(.12,.30,abs(position.x)/uHgt):.35; float ph=uTime*(9.+7.*uGust); vec3 wn=normalize(uWindDir); float fl=sin(ph+position.y*31.+position.x*17.)*.55+sin(ph*1.7+position.y*53.-position.z*41.)*.45; transformed+=normalize(transformedNormal*mat3(viewMatrix)+1e-4)*fl*lo*uFlap*(.0012+.0105*uGust)+wn*lo*uFlap*.010*uGust; }`, fragPars: `varying vec3 vBn;\n${SKIN_FRAG}`, shadeOffset: '+vec3(0.,0.,7.)',
    albedo: 'vec3 pc=paint(vObj,normalize(vBn)); diffuseColor.rgb=pc;', rough: 'roughnessFactor=clamp(gRough,.06,1.);',
    normal: 'normal=normalize(normal+(dot(gBump,vec3(1.))!=0.?(gBump*.5):vec3(0.)));',
    emissive: 'float rimF=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=diffuseColor.rgb*(uHorizon*.22+uAmb*.10)*rimF*(vId<.5||vId>5.5&&vId<7.5?1.3:.9); if(vId<.5||vId>5.5&&vId<7.5) totalEmissiveRadiance+=diffuseColor.rgb*vec3(.9,.28,.16)*uSunCol*gSun*.012;',
  });
  m.userData.u = u; return m;
}

export class Body {
  constructor(h, hair) {
    this.h = h; this.J = {}; for (const k in h.J) if (Array.isArray(h.J[k])) this.J[k] = v3(h.J[k]); this.group = new THREE.Group(); this.bones = h.bones.map((n) => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; }); this.B = Object.fromEntries(this.bones.map((b) => [b.name, b]));
    const at = { hips: 'hips', spine: 'spine', chest: 'chest', neck: 'neck', head: 'head', hair1: 'hair1', hair2: 'hair2' }; this.bind = this.bones.map((b) => this.J[at[b.name] || b.name] || new THREE.Vector3());
    const inv = this.bind.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); this.bind.forEach((p, i) => this.bones[i].matrixWorld.makeTranslation(p.x, p.y, p.z)); this.skeleton = new THREE.Skeleton(this.bones, inv); this.mat = climberMaterial(h); this.u = this.mat.userData.u; this.parts = {};
    for (const n of ['body', 'head', 'handL', 'handR']) this.part(n); this.setHair(hair); this.gear();
  }
  part(n) { const m = new THREE.SkinnedMesh(this.h.geo[n], this.mat); m.bindMode = 'detached'; m.bind(this.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); this.parts[n] = m; return m; }
  setHair(k) { if (this.hair) this.group.remove(this.hair); this.hair = this.h.geo[k] ? this.part(k) : null; this.hairKind = k; }
  /** colours are ordinary sRGB hex */
  dress(o) { const m = { skin: 'uSkin', shirt: 'uShirt', trim: 'uTrim', pants: 'uPants', shoe: 'uShoe', hairColor: 'uHair', lip: 'uLip', neck: 'uNeck', accent: 'uAccent', sole: 'uSole' }; for (const k in m) if (o[k]) this.u[m[k]].value.set(o[k]); if (o.face) this.u.uFace.value.set(...o.face); this.bag.material.color.set(o.trim); }
  /** chalk bag, belt and brush: small multi-part props that ride on the hips */
  gear() {
    const H = this.h.H, g = (this.kit = new THREE.Group()); g.matrixAutoUpdate = false; const std = (o) => patch(new THREE.MeshPhysicalMaterial(o), { key: 'gear', shadeOffset: '+vec3(0.,0.,7.)' }); const add = (geo, mat, p, r = [0, 0, 0], s = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const prof = [[0.001, 0], [0.034, 0.002], [0.043, 0.012], [0.047, 0.05], [0.0475, 0.098], [0.051, 0.103], [0.051, 0.112], [0.046, 0.115], [0.041, 0.112], [0.039, 0.095], [0.036, 0.04], [0.001, 0.034]].map((p) => new THREE.Vector2(...p)), cloth = std({ color: 0x884422, roughness: 0.88, sheen: 0.5 }), dark = std({ color: 0x15161a, roughness: 0.7 }), chalk = std({ color: 0xf2f2f0, roughness: 1 }), metal = std({ color: 0xb8bcc4, roughness: 0.26, metalness: 1, clearcoat: 0.5 }), wood = std({ color: 0x8a6239, roughness: 0.45, clearcoat: 0.6 });
    const z = 0.078 * H, y = -0.030 * H; this.bag = add(new THREE.LatheGeometry(prof, 28), cloth, [0, y - 0.055, z + 0.026], [0.16, 0, 0]); add(new THREE.CylinderGeometry(0.040, 0.038, 0.012, 20), chalk, [0, y + 0.036, z + 0.040], [0.16, 0, 0]); add(new THREE.TorusGeometry(0.0495, 0.0045, 8, 32), dark, [0, y + 0.052, z + 0.043], [Math.PI / 2 + 0.16, 0, 0]);
    add(new THREE.TorusGeometry(1, 0.05, 8, 48), dark, [0, y + 0.056, 0.004], [Math.PI / 2, 0, 0], [0.098 * H, 0.071 * H, 0.17]); add(new THREE.CapsuleGeometry(0.006, 0.085, 4, 8), wood, [0.045, y, z + 0.052], [0.2, 0, 0.12]); add(new THREE.BoxGeometry(0.017, 0.030, 0.014), dark, [0.040, y + 0.062, z + 0.062], [0.2, 0, 0.12]); add(new THREE.BoxGeometry(0.024, 0.017, 0.007), metal, [-0.03, y + 0.056, -0.070 * H]); this.group.add(g);
  }
}
