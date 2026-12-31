import * as THREE from 'three';
import { toon } from '../gfx/paint.js';
import { hems } from './shape.js';
import { SKINW } from './drawn.js';
/**
 * The climbers' bodies for the hand-painted look: the same bodies and clothes in flat washes, inked. Heads are in drawn.js.
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** the body's colours, flat, with the seams, hems, pockets and creases a cartoonist would ink. vP is the spot on the body as first sculpted. */
const BODY = /* glsl */`in float vId; in vec2 vAx,vCu; in vec3 vBn,vP; ${SKINW} uniform vec3 uShirt,uPants,uShoe,uNeck,uAr,uAd,uFo,uFd,uTh,uTd,uSh,uSd,uHemS,uHemP; uniform vec2 uSl; uniform sampler2D uClothMap; uniform float uLevel,uJacket,uChalkL,uChalkR,uBy,uK; uniform vec4 uHL,uHR; uniform vec3 uHuL,uHuR; float AA;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*saturate(dot(p-a,d)/dot(d,d))); }
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float ink(float d,float w){ return smoothstep(w+AA,w-AA*.6,abs(d))*saturate(w*2.6/AA); }
/** painted folds: tapering blades of shade (x) with a sliver of light beside each (y). They run along a, across t; m: how much the cloth is pulled here */
vec2 folds(float t,float a,float s,float m){ vec2 r=vec2(0.); if(m<.03) return r; for(int i=0;i<2;i++){ float f=i==0?17.:31.,g=s*13.+float(i)*5.; float v=(t+.018*sin(a*17.+g)+.010*sin(a*41.+g*2.))*f/uK,k=floor(v),h=h12(vec2(k,g)),c=a/(i==0?.19:.11)/uK+h*7.,q=floor(c),h2=h12(vec2(q+k*3.,g+2.)); float z=1.-abs(fract(c)-.5)*2.; z*=mix(.55,1.,h2); float x=fract(v)-.5+(h2-.5)*.25,w=.40*m*pow(z,1.4)*step(mix(.62,.12,m),h2),e=clamp(fwidth(v)*.8,.012,.4); r.x=max(r.x,smoothstep(e,-e,abs(x)-w)*smoothstep(.02,.10,w)); r.y=max(r.y,smoothstep(e,-e,abs(x+w+.11)-w*.30)*smoothstep(.05,.14,w)); } return r; }
/** drawn creases: a few tapering strokes where cloth bunches. t runs across them, a along them, m says how much it bunches here */
float crease(float t,float a,float f,float s,float m){ float v=t*f+.32*sin(a*1.7+s)+.9*(texture(uVol,vec3(a*.23+s,t*2.1,s*.37)).g-.5),k=floor(v),h=h12(vec2(k,s*7.1)); float d=abs(fract(v)-.5)/f,w=(.0010+.0022*h)*uK*m*smoothstep(.95,.15,abs(sin(a*.5+h*3.))); return smoothstep(w+AA,w-AA*.6,d)*step(.25,h)*step(.02,m)*saturate(w*2.6/AA); }`;
const BODY_MAIN = /* glsl */`float id=floor(vId+.5); vec3 p=vP; if(id>10.5||id>3.5&&id<4.5||id>5.5&&id<6.5) discard; float sh=shine(vW,n); vec3 sk=fair(),c; AA=max(length(fwidth(p))*.55,1e-5); float K=uK; vec3 q=vec3(abs(p.x),p.yz);
 if(id<.5||id>6.5&&id<7.5){ c=sk; float ch=0.;
  if(id>6.5){ bool L=p.x<0.; vec4 h=L?uHL:uHR; vec3 up=L?uHuL:uHuR; float t=dot(p,h.xyz)-h.w; vec3 bn=normalize(vBn); float gl=smoothstep(.071,.069,t)*smoothstep(-.012,-.010,t)*smoothstep(-.02,.0,dot(bn,up)+.20),st=smoothstep(.0125,.0115,abs(t-.001)); c=mix(c,vec3(.055,.058,.075),max(gl,st)); c=mix(c,uTrim,st*smoothstep(.0045,.0038,abs(t-.001))); c=mix(c,vec3(.16,.165,.19),ink(t-.066,.0022)*gl);
   ch=(L?uChalkL:uChalkR); ch=smoothstep(.50,.58,texture(uVol,p*7.).r*.55+ch*.30)*smoothstep(.085,.125,t); c=mix(c,vec3(.97,.96,.97),ch*.50); }
  o=vec4(veil(flesh(c,n,sh,.05),D,rd),0.); return; }
 float L=0.,S=0.,H=0.; // ink, and the soft shade beside it
 if(id>.5&&id<1.5&&p.y<uLevel+.004*K&&abs(p.x)<.17*K) discard;
 if(id<2.5||id>8.5&&id<9.5){ vec3 t=texture(uClothMap,vCu).rgb; vec2 xy=(t.rg-.5)*2.5; vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 a=dFdx(vCu),b=dFdy(vCu); vec3 q1p=cross(q1,n),q0p=cross(n,q0),T=q1p*a.x+q0p*b.x,B=q1p*a.y+q0p*b.y; float d=max(dot(T,T),dot(B,B)),s=d>1e-20?inversesqrt(d):0.; { float ck=(id>1.5&&id<2.5?1.3*(1.-.9*exp(-pow((p.y-uTh.y+.02)/(.075*K),2.))*step(.0,-p.z)):1.7)*(1.-.5*step(.5,id)*step(id,1.5)*exp(-pow((p.y-uBy-.075*K)/(.085*K),2.))*step(q.x,.16*K)); n=normalize(T*s*xy.x*ck+B*s*xy.y*ck+n); }; c=(id<1.5?uShirt:id<2.5?uPants:uNeck)*1.10; float front=step(p.z,.0);
  if(id<1.5){ vec3 r=q-uAr; float ta=dot(r,uAd),tf=dot(q-uFo,uFd); vec3 rr=r-uAd*ta; float ang=atan(rr.z,rr.y*uAd.x-rr.x*uAd.y),se=uSl.x>.5?tf:ta,arm=smoothstep(-.02,.01,ta)*smoothstep(.100*K,.086*K,ta>length(uFo-uAr)?length(q-uFo-uFd*tf):length(rr));
   L=max(L,ink(ta-.012*K,.0011*K)*step(uAr.y-.09*K,p.y)*step(length(rr),.11*K)); // set-in sleeve
   float cuff=se-uSl.y+mix(.013,.026,uJacket)*K,hem=uLevel+.004*K+mix(.013,.024,uJacket)*K-p.y; L=max(L,max(ink(cuff,.0010*K)*arm,ink(hem,.0010*K)*(1.-arm)));
   if(uJacket>.5){ float rb=max(step(0.,cuff)*arm,step(0.,hem)*(1.-arm)); c*=mix(1.,.80,rb); L=max(L,rb*.45*ink(fract((arm>.5?ang*.028:atan(p.x,-p.z)*.10)*260.)-.5,.12)); float col=p.y-uHemS.y+.034*K; L=max(L,ink(col+q.x*.10,.0010*K)*(1.-arm)); c*=mix(1.,.90,step(0.,col+q.x*.10)*(1.-arm));
    float zp=front*step(q.x,.0036*K); c=mix(c,uTrim,zp*(1.-arm)); L=max(L,front*(1.-arm)*ink(q.x-.0085*K,.0008*K)); L=max(L,front*(1.-arm)*ink(seg(q.xy,vec2(.048,uBy+.078*K),vec2(.090,uBy+.024*K)),.0014*K)); c=mix(c,uTrim,front*(1.-arm)*smoothstep(AA,-AA,length((p.xy-vec2(0.,uHemS.y-.062*K))/vec2(.75,1.4))-.0055*K)); }
   else { L=max(L,front*ink(hem+.004*K,.0005*K)*.7); vec2 u=p.xy-vec2(-.066*K,uAr.y-.088*K); float bx=box(u,vec2(.030,.034)*K,.006*K); L=max(L,front*(1.-arm)*max(ink(bx,.0010*K),ink(u.y-.020*K,.0008*K)*step(bx,0.))); c=mix(c,uTrim,front*(1.-arm)*smoothstep(AA,-AA,box(u-vec2(.030,-.012)*K,vec2(.0045,.0080)*K,.001*K))); }
   // across the back: a yoke, and a small peak with the sun beside it
   float bk=(1.-front)*(1.-arm); L=max(L,bk*ink(p.y-uAr.y+.030*K+q.x*q.x*.9,.0010*K)); { vec2 e=vec2(p.x,p.y-uAr.y+.108*K)/K; float m1=max(abs(e.x+.006)*1.15+e.y*.80-.022,-e.y-.018),m2=max(abs(e.x-.020)*1.05+e.y*.80-.006,-e.y-.018),sn=length(e-vec2(.025,.018))-.0075; c=mix(c,uTrim,bk*smoothstep(AA/K,-AA/K,min(min(m1,m2),sn))); }
   L=max(L,crease(tf,ang,62./K,2.3,exp(-tf*tf/(.0032*K))*uSl.x*arm)); S=max(S,exp(-tf*tf/(.0016*K))*uSl.x*arm*step(0.,sin(ang*2.+tf*60.)));
   { vec2 pc=uAr.xy+vec2(-.030,-.060)*K; float pit=exp(-dot(q.xy-pc,q.xy-pc)/(.0052*K*K)),wst=exp(-pow((p.y-uBy-.020*K)/(.050*K),2.)); // cloth gathers over the belt, pulls from the armpit, and hangs between
    float sd=p.x<0.?.37:0.; vec2 F1=folds(q.x*.80+p.y*.62,p.y-q.x*.7,.11+sd+(1.-front)*.21,max(pit,.62*wst)),F2=folds(p.y-q.x*.34,q.x*1.3+p.z,.53+sd,wst); vec2 F0=max(F1*mix(.75,1.,pit),F2*smoothstep(.25,.6,wst))*(1.-arm);
    vec2 Fa=folds(tf*.95+ang*.020,ang*.16,.83+sd,exp(-tf*tf/(.0050*K*K))),Fb=folds(ang*.055,ta*.8,.29+sd,.42); F0=mix(F0,max(Fa*smoothstep(.10,.04,abs(tf)),Fb*.8),arm); S=max(S,F0.x); H=max(H,F0.y); n=normalize(n+uSunDir*pit*1.1);
   } }
  else if(id<2.5){ vec3 r=q-uTh,z=q-uSh; float tt=dot(r,uTd),ts=dot(z,uSd); vec3 rr=ts>0.?z-uSd*ts:r-uTd*tt; float ang=atan(rr.x,-rr.z),hy=uTh.y,lg=step(hy-.02,-p.y)+smoothstep(.02,.05,tt);
   L=max(L,ink((abs(ang-1.62))*length(rr.xz),.0010*K)*step(0.,rr.x)); { float kn=exp(-pow(ts/(.060*K),2.)),an=exp(-pow((p.y-uHemP.x-.030*K)/(.050*K),2.))*step(uHemP.x,uSh.y-.1),cr=exp(-dot(q.xy-vec2(.030*K,hy-.030*K),q.xy-vec2(.030*K,hy-.030*K))/(.0050*K*K)),sd=p.x<0.?.41:0.; vec2 F0=max(folds(ts*.9+ang*.020,ang*.18,.17+sd,max(kn,an*.9))*smoothstep(.12,.4,max(kn,an)),max(folds(ang*.050,p.y*.85,.61+sd,.36)*.85,folds(q.x*.5-p.y*.9,q.x*1.2,.77+sd,cr*.6)*smoothstep(.15,.4,cr)*.6)); S=max(S,F0.x); H=max(H,F0.y); } L=max(L,ink(p.y-uHemP.x-.016*K,.0010*K)); c*=mix(1.,.88,step(p.y,uHemP.x+.016*K));
   L=max(L,front*ink(seg(q.xy,vec2(.056*K,hy+.030*K),vec2(.112*K,hy-.052*K)),.0014*K)); L=max(L,front*ink(p.x,.0009*K)*step(hy-.075*K,p.y)); { float bx=box(q.xy-vec2(.064*K,hy-.052*K),vec2(.034,.038)*K,.008*K); L=max(L,(1.-front)*ink(bx,.0011*K)); c*=mix(1.,.93,(1.-front)*smoothstep(AA,-AA,bx)); L=max(L,(1.-front)*ink(p.x,.0009*K)*step(hy-.05*K,p.y)); }
   if(uHemP.x<uSh.y-.1){ float kp=length((q.xy-uSh.xy-vec2(0.,.004))/vec2(.047,.070)/K)-1.; kp*=.050*K; L=max(L,front*ink(kp,.0011*K)); c*=mix(1.,.86,front*smoothstep(AA,-AA,kp)); L=max(L,crease(ts,ang,52./K,3.9,exp(-pow((ts+.004)/(.052*K),2.))*(1.-.75*front))); L=max(L,crease(p.y,ang,44./K,6.2,exp(-pow((p.y-uHemP.x-.045*K)/(.034*K),2.)))); }
  }
  else { float rb=ink(fract(p.y*62./K)-.5,.10); L=rb*.5; }
  c=mix(c,mix(c*vec3(.60,.55,.66),c*.72,.35),S*.80); c=mix(c,c*1.22+.012,H*(1.-S)*.75); }
 else if(id<3.5){ c=uShoe*1.12; c=mix(c,vec3(.085,.085,.105),smoothstep(.47,.53,vAx.x)); c=mix(c,uTrim,smoothstep(.09,.07,abs(vAx.x-.30))); } else if(id<5.5) c=vec3(.075,.075,.095); else if(id<8.5) c=uTrim; else c=uAccent;
 { float lu=dot(c,vec3(.3,.5,.2)); c=mix(c,mix(c*vec3(.44,.40,.52),c+vec3(.055,.050,.075),smoothstep(.060,.022,lu)),saturate(L)); } c*=tint()/max(uPL,.05); vec3 w=wash(c,n,sh,.5,.045); float rim=pow(1.-saturate(dot(n,-rd)),3.); w+=c*uPL*.22*smoothstep(.45,.6,rim)*step(.0,n.y+.3); o=vec4(veil(w,D,rd),0.);`;
