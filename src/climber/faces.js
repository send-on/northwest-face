/**
 * Four drawn faces, each its own design: the shape of the head, and how the eyes, brows, nose and mouth are drawn on it.
 * Head space: metres, y up from the line of the eyes, -z ahead.
 */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (p, c, r) => { const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], a = Math.hypot(x / r[0], y / r[1], z / r[2]), b = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2])); return b < 1e-9 ? -Math.min(...r) : (a * (a - 1)) / b; };
const cone = (p, a, b, ra, rb) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - (ra + (rb - ra) * t); };

/**
 * skull: half size; face: half size of the front; chin: [height, how far forward, how blunt]; jaw: [half width, height, thickness, how full between corner and chin] at its corner; cheek: [out, height, size]
 * nose: [height of the tip, how far it stands out, thickness]; neck: its radius; collar: how it widens, how far down it runs, wider still across, and set back, to fill the collar
 * eye: [from the middle, height, half width]; lid: [inner corner, highest, outer corner, where the peak is]; soft: how round the lid is toward each corner, and how deep and where the lower lid hangs
 * lash: [thickness, length of the flick, small lashes, height of the crease]; iris: [half width, half height, across, up]; brow: [height, tilt, arch, thickness]; brow2: [half length, how blunt inside, nose line, ear]
 * mouth: [height, half width, curve, crooked]; grin: [how far it opens, teeth, blush, lip]
 */
export const FACES = {
  // Judy: a round, quick face; big bright eyes that tip up at the corners; short lifted brows; a wide open smile
  f1: { skull: [0.0745, 0.0785, 0.0860], face: [0.0640, 0.064, 0.064], chin: [-0.0880, -0.0570, 0.0100], jaw: [0.0490, -0.0380, 0.0220, 0.0085], cheek: [0.0340, -0.0290, 0.0270], nose: [-0.0350, 0.0045, 0.0038], neck: 0.0290, collar: [0.42, 0.040, 0, 0.011],
    eye: [0.0338, -0.0050, 0.0204], lid: [-0.0052, 0.0158, 0.0036, -0.06], soft: [2.3, 2.5, 0.0150, 0.10], lash: [0.0034, 0.0066, 1, 0.0050], iris: [0.0121, 0.0162, -0.0004, 0.0006], brow: [0.0312, 0.0010, 0.0028, 0.00150], brow2: [0.0140, 0.55, 0, 0.0138], mouth: [-0.0600, 0.0118, 0.0034, 0], grin: [0.0086, 0.2, 0.70, 0.2], i0: [0.070, 0.026, 0.012], i1: [0.66, 0.29, 0.085] },
  // Sophia: a long slim oval; low-lidded almond eyes with long lashes; fine level brows; a small quiet mouth
  f2: { skull: [0.0730, 0.0785, 0.0860], face: [0.0590, 0.070, 0.064], chin: [-0.0985, -0.0590, 0.0085], jaw: [0.0440, -0.0470, 0.0185, 0.0070], cheek: [0.0310, -0.0330, 0.0230], nose: [-0.0410, 0.0065, 0.0038], neck: 0.0280, collar: [0.46, 0.040, 0, 0.011],
    eye: [0.0322, -0.0030, 0.0212], lid: [-0.0036, 0.0098, -0.0020, -0.14], soft: [2.0, 1.75, 0.0100, 0.20], lash: [0.0033, 0.0086, 2, 0.0036], iris: [0.0104, 0.0136, 0.0002, 0.0004], brow: [0.0262, 0.0004, 0.0018, 0.00110], brow2: [0.0190, 0.35, 0.30, 0.0132], mouth: [-0.0690, 0.0086, 0.0018, 0], grin: [0, 0, 0.35, 1], i0: [0.034, 0.018, 0.042], i1: [0.33, 0.21, 0.40] },
  // Oliver: a lean face and a narrow chin; cool slanting eyes under fine straight brows; one side of the mouth lifts
  m1: { skull: [0.0745, 0.0785, 0.0870], face: [0.0590, 0.074, 0.066], chin: [-0.1140, -0.0640, 0.0100], jaw: [0.0475, -0.0560, 0.0195, 0.0065], cheek: [0.0320, -0.0380, 0.0220], nose: [-0.0480, 0.0085, 0.0044], neck: 0.0400, collar: [0.42, 0.074, 0.36, 0.026],
    eye: [0.0312, -0.0010, 0.0196], lid: [-0.0050, 0.0064, 0.0034, 0.10], soft: [1.5, 1.8, 0.0066, 0.28], lash: [0.0028, 0.0050, 0, 0.0030], iris: [0.0080, 0.0102, 0.0004, 0.0008], brow: [0.0176, 0.0050, 0.0008, 0.00190], brow2: [0.0215, 0.75, 1, 0.0148], mouth: [-0.0780, 0.0135, 0.0004, 0.0040], grin: [0, 0, 0, 0.5], i0: [0.020, 0.026, 0.034], i1: [0.26, 0.40, 0.46] },
  // David: a broad square jaw; open steady eyes under heavy brows; a toothy grin
  m2: { skull: [0.0760, 0.0785, 0.0870], face: [0.0635, 0.073, 0.067], chin: [-0.1090, -0.0635, 0.0165], jaw: [0.0545, -0.0600, 0.0225, 0.0095], cheek: [0.0360, -0.0360, 0.0250], nose: [-0.0450, 0.0085, 0.0056], neck: 0.0440, collar: [0.05, 0.040, 0, 0.013],
    eye: [0.0336, -0.0020, 0.0186], lid: [-0.0032, 0.0094, 0.0000, -0.10], soft: [2.1, 1.9, 0.0082, 0.05], lash: [0.0030, 0.0038, 0, 0.0038], iris: [0.0088, 0.0114, -0.0002, 0.0006], brow: [0.0206, 0.0022, 0.0022, 0.00310], brow2: [0.0200, 0.95, 0.8, 0.0155], mouth: [-0.0745, 0.0165, 0.0030, 0.0010], grin: [0.0068, 1, 0.12, 0.3], i0: [0.046, 0.022, 0.012], i1: [0.44, 0.23, 0.10] },
};