/** h: the reshaped body; u: the uniforms its colours live in */
export function toonBody(h, u) {
  const J = h.o.J, m = hems(h.o), v3 = (a) => ({ value: new THREE.Vector3(...a) }), dir = (a, b) => v3(nrm(sub(J[b], J[a]))), long = m.shirt[2] > Math.hypot(...sub(J.foreR, J.armR)) + 0.05, K = h.o.H / 1.6;
  const top = long ? h.o.sleeve : m.shirt[2];
  return toon(['in vec4 aId; in vec3 aP; out float vId; out vec2 vAx,vCu; out vec3 vBn,vP; uniform float uTime,uGust,uHgt,uFlap,uBy; uniform vec3 uWindDir;', '', 'vId=aId.x; vAx=aId.yz/255.; vCu=uv; vBn=normal; vP=aP; if(aId.x>.5&&aId.x<2.5){ float lo=aId.x<1.5?smoothstep(.72,.50,aP.y/uHgt)*step(abs(aP.x),uHgt*.13)+.25*smoothstep(.10,.26,abs(aP.x)/uHgt):.35,ph=uTime*(9.+7.*uGust); lo*=smoothstep(.012,.06,abs(aP.y-uBy)); float fl=sin(ph+aP.y*31.+aP.x*17.)*.55+sin(ph*1.7+aP.y*53.-aP.z*41.)*.45; vW+=(vN*fl+uWindDir)*lo*uFlap*(.0006+.0085*uGust); }'], [BODY, BODY_MAIN], { ...u, uAr: v3(J.armR), uAd: dir('armR', 'foreR'), uFo: v3(J.foreR), uFd: dir('foreR', 'handR'), uTh: v3(J.thighR), uTd: dir('thighR', 'shinR'), uSh: v3(J.shinR), uSd: dir('shinR', 'footR'), uHemS: v3(m.shirt), uLevel: { value: m.level }, uHemP: v3([...m.pants, 0]), uSl: { value: new THREE.Vector2(long ? 1 : 0, top) }, uK: { value: K } });
}