/** distance to the surface of a head, without ears */
export function solid(F) {
  const S = F.skull, C = F.chin, J = F.jaw, K = F.cheek, N = F.nose, W = F.face, fz = -0.0155;
  return (p) => {
    const q = [Math.abs(p[0]), p[1], p[2]]; let d = ell(q, [0, 0.0335, 0.0165], S);
    d = smin(d, ell(q, [0, -0.006, fz], W), 0.030);
    const jc = [J[0] - J[2] * 0.75, J[1], -0.010], ch = [C[2] * 0.45, C[0] + C[2], C[1]], md = [(jc[0] + ch[0]) * 0.5 + J[3], (jc[1] + ch[1]) * 0.5 - J[3] * 0.55, (jc[2] + ch[2]) * 0.5 - 0.004], mr = (J[2] + C[2]) * 0.5;
    let j = Math.min(cone(q, jc, md, J[2], mr), cone(q, md, ch, mr, C[2])); j = smin(j, cone(q, [J[0] - J[2] * 0.60, J[1] + 0.012, -0.002], [0.0520, 0.010, 0.006], J[2] * 0.85, 0.014), 0.024);
    j = smin(j, cone(q, [0, -0.034, -0.0440], [0, C[0] + C[2] * 1.1, C[1] + 0.001], 0.0330, C[2]), 0.034); j = smin(j, ell(q, [0.013, F.mouth[0] + 0.006, C[1] + 0.012], [0.0290, 0.0260, 0.0265]), 0.022); d = smin(d, j, 0.030);
    d = smin(d, ell(q, [K[0], K[1], -0.0430], [K[2], K[2] * 0.9, K[2]]), 0.020);
    d += 0.0030 * Math.exp(-(((q[0] - F.eye[0]) / 0.017) ** 2) - ((q[1] - 0.001) / 0.014) ** 2) * (p[2] < -0.03 ? 1 : 0); // the eyes sit back a little
    if (p[2] < -0.04) { d = smin(d, cone(q, [0, 0.004, -0.0735], [0, N[0], -0.0790 - N[1]], N[2] * 0.7, N[2]), 0.013); d = smin(d, ell(q, [0, F.mouth[0] + 0.001, C[1] - 0.0165], [0.013, 0.0085, 0.0062]), 0.012); }
    return d;
  };
}
/** from o along the unit d, how far to the surface */
export const reach = (f, o, d) => { let t = 0; for (let i = 0; i < 40; i++) { const e = -f([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]); t += e * 0.92; if (Math.abs(e) < 2e-5) break; } return t; };
export const slope = (f, p, e = 6e-4) => { const g = [0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return f(a) - f(b); }), l = Math.hypot(...g) || 1; return g.map((x) => x / l); };

/** the drawing itself, for the shader */
export const DRAW = /* glsl */`uniform vec4 uD[9]; uniform vec3 uI0,uI1;
float lid(float x,vec3 c,float xm,vec2 pw){ bool a=x<xm; float u=min(a?(xm-x)/(xm+1.):(x-xm)/(1.-xm),1.),b=a?c.x:c.z; return b+(c.y-b)*(1.-pow(max(u,1e-4),a?pw.x:pw.y)); }
float seg(vec2 p,vec2 a,vec2 b,float r0,float r1){ vec2 d=b-a; float t=saturate(dot(p-a,d)/dot(d,d)); return length(p-a-d*t)-mix(r0,r1,t); }
/** a stroke that bows by k at its middle and thins to a point */
float flick(vec2 p,vec2 a,vec2 b,float k,float r){ vec2 d=b-a,m=(a+b)*.5+vec2(-d.y,d.x)*k; float e=1e3; vec2 q=a; for(int i=1;i<=4;i++){ float t=float(i)*.25; vec2 w=mix(mix(a,m,t),mix(m,b,t),t); e=min(e,seg(p,q,w,r*(1.25-t),r*(1.-t))); q=w; } return e; }`;
export const DRAW_MAIN = /* glsl */`
 float s=p.x<0.?-1.:1.,aw=uD[0].z,bl=saturate(uBlink); bl=bl*bl*(3.-2.*bl); vec2 e=vec2(p.x*s-uD[0].x,p.y-uD[0].y); float x=e.x/aw,cx=clamp(x,-1.,1.); vec3 lc=uD[1].xyz; float xm=uD[1].w; vec2 pw=uD[2].xy; float sm=uSmile*.0016;
 vec3 loC=vec3(lc.x,-uD[2].z+sm,lc.z); float low=lid(cx,loC,uD[2].w,vec2(2.6,2.2)),up=lid(cx,lc,xm,pw); up=mix(up,low+(up-low)*.80,uTired*.6); float full=up; up=mix(up,low+.0004,bl);
 float gs=(lid(min(cx+.03,1.),lc,xm,pw)-lid(max(cx-.03,-1.),lc,xm,pw))/(.06*aw)*(1.-bl),sk1=inversesqrt(1.+gs*gs*.7);
 // the shaded lid above, and the light that catches below the eye
 { float a=smoothstep(uD[3].w+.0012,uD[3].w*.4,e.y-full)*smoothstep(-.001,.001,e.y-up)*smoothstep(1.15,.7,abs(x-.05)); c=mix(c,c*vec3(.80,.62,.60),a*front*.55); }
 float in1=smoothstep(-aa,aa,(up-e.y)*sk1)*smoothstep(-aa,aa,e.y-low)*smoothstep(1.02,.99,abs(x))*front;
 if(in1>0.){ vec3 w=mix(vec3(1.,.995,.99),vec3(.66,.68,.86),smoothstep(-.0062,-.0036,e.y-up)*.9); w=mix(w,w*vec3(.93,.86,.88),smoothstep(.72,1.,abs(x)));
  vec2 rr=uD[4].xy,ic=uD[4].zw+uGaze*vec2(s,1.)*vec2(.0048,.0036); vec2 i=(e-ic)/rr; float r=length(i),ia=aa/rr.x,far=smoothstep(.07,.26,ia); float ux=i.x*s,an=atan(i.y,ux);
  vec3 ir=mix(uI0*1.6,uI1*.62,smoothstep(.45,-.25,i.y)); ir=mix(ir,uI1*1.25+.05,smoothstep(-.05,-.75,i.y)*smoothstep(1.,.70,r)); // dark above, lit below
  float ray=.5+.5*sin(an*19.+sin(an*7.)*2.); ir*=mix(1.,.74+.42*ray,smoothstep(.38,.60,r)*smoothstep(.98,.80,r)*(1.-far)); // spokes
  ir=mix(ir,uI0*.55,smoothstep(.80-ia,.86+ia,r)); ir=mix(ir,vec3(.010,.006,.014),smoothstep(ia,-ia,length((i-vec2(0.,.06))*vec2(1.18,.92))-.42)); ir=mix(ir,uI0*.35,smoothstep(-.0052,-.0022,e.y-up)*.85); // pupil, and the lid's shadow
  w=mix(w,ir,smoothstep(ia,-ia,r-1.));
  float h1=max(length((vec2(ux,i.y)-vec2(-.40,.36))*vec2(1.,.72))-.27,-(ux+i.y*.25+.72)),h2=length((vec2(ux,i.y)-vec2(.42,-.46))*vec2(1.,.8))-.13,h3=abs(length(vec2(ux,i.y)-vec2(-.02,.02))-.70)-.035; h3=max(h3,-(-i.y-.42)); w=mix(w,vec3(1.10),max(smoothstep(ia,-ia,h1),smoothstep(ia,-ia,h2)*.85)*smoothstep(.24,.08,ia)); w=mix(w,uI1*1.5+.18,smoothstep(ia,-ia,h3)*.55*(1.-far)); c=mix(c,w*K,in1); }
 { float th=uD[3].x*mix(.34,1.,smoothstep(-1.,.35,x))*mix(1.,.75,bl); vec2 oc=vec2(aw,mix(lc.z,low,bl)); // upper lash: fine at the nose, heavy outside, then a flick
  float d=max(-(e.y-up+th*.30),e.y-up-th)*sk1; d=max(d,(abs(x)-1.)*aw); d=min(d,flick(e,oc+vec2(-aw*.14,th*.36),oc+vec2(uD[3].y,uD[3].y*mix(uD[3].z>1.5?.30:.62,-.25,bl)),-.18,th*.80));
  if(uD[3].z>.5){ d=min(d,flick(e,vec2(aw*.62,mix(lid(.62,lc,xm,pw),low,bl)+th*.6),vec2(aw*.62+uD[3].y*.72,mix(lid(.62,lc,xm,pw)+uD[3].y*.74,low-.001,bl)),-.22,.0010)); }
  if(uD[3].z>1.5){ d=min(d,flick(e,vec2(aw*.22,up*0.+mix(lid(.22,lc,xm,pw),low,bl)+th*.7),vec2(aw*.22+.0040,mix(lid(.22,lc,xm,pw)+.0064,low-.001,bl)),-.22,.0008)); d=min(d,flick(e,oc+vec2(-aw*.20,-.0016),oc+vec2(.0022,-.0050),.18,.0008)); }
  c=mix(c,ink*K,smoothstep(aa,-aa,d)*front);
  float lt=.00036+.00050*smoothstep(-.2,1.,x),dl=max(abs(e.y-low+lt*.5)-lt,(abs(x-.42)-.60)*aw); c=mix(c,mix(ink*1.5,c*vec3(.55,.34,.32),.35)*K,smoothstep(aa,-aa,dl)*front*(1.-bl)*.9);
  float cr=max(abs(e.y-(full+uD[3].w))-.00040*smoothstep(1.,.2,abs(x-.1)),(abs(x-.06)-.80)*aw); c=mix(c,c*vec3(.52,.32,.31),smoothstep(aa,-aa,cr)*front*.85*(1.-.6*bl)); }
 // brows
 { float hl=uD[6].x,t=(p.x*s-uD[0].x+.0005)/hl,y=uD[0].y+uD[5].x+uD[5].y*t+uD[5].z*(1.-t*t)+uSmile*.0010; float w=uD[5].w*mix(uD[6].y,1.,smoothstep(-1.,-.45,t))*mix(1.,.12,smoothstep(-.1,1.,t)); float g2=(uD[5].y-2.*uD[5].z*t)/hl; float d=max((abs(p.y-y)-w)*inversesqrt(1.+g2*g2),(abs(t)-1.)*hl); c=mix(c,mix(ink,uHair*1.25,.55)*K,smoothstep(aa,-aa,d)*front); }
 // nose: a small shadow to one side, and a line down the bridge for the sharper ones
 { float ny=uD[7].w,ln=uD[6].z; float a=length((p-vec2(.0034,ny-.0010))/vec2(1.15,.80))-.0030; a=max(a,-(length(p-vec2(-.0008,ny+.0016))-.0030)); c=mix(c,c*vec3(.72,.50,.47),smoothstep(aa,-aa,a)*front*.80); float u=flick(p,vec2(.0044,mix(ny+.016,-.004,ln)),vec2(.0068,ny+.0015),-.10,mix(.00001,.00072,ln)); c=mix(c,c*vec3(.58,.38,.36),smoothstep(aa,-aa,u)*front*ln*.9); float v=seg(p,vec2(-.0022,ny-.0030),vec2(.0030,ny-.0034),.0003,.0006); c=mix(c,c*vec3(.45,.27,.26),smoothstep(aa,-aa,v)*front*.85); float h=length((p-vec2(-.0010,ny+.0040))*vec2(1.5,1.))-.0014; c=mix(c,c*1.10+.03,smoothstep(aa,-aa,h)*front*.7); }
 // mouth
 { vec2 m=p-vec2(0.,uD[7].x); float open=uD[8].x*smoothstep(.12,.42,uSmile),w=uD[7].y*(1.+.16*uSmile),t=m.x/w,tt=min(t*t,1.),cv=uD[7].z*(.55+.9*uSmile),ck=uD[8].z*(.6+uSmile); float ln=cv*(tt-.35)+ck*smoothstep(-.2,1.,t)*.8; vec3 lk=vec3(.26,.075,.075);
  float g2=(2.*cv*t)/w,sq=inversesqrt(1.+g2*g2),lt=max((abs(m.y-ln)-(.00052+.00040*smoothstep(.4,1.,abs(t))))*sq,(abs(t)-1.)*w);
  if(open>.0004){ float lo=ln-open*(1.-pow(tt,1.4)); float d=max(max(m.y-ln,lo-m.y),(abs(t)-.97)*w),a=smoothstep(aa,-aa,d)*front,v=(ln-m.y)/max(open,1e-4); vec3 mc=mix(vec3(.40,.075,.095),vec3(.88,.38,.37),smoothstep(.02,-.02,length(vec2(t*.9,(v-1.05)*.8))-.52)*(1.-uD[8].y)); float te=mix(.20,.62*(1.-tt*.35),uD[8].y); mc=mix(mc,vec3(1.,.99,.975),smoothstep(aa,-aa,(v-te)*open)*step(abs(t),.9)); mc=mix(mc,mc*vec3(.80,.74,.78),smoothstep(.09,.0,v)); c=mix(c,mc*K,a); lt=min(lt,max((abs(m.y-lo)-.00055)*.9,(abs(t)-.97)*w)); }
  c=mix(c,lk*K,smoothstep(aa,-aa,lt)*front); float lp=length((m-vec2(ck*.4,ln*0.-.0030-open))/vec2(1.9,.62))-.0024; c=mix(c,mix(c,uLip*1.15*K,.55),smoothstep(aa*2.+.0006,-aa,lp)*front*uD[8].w*.55*step(open,.0004)); float ul=length((m-vec2(ck*.4+.0005,-.0072-open*1.15))/vec2(2.3,.55))-.0020; c=mix(c,c*vec3(.80,.62,.59),smoothstep(aa,-aa,ul)*front*.75); }`;
export const drawing = (F) => [[F.eye[0], F.eye[1], F.eye[2], 0], F.lid, F.soft, F.lash, F.iris, F.brow, [F.brow2[0], F.brow2[1], F.brow2[2], 0], [F.mouth[0], F.mouth[1], F.mouth[2], F.nose[0]], [F.grin[0], F.grin[1], F.mouth[3], F.grin[3]]];
