/* The Block: a rainy night street drawn with plain WebGL2. No libraries. */
(function () {
  'use strict';

  /* ---------- small math ---------- */
  const M = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    ident() { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
    tr(x, y, z) { const m = M.ident(); m[12] = x; m[13] = y; m[14] = z; return m; },
    sc(x, y, z) { const m = M.ident(); m[0] = x; m[5] = y; m[10] = z; return m; },
    ry(a) { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; },
    rx(a) { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; },
    rz(a) { const m = M.ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; },
    chain() { let o = arguments[0]; for (let i = 1; i < arguments.length; i++) o = M.mul(o, arguments[i]); return o; }
  };
  const V = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  };
  const rgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  /* ---------- shaders ---------- */
  const COMMON = `#version 300 es
precision highp float;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
const vec3 FOG=vec3(.085,.052,.11);
`;

  const SURF_VS = `#version 300 es
in vec2 aPos; uniform mat4 uVP, uM; out vec2 vUv; out vec3 vW;
void main(){ vec4 w=uM*vec4(aPos,0.,1.); vW=w.xyz; vUv=aPos; gl_Position=uVP*w; }`;

  const SURF_FS = COMMON + `
in vec2 vUv; in vec3 vW; out vec4 o;
uniform int uMode; uniform vec3 uColor, uColor2; uniform vec2 uSize; uniform vec4 uUV;
uniform sampler2D uTex; uniform float uTime, uGlow; uniform vec3 uCam;
uniform vec3 uLP[8], uLC[8];
uniform sampler2D uMask; uniform float uFogK, uMaskOn;
uniform sampler2D uWall; uniform float uWallOn, uTile;
float luma(vec3 v){ return dot(v,vec3(.299,.587,.114)); }
vec3 lit(vec3 base){
  vec3 l=vec3(.34,.27,.44);
  for(int i=0;i<8;i++){ vec3 d=uLP[i]-vW; l+=uLC[i]*(1.15/(1.+dot(d,d)*.34)); }
  l+=vec3(.20,.13,.08)*smoothstep(7.,0.,vW.y);
  return base*l;
}
float arch(){ return vUv.y*uSize.y-(uSize.y-uSize.x*.5); }
bool outsideArch(){ float y=arch(); return y>0. && length(vec2((vUv.x-.5)*uSize.x,y))>uSize.x*.5; }
vec3 fog(vec3 c){ float d=length(vW-uCam); return mix(c,FOG,smoothstep(34.,105.,d)); }
void main(){
  vec2 p=vUv*uSize; vec3 c=uColor; float a=1.;
  if(uMode==0){ if(uWallOn>.5){ vec3 t=texture(uWall,p/1.7+vW.xz*.13).rgb, av=textureLod(uWall,vec2(.5),12.).rgb; c*=mix(1.,luma(t)/max(luma(av),.05),.75); } c=lit(c); }
  else if(uMode==21){ float d=length(vUv-.5)*2.; a=(1.-smoothstep(.15,1.,d))*uGlow; c=vec3(0.); }
  else if(uMode==22){ /* photographed wall, tinted to the shop's colour */
    if(uUV.z>.5&&abs(vUv.x-.5)*2.>1.-vUv.y) discard;
    vec2 wuv=p/uTile; if(uUV.x>.5) wuv=wuv.yx;
    vec3 t=texture(uWall,wuv).rgb, av=textureLod(uWall,vec2(.5),12.).rgb;
    float la=max(luma(av),.05);
    vec3 det=mix(vec3(luma(t)/la), t/max(av,vec3(.05)), .4);
    float relief=(luma(t)-luma(texture(uWall,wuv+vec2(0.,.007)).rgb))/la;
    c=uColor*1.55*det*max(.4,1.+relief*.45);
    c*=1.-.22*smoothstep(.5,.92,noise(vec2(p.x*2.6,p.y*.32)));
    c*=.55+.45*smoothstep(0.,1.7,vW.y);
    c=lit(c); }
  else if(uMode==1){ /* brick */
    vec2 b=p/vec2(.46,.17); b.x+=step(1.,mod(b.y,2.))*.5; vec2 f=fract(b);
    float mortar=step(f.x,.05)+step(f.y,.12);
    float v=hash(floor(b));
    c=uColor*(.78+.4*v); c=mix(c,uColor*.45,min(mortar,1.));
    c=lit(c); }
  else if(uMode==2){ /* shop window: the site itself */
    vec2 uv=vec2(vUv.x,1.-vUv.y)*uUV.zw+uUV.xy;
    c=texture(uTex,uv).rgb;
    if(uFogK>.001){
      float wiped=uMaskOn>.5?texture(uMask,vec2(vUv.x,1.-vUv.y)).r:0.;
      /* mist and drops stay in a band round the glass, thinnest at the top (the DRAFT banner) and bottom (the buttons) */
      float near_=min(min(vUv.x,1.-vUv.x)*uSize.x,min(vUv.y*3.,(1.-vUv.y)*6.)*uSize.y);
      float frame=1.-smoothstep(.02,.22,near_);
      float mist=uFogK*frame*(.74+.34*noise(p*2.3+vec2(0.,uTime*.04))+.2*noise(p*7.));
      /* drops that run down and leave a clear track */
      float col=floor(p.x*3.1), hc=hash(vec2(col,4.));
      float head=1.12-fract(uTime*(.035+.07*hc)+hc*7.)*1.5;
      float cx=fract(p.x*3.1)-.5+.12*sin(vUv.y*19.+col);
      float on=step(.55,hash(vec2(col,9.)));
      float track=on*smoothstep(.2,.02,abs(cx))*step(head,vUv.y)*smoothstep(head+.42,head,vUv.y);
      mist*=(1.-wiped)*(1.-.8*track);
      vec3 misty=mix(textureLod(uTex,uv,4.6).rgb,vec3(.70,.68,.84),.44);
      c=mix(c,misty,clamp(mist,0.,.92));
      /* beads of water, each one a tiny lens */
      vec2 g=p*vec2(6.5,5.); vec2 id=floor(g); vec2 f=fract(g)-.5-(vec2(hash(id+3.1),hash(id+5.7))-.5)*.45;
      float r=.08+.13*hash(id+9.);
      float bead=step(.7,hash(id))*smoothstep(r,r*.55,length(f*vec2(1.,.85)));
      float run=on*smoothstep(.075,.05,length(vec2(cx/3.1,(vUv.y-head)*uSize.y*.75)));
      float drop=max(bead,run)*min(1.,uFogK*1.6)*frame*(1.-wiped);
      if(drop>0.){
        vec2 bend=run>bead?vec2(cx*.1,(vUv.y-head)*.4):f*.07;
        c=mix(c,texture(uTex,uv-bend*vec2(1.,-1.)).rgb*1.08,drop);
        c+=drop*smoothstep(r*.7,0.,length(f+vec2(r*.35,-r*.35)))*.45;
      }
    }
    float sheen=smoothstep(.16,0.,abs(vUv.x+vUv.y*.55-.95-.1*sin(uTime*.21)))*.07;
    float edge=smoothstep(0.,.07,min(min(vUv.x,1.-vUv.x)*uSize.x,min(vUv.y,1.-vUv.y)*uSize.y));
    c=c*(.86+.14*uGlow)*(.72+.28*edge)+sheen; c=fog(c); }
  else if(uMode==3){ /* striped awning with scalloped hem */
    float s=step(.5,fract(p.x/.62));
    c=mix(uColor,uColor2,s);
    if(uUV.x>.5){ float u=fract(p.x/.31)-.5; float hem=.55*(1.-sqrt(max(0.,1.-u*u*4.))); if(vUv.y<hem) discard; c*=.8; }
    else c*=.72+.45*vUv.y;
    c=lit(c)*1.12; }
  else if(uMode==4){ /* neon sign texture */
    vec4 t=texture(uTex,vec2(vUv.x,1.-vUv.y));
    float fl=1.; if(uUV.x>.5){ float n=hash(vec2(floor(uTime*13.),3.)); fl=(fract(uTime*.13)<.06&&n<.5)?.55:1.; }
    c=t.rgb*(.92+.35*uGlow)*fl; a=t.a; }
  else if(uMode==5){ /* soft glow, additive */
    float d=length(vUv-.5)*2.; a=pow(max(0.,1.-d),2.2)*uGlow; c=uColor; }
  else if(uMode==19){ /* volumetric streetlamp cone + dust motes */
    float y=1.-vUv.y; float w=mix(.06,.48,y);
    float side=smoothstep(w,w*.2,abs(vUv.x-.5));
    float fall=smoothstep(0.,.12,y)*pow(1.-y,1.45);
    float mote=pow(noise(vUv*vec2(14.,18.)+vec2(sin(uTime*.4)*.6,-uTime*.28)),3.5)*1.4;
    a=side*fall*(.16+mote)*uGlow; c=uColor; }
  else if(uMode==20){ /* drifting vent steam / mist */
    vec2 q=vUv*vec2(2.6,3.2)-vec2(sin(uTime*.22+uUV.x)*.25,uTime*.18);
    float m=noise(q)*.6+noise(q*2.3+4.1)*.4;
    float edge=smoothstep(0.,.35,vUv.x)*smoothstep(1.,.65,vUv.x)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.15,vUv.y);
    a=smoothstep(.38,.82,m)*edge*uGlow; c=uColor; }
  else if(uMode==6){ /* far skyline */
    vec2 g=p/vec2(.9,1.25); vec2 f=fract(g); float h=hash(floor(g)+uUV.xy);
    float w=step(.3,f.x)*step(f.x,.7)*step(.35,f.y)*step(f.y,.72)*step(.84,h);
    c=mix(uColor,FOG*1.1,smoothstep(14.,0.,vW.y));
    c+=w*mix(vec3(1.,.66,.34),vec3(.55,.7,1.),step(.95,h))*.34; }
  else if(uMode==7){ c=uColor*(1.+.3*uGlow); c=fog(c); }
  else if(uMode==8){ /* upstairs window: flat, arched (uUV.y) or round (uUV.z) */
    if(uUV.y>.5&&outsideArch()) discard;
    if(uUV.z>.5&&length(vUv-.5)>.5) discard;
    float on=uUV.x;
    vec3 warm=mix(vec3(.55,.27,.12),vec3(1.,.72,.38),vUv.y);
    c=mix(vec3(.05,.045,.09)+vec3(.09,.07,.12)*vUv.y, warm, on);
    float m=step(abs(vUv.x-.5)*uSize.x,.028)+step(abs(vUv.y-.56)*uSize.y,.028);
    float curtain=on*smoothstep(.34,.0,vUv.x)*.5;
    c*=1.-curtain; c=mix(c,vec3(.04,.03,.05),min(m,1.)); }
  else if(uMode==9){ /* barber pole */
    float x=vUv.x*2.-1.; float ang=asin(clamp(x,-1.,1.));
    float s=fract(p.y*1.7+ang*.477-uTime*.55);
    c= s<.25?vec3(.86,.1,.16): s<.5?vec3(.95): s<.75?vec3(.12,.27,.7):vec3(.95);
    c*=.45+.65*sqrt(max(0.,1.-x*x)); c+=pow(max(0.,1.-abs(x+.35)*4.),2.)*.3; }
  else if(uMode==10){ /* four point sparkle, additive */
    vec2 q=abs(vUv-.5)*2.; float s=sqrt(q.x)+sqrt(q.y);
    float tw=.55+.45*sin(uTime*2.2+uUV.x*6.28);
    a=smoothstep(1.,.55,s)*tw; c=uColor; }
  else if(uMode==11){ /* hazard stripes */
    c=mix(uColor,uColor2,step(.5,fract((p.x+p.y)/.42))); c=lit(c); }
  else if(uMode==13){ float d=length(vUv-.5)*2.; if(d>1.) discard; c=mix(vec3(1.,.97,.86),uColor,d*d); if(uUV.x>.5) c*=.82+.22*sin(uTime*3.2+uUV.y); }
  else if(uMode==14){ /* ribbed metal (uUV.x=0) or wood planks (uUV.x=1) */
    float q=uUV.x>.5?p.y/.27:p.x/.23; float f=fract(q);
    c=uColor*(.74+.5*sin(f*3.14159)); if(uUV.x>.5) c*=(.9+.2*hash(vec2(floor(q),1.)))*(1.-.45*step(f,.07));
    c=lit(c); }
  else if(uMode==15){ if(outsideArch()) discard; c=lit(uColor); }
  else if(uMode==16){ /* gable */
    if(abs(vUv.x-.5)*2.>1.-vUv.y) discard;
    vec2 b=p/vec2(.46,.17); b.x+=step(1.,mod(b.y,2.))*.5; vec2 f=fract(b);
    c=uColor*(.78+.4*hash(floor(b))); c=mix(c,uColor*.45,min(step(f.x,.05)+step(f.y,.12),1.)); c=lit(c); }
  else if(uMode==17){ /* glazed tile */
    vec2 b=p/vec2(.42,.3); vec2 f=fract(b);
    c=uColor*(.85+.35*hash(floor(b))); c=mix(c,uColor*.4,min(step(f.x,.04)+step(f.y,.05),1.));
    c=lit(c)+vec3(.035)*smoothstep(.55,1.,f.y)*hash(floor(b)+7.); }
  else if(uMode==18){ /* painted stucco */
    c=lit(uColor*(.86+.3*noise(p*5.)*noise(p*1.3+4.))); }
  else if(uMode==12){ /* door glass with warm room behind */
    vec3 warm=mix(uColor*.25,vec3(1.,.74,.45)*.62,pow(vUv.y,1.6));
    float frame=step(min(vUv.x,1.-vUv.x)*uSize.x,.07)+step(min(vUv.y,1.-vUv.y)*uSize.y,.09)+step(abs(vUv.y-.42)*uSize.y,.035);
    c=mix(warm,uColor*.35,min(frame,1.));
    float handle=step(abs(p.x-uSize.x*.8),.028)*step(abs(p.y-uSize.y*.45),.24);
    c=mix(c,vec3(.95,.82,.5),handle); c+=uGlow*.08; }
  if(uMode!=2&&uMode!=5&&uMode!=10&&uMode!=4&&uMode!=7&&uMode!=13) c=fog(c);
  o=vec4(c,a);
}`;

  const FLOOR_FS = COMMON + `
in vec2 vUv; in vec3 vW; out vec4 o;
uniform sampler2D uRefl; uniform vec2 uRes; uniform float uTime, uRain; uniform vec3 uCam;
uniform vec3 uLP[8], uLC[8]; uniform vec4 uRip[10];
uniform sampler2D uPave, uRoad; uniform float uArcR;
vec2 drops(vec2 p, float t){
  vec2 n=vec2(0.);
  for(int k=0;k<2;k++){
    vec2 q=p*(k==0?1.25:2.1)+float(k)*17.3; vec2 i=floor(q), f=fract(q)-.5;
    float h=hash(i); float ph=fract(t*(.7+.5*h)+h*7.);
    vec2 c=f-(vec2(hash(i+1.7),hash(i+9.1))-.5)*.4;
    float d=length(c), r=ph*.42;
    float w=sin((d-r)*46.)*smoothstep(.09,0.,abs(d-r))*(1.-ph);
    n+=(c/(d+1e-4))*w;
  }
  return n;
}
void main(){
  vec2 p=vW.xz;
  vec2 rel=p-vec2(0.,uArcR); float rr=length(rel), th=atan(rel.x,-rel.y);
  float curbR=uArcR-3.05;
  float walk=smoothstep(curbR-.015,curbR+.015,rr);
  float curb=step(abs(rr-curbR),.11);
  float gut=smoothstep(.55,0.,curbR-.11-rr)*step(rr,curbR-.11);
  vec3 pave=texture(uPave,vec2(th*uArcR,rr)/2.3).rgb, road=texture(uRoad,p/3.4).rgb;
  float pud=smoothstep(.45,.70,noise(p*.23)*.65+noise(p*.61)*.35+gut*.16)*(1.-curb)*(1.-walk*.4);
  vec2 n=(vec2(noise(p*2.1+uTime*.06),noise(p*2.1+31.-uTime*.05))-.5)*.004;
  n+=(vec2(road.r,road.g*.9)-.3)*.008*(1.-pud)*(1.-walk);
  n+=drops(p,uTime)*.006*uRain*(.35+.65*pud);
  float ring=0.;
  for(int i=0;i<10;i++){
    float age=uTime-uRip[i].z; if(age<0.||age>2.4) continue;
    vec2 d=p-uRip[i].xy; float l=length(d), r=age*2.7, fade=(1.-age/2.4)*uRip[i].w;
    n+=(d/(l+1e-4))*sin((l-r)*9.)*smoothstep(.6,0.,abs(l-r))*fade*.02;
    ring+=smoothstep(.09,0.,abs(l-r))*fade+.45*smoothstep(.07,0.,abs(l-r*.62))*fade;
  }
  vec2 uv=gl_FragCoord.xy/uRes+n;
  float rough=mix(.009,.0022,pud);
  vec3 r=vec3(0.); 
  for(int i=0;i<6;i++){ float j=(float(i)-2.5); r+=texture(uRefl,uv+vec2((hash(p*40.+float(i))-.5)*rough*1.2, j*rough*1.35)).rgb; }
  r/=6.;
  vec3 alb=mix(road*.62,pave*.82,walk);
  alb=mix(alb,pave*1.25+.05,curb);
  alb*=1.-.35*gut;
  float lane=step(abs(rr-(uArcR-7.6)),.07)*step(fract(th*uArcR/2.6),.55);
  alb=mix(alb,vec3(.62,.46,.12)*(.6+road.r),lane*.85);
  vec3 spill=vec3(0.);
  for(int i=0;i<8;i++){ vec2 d=p-uLP[i].xz; spill+=uLC[i]*exp(-dot(d,d)*.14); }
  vec3 V=normalize(uCam-vW);
  float fres=.46+.54*pow(1.-clamp(V.y,0.,1.),3.);
  float wet=mix(mix(.72,.46,walk),1.05,pud);
  vec3 c=alb*(vec3(.3,.27,.44)+spill*.62)*(1.-pud*.55)+r*wet*fres;
  c+=(spill*.34+vec3(.14,.15,.3))*min(ring,1.4)*.42;
  float d=length(vW-uCam); c=mix(c,FOG,smoothstep(40.,120.,d));
  o=vec4(c,1.);
}`;

  const FULL_VS = `#version 300 es
in vec2 aPos; out vec2 vUv; void main(){ vUv=aPos; gl_Position=vec4(aPos*2.-1.,0.,1.); }`;

  const SKY_FS = COMMON + `
in vec2 vUv; out vec4 o; uniform vec3 uF, uR, uU; uniform vec2 uTan, uOff; uniform float uTime, uMoon; uniform sampler2D uSky;
void main(){
  vec2 ndc=vUv*2.-1.-uOff;
  vec3 d=normalize(uF+uR*ndc.x*uTan.x+uU*ndc.y*uTan.y);
  float h=abs(d.y);
  vec2 st=vec2(atan(d.x,-d.z)/6.28318+.5+uMoon, acos(clamp(h,0.,1.))/3.14159/.5625);
  vec3 t=textureLod(uSky,st,0.).rgb;
  vec3 c=pow(t,vec3(2.1))*vec3(.62,.5,.82);
  c+=smoothstep(.82,1.,dot(t,vec3(.333)))*vec3(.5,.46,.4);
  c=mix(vec3(.30,.13,.17),c,smoothstep(.015,.30,h));
  c+=vec3(.40,.19,.08)*exp(-h*17.);
  vec2 q=vec2(atan(d.x,-d.z)*2.2, h*9.);
  float cl=noise(q+vec2(uTime*.012,0.))*.6+noise(q*2.7-vec2(uTime*.02,0.))*.4;
  c+=vec3(.09,.05,.08)*smoothstep(.45,.95,cl)*(1.-smoothstep(.1,.55,h));
  o=vec4(c,1.);
}`;

  const RAIN_VS = `#version 300 es
in vec4 aSeed; uniform mat4 uVP; uniform float uTime, uPush, uStretch, uAspect; uniform vec2 uPtr; uniform vec3 uCenter; out float vA;
void main(){
  float H=16.; vec3 p;
  p.x=uCenter.x+(aSeed.x-.5)*34.; p.z=uCenter.z+(aSeed.z-.5)*26.;
  p.y=mod(aSeed.y*H-uTime*(13.+aSeed.x*5.),H);
  p+=vec3(.07,.62,0.)*aSeed.w*(1.+uStretch*2.6);
  vA=(1.-aSeed.w)*(.5+.5*aSeed.z)*(1.+uStretch*.8);
  vec4 cp=uVP*vec4(p,1.);
  if(uPush>0.&&cp.w>0.){
    vec2 d=cp.xy/cp.w-uPtr; d.x*=uAspect; float l=length(d), R=.36;
    if(l<R){ float k=1.-l/R; vec2 dir=d/(l+1e-4); cp.xy+=vec2(dir.x/uAspect,dir.y)*k*R*.75*cp.w*uPush; vA*=1.+k*2.6*uPush; }
  }
  gl_Position=cp;
}`;
  const RAIN_FS = `#version 300 es
precision mediump float; in float vA; out vec4 o; void main(){ o=vec4(.72,.68,.86,vA*.30); }`;

  const BLUR_FS = `#version 300 es
precision mediump float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec4 c=texture(uTex,vUv)*.227;
  c+=(texture(uTex,vUv+uDir*1.385)+texture(uTex,vUv-uDir*1.385))*.316;
  c+=(texture(uTex,vUv+uDir*3.231)+texture(uTex,vUv-uDir*3.231))*.0703;
  o=c;
}`;

  const COMP_FS = COMMON + `
in vec2 vUv; out vec4 o; uniform sampler2D uScene, uBloom, uSoft; uniform float uTime, uFade, uDim, uShade, uLens, uSpeed, uAspect; uniform vec2 uFocus, uPtr; uniform vec4 uWave;
void main(){
  vec2 uv=vUv; float edge=0.;
  if(uWave.w>0.){
    vec2 d=(uv-uWave.xy)*vec2(uAspect,1.); float l=length(d), r=uWave.z*2.3;
    float ring=sin((l-r)*40.)*smoothstep(.24,0.,abs(l-r))*max(0.,1.-uWave.z);
    uv+=d/(l+1e-4)*ring*.035/vec2(uAspect,1.);
    edge=smoothstep(.05,0.,abs(l-r))*max(0.,1.-uWave.z);
  }
  vec3 c=texture(uScene,uv).rgb;
  if(uSpeed>.002){
    vec2 o2=vec2(uSpeed*.007,0.);
    c.r=mix(c.r,texture(uScene,uv+o2).r,.85); c.b=mix(c.b,texture(uScene,uv-o2).b,.85);
  }
  vec3 b=texture(uBloom,uv).rgb;
  b+=(texture(uBloom,uv+vec2(uSpeed*.03,0.)).rgb+texture(uBloom,uv-vec2(uSpeed*.03,0.)).rgb)*uSpeed*.6;
  float m=uDim*smoothstep(0.,.05,max(uFocus.x-vUv.x,vUv.x-uFocus.y));
  if(m>0.){ c=mix(c,texture(uSoft,vUv).rgb*uShade,m); b*=1.-.85*m; }
  c+=b*mix(.95,.34,smoothstep(.4,1.,uDim));
  vec2 pd=(vUv-uPtr)*vec2(uAspect,1.); float torch=exp(-dot(pd,pd)*26.)*uLens;
  c*=1.+torch*.34; c+=vec3(.05,.035,.075)*torch;
  c+=vec3(.55,.5,.85)*edge*.5;
  vec2 q=vUv-.5; c*=1.-dot(q,q)*.55;
  c+=(hash(vUv*vec2(913.,577.)+fract(uTime))-.5)*.022;
  o=vec4(c*uFade,1.);
}`;

  const MESH_VS = `#version 300 es
in vec3 aPos; in vec3 aNorm; in vec2 aUv; uniform mat4 uVP, uM; out vec3 vW, vN; out vec2 vT; out float vH;
void main(){ vec4 w=uM*vec4(aPos,1.); vW=w.xyz; vH=aPos.y; vN=mat3(uM)*aNorm; vT=aUv; gl_Position=uVP*w; }`;
  const MESH_FS = COMMON + `
in vec3 vW, vN; out vec4 o;
uniform vec3 uColor, uRim, uCam, uKey, uBand; uniform int uKind; uniform float uTime, uHot; in float vH;
in vec2 vT; uniform sampler2D uTex; uniform vec3 uLP[8], uLC[8];
/* what polished metal sees: the night sky, the street's glow and passing neon */
vec3 env(vec3 r){
  vec3 c=mix(vec3(.06,.04,.11),vec3(.5,.25,.26),smoothstep(-.3,.15,r.y)*(1.-smoothstep(.2,.75,r.y)));
  c+=vec3(.2,.23,.42)*smoothstep(.4,1.,r.y);
  float a=atan(r.x,r.z);
  c+=uRim*pow(max(0.,sin(a*3.+r.y*2.+uTime*.7)),14.)*1.2;
  c+=vec3(1.,.87,.64)*pow(max(0.,sin(a*2.-1.3-uTime*.45)),34.)*smoothstep(-.6,.4,r.y)*1.3;
  return c;
}
void main(){
  if(uBand.z!=0.){ bool in_=vH>uBand.x&&vH<uBand.y; if(uBand.z>0.?!in_:in_) discard; }
  vec3 N=normalize(vN), V=normalize(uCam-vW); if(dot(N,V)<0.) N=-N;
  vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),3.);
  float dif=max(dot(N,uKey),0.), spec=pow(max(dot(R,uKey),0.),42.);
  vec3 c=uColor; float a=1.;
  if(uKind==5){
    vec3 alb=texture(uTex,vT).rgb*uColor;
    vec3 l=vec3(.36,.32,.50)*(.8+.3*N.y);
    for(int i=0;i<8;i++){ vec3 d=uLP[i]-vW; l+=uLC[i]*(1.7/(1.+dot(d,d)*.34))*(.3+.7*max(dot(N,normalize(d)),0.)); }
    l+=vec3(.52,.46,.62)*dif;
    c=alb*l+uRim*fr*.34+spec*.1;
    c=mix(c,FOG,smoothstep(34.,105.,length(vW-uCam))); }
  else if(uKind==0){ c=uColor*(env(R)*1.35+.24+dif*.5)+spec*.85+uRim*fr*.85; }
  else if(uKind==1){ c=uColor*(.36+dif*.72)+env(R)*(.1+fr*.65)+spec*.75+uRim*fr*.65; }
  else if(uKind==2){ c=uColor*(1.12+.22*sin(uTime*3.+vW.y*9.))+.1; }
  else if(uKind==3){ c=uColor*(.44+dif*.72)+uRim*fr*.7+spec*.12; }
  else { vec3 iri=.5+.5*cos(6.283*(fr*1.2+vec3(0.,.33,.67))+uTime); c=mix(uRim,iri,.65)+spec; a=clamp(fr*1.15+spec+.06,0.,1.); }
  if(uKind!=4){ float band=smoothstep(.11,0.,abs(fract((vW.y+vW.x*.4)*.8-uTime*.7)-.5)); c+=mix(uRim,vec3(1.),.45)*band*uHot*.65; }
  o=vec4(c,a);
}`;
  const SHAPE_VS = `#version 300 es
in vec2 aPos; in vec4 aInst; in vec4 aTint; in float aKind;
uniform vec2 uRes; out vec2 vP, vS; out vec4 vC; flat out int vKind;
void main(){
  vec2 q=(aPos*2.-1.)*1.25; vP=q; vC=aTint; vKind=int(aKind);
  float c=cos(aInst.w), s=sin(aInst.w);
  vec2 p=aInst.xy+mat2(c,s,-s,c)*q*aInst.z; vS=p;
  gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);
}`;
  const SHAPE_FS = `#version 300 es
precision highp float; in vec2 vP, vS; in vec4 vC; flat in int vKind; out vec4 o;
uniform vec4 uHole;
float box(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float tri(vec2 p){ const float k=1.732; p.x=abs(p.x)-.9; p.y=p.y+.9/k; if(p.x+k*p.y>0.) p=vec2(p.x-k*p.y,-k*p.x-p.y)/2.; p.x-=clamp(p.x,-1.8,0.); return -length(p)*sign(p.y); }
void main(){
  int k=vKind%16; vec2 p=vP; float d; float w=.13;
  if(k==0) d=abs(length(p)-.82)-w;                                   /* ring */
  else if(k==1) d=abs(tri(p)+.06)-w;                                 /* triangle */
  else if(k==2) d=abs(box(p,vec2(.66)))-w;                           /* square */
  else if(k==3) d=min(box(p,vec2(.9,.2)),box(p,vec2(.2,.9)));        /* plus */
  else if(k==4) d=length(p)-.55;                                     /* dot */
  else if(k==5) d=max(length(p)-.9,-p.y);                            /* half disc */
  else if(k==6) d=max(abs(p.y-.34*sin(p.x*4.7))-w,abs(p.x)-.95);     /* squiggle */
  else d=pow(abs(p.x),.55)+pow(abs(p.y),.55)-1.;                     /* star */
  float aa=max(fwidth(d),.001);
  float a=smoothstep(aa,-aa,d)*vC.a;
  /* loose shapes keep clear of the website in the window */
  if(vKind<16){ vec2 h=max(uHole.xy-vS,vS-uHole.zw); a*=smoothstep(-6.,26.,max(h.x,h.y)); }
  if(a<.004) discard;
  o=vec4(vC.rgb,a);
}`;

  const HERO_Z = 2.9; /* how far in front of the wall the door objects stand on phones */
  const WARM = [1.34, 1.17, .98];

  /* ---------- engine ---------- */
  window.createBlockScene = function (canvas, sites) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;

    /* draw calls and triangles in the last frame */
    const load = { calls: 0, tris: 0 };
    const drawArrays = gl.drawArrays.bind(gl), drawInstanced = gl.drawArraysInstanced.bind(gl);
    gl.drawArrays = (kind, first, count) => { load.calls++; if (kind === gl.TRIANGLES) load.tris += count / 3; drawArrays(kind, first, count); };
    gl.drawArraysInstanced = (kind, first, count, n) => { load.calls++; load.tris += count / 3 * n; drawInstanced(kind, first, count, n); };

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh);
      }
      gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 0, 'aSeed');
      [[1, 'aNorm'], [1, 'aInst'], [2, 'aTint'], [2, 'aUv'], [3, 'aKind']].forEach(([i, n]) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
        u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    }
    const surf = program(SURF_VS, SURF_FS), floor = program(SURF_VS, FLOOR_FS), sky = program(FULL_VS, SKY_FS),
      rain = program(RAIN_VS, RAIN_FS), blur = program(FULL_VS, BLUR_FS), comp = program(FULL_VS, COMP_FS),
      mesh = program(MESH_VS, MESH_FS), shape = program(SHAPE_VS, SHAPE_FS);

    const quadVao = gl.createVertexArray();
    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const RAIN_MAX = 1500;
    const rainVao = gl.createVertexArray();
    gl.bindVertexArray(rainVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    {
      const r = rng(77), d = new Float32Array(RAIN_MAX * 8);
      for (let i = 0; i < RAIN_MAX; i++) { const a = r(), b = r(), c = r(); d.set([a, b, c, 0, a, b, c, 1], i * 8); }
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    }
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    /* every 3D model (Poly Haven, CC0) plus the soap bubble lives in one buffer: position, normal, uv */
    const models = {};
    const meshVao = gl.createVertexArray();
    let bubbleRange;
    {
      const chunks = []; let first = 0;
      const bytes = b => { const t = atob(b), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
      const put = arr => { const range = [first, arr.length / 8]; chunks.push(arr); first += arr.length / 8; return range; };
      for (const name in window.BLOCK_MODELS) {
        const m = window.BLOCK_MODELS[name];
        const mod = models[name] = { size: m.size, parts: [], glow: null };
        for (const part of m.parts) {
          const P = new Int16Array(bytes(part.p)), N = new Int8Array(bytes(part.n)), U = new Uint16Array(bytes(part.u));
          const I = part.big ? new Uint32Array(bytes(part.i)) : new Uint16Array(bytes(part.i));
          const out = new Float32Array(I.length * 8), [u0, v0, us, vs] = part.uv;
          const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
          for (let k = 0; k < I.length; k++) {
            const i = I[k], o = k * 8;
            for (let a = 0; a < 3; a++) { const v = P[i * 3 + a] * m.s; out[o + a] = v; out[o + 3 + a] = N[i * 3 + a] / 127; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
            out[o + 6] = u0 + U[i * 2] * us; out[o + 7] = v0 + U[i * 2 + 1] * vs;
          }
          if (part.g) mod.glow = [0, 1, 2].map(a => (lo[a] + hi[a]) / 2);
          mod.parts.push({ range: put(out), tex: part.t, glow: part.g });
        }
      }
      { /* bubble: a unit sphere */
        const U = 14, W = 10, v = [];
        const pt = (i, j) => { const a = i / U * Math.PI * 2, b = j / W * Math.PI, n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; return [...n, ...n, 0, 0]; };
        for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) for (const [x, y] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) v.push(...pt(x, y));
        bubbleRange = put(new Float32Array(v));
      }
      const all = new Float32Array(first * 8);
      let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; }
      gl.bindVertexArray(meshVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    }
    /* flat shapes: one small square, drawn many times */
    const SHAPE_MAX = 260, SHAPE_FLOATS = 9;
    const shapeVao = gl.createVertexArray(), shapeBuf = gl.createBuffer();
    {
      gl.bindVertexArray(shapeVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, SHAPE_MAX * SHAPE_FLOATS * 4, gl.DYNAMIC_DRAW);
      [[1, 4, 0], [2, 4, 16], [3, 1, 32]].forEach(([i, n, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, SHAPE_FLOATS * 4, off); gl.vertexAttribDivisor(i, 1); });
      gl.bindVertexArray(null);
    }

    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function texture(source, mip) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mip) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return t;
    }
    const blank = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#20182c'; g.fillRect(0, 0, 2, 2); return texture(c, false); })();

    const maskTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillRect(0, 0, 2, 2); return texture(c, false); })();
    function uploadMask(source) {
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.activeTexture(gl.TEXTURE0);
    }

    /* photo textures (Poly Haven, CC0), stored as data URLs so the page also works from a folder */
    const grey = (() => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 2, 2); return texture(c, true); })();
    const art = {};
    /* the sidewalk board in front of Golden Edge gets chalk lettering, using only what that demo already says */
    const CHALK = 'standing_chalkboard_01/standing_chalkboard_01_board_diff_1k';
    let chalkImg = null;
    function paintChalk() {
      if (!chalkImg) return;
      const c = document.createElement('canvas'), N = c.width = c.height = 512, g = c.getContext('2d');
      g.drawImage(chalkImg, 0, 0, N, N);
      const rows = [["700 46px 'Bodoni Moda', serif", 'Golden', 62], ["700 46px 'Bodoni Moda', serif", 'Edge', 112],
        ["700 19px 'Plus Jakarta Sans', sans-serif", 'BARBERSHOP', 160], ["600 25px 'Plus Jakarta Sans', sans-serif", 'Book on', 250],
        ["800 36px 'Plus Jakarta Sans', sans-serif", 'Vagaro', 290], ["500 21px 'Plus Jakarta Sans', sans-serif", '2100 Travis St', 346]];
      const w = .49 * N, h = .751 * N;
      for (const u of [.005, .505]) {
        g.save(); g.translate(u * N + w / 2, .003 * N + h / 2); g.rotate(Math.PI); g.translate(-w / 2, -h / 2);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const [font, text, y] of rows) {
          g.font = font; g.fillStyle = text === 'Vagaro' || text === 'BARBERSHOP' ? '#ffd873' : '#f3efe4';
          g.fillText(text, w / 2, y, w - 24);
        }
        g.strokeStyle = '#f3efe4'; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(44, 196); g.quadraticCurveTo(w / 2, 188, w - 44, 197); g.stroke();
        g.restore();
      }
      /* chalk grain */
      g.fillStyle = 'rgba(47,47,47,.55)';
      for (let i = 0, s = 7; i < 2600; i++) { s = (s * 48271) % 2147483647; const x = s % N; s = (s * 48271) % 2147483647; g.fillRect(x, s % (.754 * N), 2, 1); }
      if (art[CHALK]) gl.deleteTexture(art[CHALK]);
      const t = texture(c, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      art[CHALK] = t; state.dirty = true;
    }
    for (const key in window.BLOCK_ART) {
      const im = new Image();
      im.onload = () => {
        if (key === CHALK) { chalkImg = im; paintChalk(); return; }
        const t = texture(im, key !== 'sky');
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        if (key !== 'sky') gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        art[key] = t; state.dirty = true;
      };
      im.src = window.BLOCK_ART[key];
    }
    const artTex = key => art[key] || grey;
    function bind(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.activeTexture(gl.TEXTURE0); }

    /* neon signs, drawn once with each demo's own display font */
    function signCanvas(s) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
      const g = c.getContext('2d');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = s.next ? 205 : 150;
      const font = () => `${s.weight} ${size}px '${s.font}', serif`;
      g.font = font();
      const room = s.eye ? 720 : 930;
      while (g.measureText(s.sign).width > room && size > 60) { size -= 4; g.font = font(); }
      const cx = s.eye ? 590 : 512, cy = s.next ? 132 : 104;
      g.shadowColor = s.neon; g.fillStyle = s.neon;
      for (const b of [32, 12]) { g.shadowBlur = b; g.fillText(s.sign, cx, cy); }
      g.shadowBlur = 0; g.fillStyle = '#fffaf2'; g.globalAlpha = .9; g.fillText(s.sign, cx, cy); g.globalAlpha = 1;
      g.lineWidth = 3; g.strokeStyle = s.neon; g.shadowBlur = 0; g.strokeText(s.sign, cx, cy);
      if (s.eye) {
        const ex = cx - g.measureText(s.sign).width / 2 - 92;
        g.lineWidth = 9; g.shadowColor = s.neon; g.shadowBlur = 24; g.strokeStyle = '#ffd9d0';
        g.beginPath(); g.moveTo(ex - 66, cy); g.quadraticCurveTo(ex, cy - 62, ex + 66, cy); g.quadraticCurveTo(ex, cy + 62, ex - 66, cy); g.stroke();
        g.fillStyle = s.neon; g.beginPath(); g.arc(ex, cy, 19, 0, 7); g.fill();
      }
      let sub = 34;
      g.font = `700 ${sub}px 'Plus Jakarta Sans', sans-serif`;
      const spaced = s.sub.split('').join('\u200a\u200a');
      while (g.measureText(spaced).width > 900 && sub > 20) { sub -= 2; g.font = `700 ${sub}px 'Plus Jakarta Sans', sans-serif`; }
      g.shadowColor = s.neon; g.shadowBlur = 16; g.fillStyle = '#fff2e2'; g.fillText(spaced, 512, 214);
      return c;
    }
    const signTex = sites.map(() => null);
    const roomTex = {};
    function buildSigns() {
      paintChalk();
      sites.forEach((s, i) => { if (signTex[i]) gl.deleteTexture(signTex[i]); signTex[i] = texture(signCanvas(s), true); });
      for (const m of ['d', 'p']) { if (roomTex[m]) gl.deleteTexture(roomTex[m].t); const c = roomCanvas(m === 'p'); roomTex[m] = { t: texture(c, true), w: c.width, h: c.height }; }
      state.dirty = true;
    }

    /* the empty shop: a finished page with no business on it, clearly marked as a sample */
    function roomCanvas(phone) {
      const c = document.createElement('canvas'), w = c.width = phone ? 640 : 960, h = c.height = phone ? 800 : 600;
      const g = c.getContext('2d');
      const box = (x, y, bw, bh, r, fill, line) => {
        g.beginPath(); g.roundRect(x, y, bw, bh, r);
        if (fill) { g.fillStyle = fill; g.fill(); }
        if (line) { g.strokeStyle = line; g.lineWidth = 3; g.stroke(); }
      };
      const text = (s, x, y, size, color, weight, align, max) => {
        g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'middle';
        g.font = `${weight || 800} ${size}px 'Plus Jakarta Sans', sans-serif`;
        g.fillText(s, x, y, max);
      };
      const ink = '#33202a', cream = '#fbf3e4', amber = '#e8962a';
      g.fillStyle = cream; g.fillRect(0, 0, w, h);
      /* sample ribbon and header */
      g.fillStyle = ink; g.fillRect(0, 0, w, 46);
      text('SAMPLE PAGE \u00b7 NOT A REAL BUSINESS', w / 2, 24, 21, '#ffd479', 800, 'center', w - 30);
      const hy = 90, m = phone ? 34 : 48;
      box(m, hy - 19, 38, 38, 10, amber);
      text('Your Shop Name', m + 52, hy + 1, 30, ink);
      if (!phone) ['Services', 'Hours', 'Visit'].forEach((s, k) => text(s, w - m - 250 + k * 100, hy + 1, 19, '#6d5560', 700));
      g.fillStyle = 'rgba(51,32,42,.14)'; g.fillRect(0, 128, w, 3);
      /* a drawn storefront: awning, window, door and a plant */
      const front = (x, y, fw, fh) => {
        g.save(); g.beginPath(); g.roundRect(x, y, fw, fh, 18); g.clip();
        g.fillStyle = '#f3c983'; g.fillRect(x, y, fw, fh);
        g.fillStyle = '#7b4a58'; g.fillRect(x + fw * .1, y + fh * .16, fw * .8, fh * .72);
        for (let k = 0; k < 8; k++) {
          g.fillStyle = k % 2 ? '#fff1d6' : '#c8463d';
          const sx = x + fw * .07 + k * fw * .1075;
          g.fillRect(sx, y + fh * .2, fw * .1075, fh * .14);
          g.beginPath(); g.arc(sx + fw * .0537, y + fh * .34, fw * .0537, 0, Math.PI); g.fill();
        }
        box(x + fw * .17, y + fh * .47, fw * .37, fh * .32, 6, '#ffe6ab', '#3d2430');
        g.strokeStyle = '#3d2430'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + fw * .355, y + fh * .47); g.lineTo(x + fw * .355, y + fh * .79); g.stroke();
        box(x + fw * .61, y + fh * .46, fw * .2, fh * .42, 8, '#2f6f6a', '#3d2430');
        box(x + fw * .76, y + fh * .66, 8, 8, 4, '#ffd479');
        g.fillStyle = '#3d2430'; g.fillRect(x, y + fh * .88, fw, fh * .12);
        g.fillStyle = '#4f8a52';
        for (const [dx, dy, r] of [[.875, .74, .038], [.905, .7, .03], [.855, .69, .027]]) { g.beginPath(); g.arc(x + fw * dx, y + fh * dy, fw * r, 0, Math.PI * 2); g.fill(); }
        box(x + fw * .845, y + fh * .77, fw * .06, fh * .11, 4, '#a85a35');
        g.restore();
      };
      const button = (bx, by, bw, bh, label, solid) => {
        box(bx, by, bw, bh, bh / 2, solid ? ink : null, ink);
        text(label, bx + bw / 2, by + bh / 2 + 2, Math.round(bh * .44), solid ? '#fff4e0' : ink, 800, 'center');
      };
      const card = (x, y, cw, ch, title) => {
        box(x, y, cw, ch, 14, '#fff', 'rgba(51,32,42,.18)');
        box(x + 18, y + 18, 26, 26, 8, amber);
        text(title, x + 56, y + 32, 20, ink, 800, 'left', cw - 70);
        for (let k = 0; k < 2; k++) box(x + 18, y + 62 + k * 24, (cw - 36) * (k ? .62 : .9), 11, 6, 'rgba(51,32,42,.2)');
      };
      if (phone) {
        front(m, 150, w - 2 * m, 270);
        text('Your Shop Name', w / 2, 468, 54, ink, 800, 'center', w - 2 * m);
        text('A line about what you do best', w / 2, 514, 25, '#6d5560', 600, 'center', w - 2 * m);
        button(m, 548, 270, 76, 'Call', true); button(w - m - 270, 548, 270, 76, 'Book', false);
        card(m, 652, 270, 124, 'Services'); card(w - m - 270, 652, 270, 124, 'Hours');
      } else {
        text('Your Shop', m, 200, 64, ink); text('Name', m, 270, 64, ink);
        text('A line about what you do best', m, 328, 22, '#6d5560', 600);
        button(m, 362, 180, 62, 'Call', true); button(m + 198, 362, 180, 62, 'Book', false);
        front(w * .52, 154, w * .48 - m, 272);
        const cw = (w - 2 * m - 36) / 3;
        ['What we do', 'When we\u2019re open', 'Where we are'].forEach((t, k) => card(m + k * (cw + 18), 452, cw, 118, t));
      }
      return c;
    }

    const shotTex = { d: [], p: [] };
    function loadShots(mode, uris, done) {
      const real = sites.filter(s => !s.next);
      let left = real.length;
      real.forEach((s, i) => {
        const im = new Image();
        im.onload = () => {
          shotTex[mode][i] = { t: texture(im, true), w: im.width, h: im.height };
          if (--left === 0 && done) done();
          state.dirty = true;
        };
        im.src = uris[s.id];
      });
    }

    /* ---------- the street ---------- */
    let L = null;          // layout for the current mode
    function layout(mode) {
      const phone = mode === 'p';
      const gap = .3, R = phone ? 28 : 46, winY = phone ? .42 : .46, winH = phone ? 3.5 : 3.0, signH = phone ? .8 : 1.0;
      const widths = sites.map(s => phone ? 3.4 + (s.b.ww - 4.7) * .4 : s.b.ww + 1.9);
      const total = widths.reduce((a, w) => a + w, 0) + gap * (sites.length - 1);
      const signY = winY + winH + .58, height = signY + signH;
      let used = 0;
      const shops = sites.map((s, i) => {
        const W = widths[i], th = (total / 2 - used - W / 2) / R;
        used += W + gap;
        const n = [-Math.sin(th), 0, Math.cos(th)], tx = [Math.cos(th), 0, Math.sin(th)], set = s.b.set * (phone ? .6 : 1);
        const pos = V.add([R * Math.sin(th), 0, R - R * Math.cos(th)], V.mul(n, set));
        const m = M.chain(M.tr(pos[0], 0, pos[2]), M.ry(-th));
        const win = phone ? { x: -1.4, y: winY, w: 2.8, h: winH } : { x: -W / 2 + .45, y: winY, w: s.b.ww, h: winH };
        const local = (x, y, z) => [pos[0] + tx[0] * x + n[0] * z, y, pos[2] + tx[2] * x + n[2] * z];
        return { s, i, th, pos, n, tx, m, set, W, win, local, roof: s.b.roof + (phone ? .5 : 0), style: s.b.style, neon: rgb(s.neon) };
      });
      return { mode, phone, gap, R, total, shops, signY, signH, height };
    }

    let opaque = [], glows = [], blooms = [], streetProps = [], shadows = [], heroes = [];
    function build(mode) {
      L = layout(mode);
      opaque = []; glows = []; blooms = []; streetProps = []; shadows = []; heroes = [];
      const { phone, signY, signH } = L;
      const quad = (m, w, h, mode, color, extra) => Object.assign({ m: M.mul(m, M.sc(w, h, 1)), size: [w, h], mode, color, wall: mode === 0 ? 'w/painted_plaster_wall' : null }, extra);
      const WALLTEX = { arched: ['red_brick_03', 2.3], gable: ['brick_wall_001', 2.3], deco: ['painted_plaster_wall', 3], tower: ['painted_brick', 2.2], stucco: ['painted_plaster_wall', 2.6], siding: ['brown_planks_03', 1.9], open: ['painted_plaster_wall', 3] };
      const walled = (style, extra) => Object.assign({ wall: 'w/' + WALLTEX[style][0], tile: WALLTEX[style][1], uv: [style === 'siding' ? 1 : 0, 0, 0, 0] }, extra);
      L.shops.forEach(sh => {
        const s = sh.s, i = sh.i, { W, win, roof, style } = sh, top = win.y + win.h, hw = W / 2, cx = win.x + win.w / 2;
        const at = (x, y, z) => M.mul(sh.m, M.tr(x, y, z));
        const wall = rgb(s.wall), a1 = rgb(s.awn[0]), a2 = rgb(s.awn[1]);
        const dark = wall.map(v => v * .55), stone = wall.map(v => Math.min(1, v * .8 + .2));
        const trim = a1[0] + a1[1] + a1[2] < .6 ? a2 : a1;
        const add = q => { q.shop = i; opaque.push(q); return q; };
        const box = (x, y, z, w, h, d, color, mode, extra) => {
          add(quad(at(x, y, z + d), w, h, mode || 0, color, extra));
          add(quad(M.mul(at(x, y, z), M.ry(-Math.PI / 2)), d, h, 0, color));
          add(quad(M.mul(at(x + w, y, z), M.ry(-Math.PI / 2)), d, h, 0, color));
          add(quad(M.mul(at(x, y + h, z + d), M.rx(-Math.PI / 2)), w, d, 0, color));
          add(quad(M.mul(at(x, y, z + d), M.rx(-Math.PI / 2)), w, d, 0, color));
        };
        const r = rng(911 + i * 37);
        /* one upstairs window; shape is 'flat', 'arch' or 'round' */
        const pane = (x, y, w, h, shape, on) => {
          const lit = on === undefined ? (r() > .5 || s.next ? 1 : 0) : on;
          if (shape === 'arch') add(quad(at(x - .1, y - .04, .02), w + .2, h + .16, 15, stone));
          if (shape === 'round') add(quad(at(x - .09, y - .09, .02), w + .18, h + .18, 13, stone));
          add(quad(at(x, y, .04), w, h, 8, [0, 0, 0], { uv: [lit, shape === 'arch' ? 1 : 0, shape === 'round' ? 1 : 0, 0] }));
          if (shape !== 'round') box(x - .09, y - .1, 0, w + .18, .1, .17, dark);
        };
        const row = (y, h, n, w, shape) => { for (let k = 0; k < n; k++) pane(-hw + (W / n) * (k + .5) - w / 2, y, w, h, shape); };

        /* the building: sides give it depth when seen at an angle */
        const depth = 2 + Math.max(0, sh.set);
        add(quad(M.mul(at(-hw, 0, -depth), M.ry(-Math.PI / 2)), depth, roof, 22, wall.map(v => v * .75), walled('arched')));
        add(quad(M.mul(at(hw, 0, -depth), M.ry(-Math.PI / 2)), depth, roof, 22, wall.map(v => v * .75), walled('arched')));
        if (style === 'garage') add(quad(at(-hw, 0, 0), W, roof, 14, wall, { uv: [0, 0, 0, 0] }));
        else add(quad(at(-hw, 0, 0), W, roof, 22, wall, walled(style)));
        box(-hw - .02, 0, 0, .22, roof, .14, dark);
        box(hw - .2, 0, 0, .22, roof, .14, dark);
        box(-hw - .08, roof - .26, 0, W + .16, .26, .42, style === 'deco' ? a1 : stone.map(v => v * .7));
        box(-hw + .14, L.height + .16, 0, W - .28, .12, .18, dark);

        const y0 = L.height + .55, space = roof - .45 - y0;
        if (style === 'arched') {
          const rows = space > 2.8 ? 2 : 1, h = Math.min(1.75, space / rows - .35), w = phone ? .72 : 1.0;
          for (let k = 0; k < rows; k++) row(y0 + k * (h + .42), h, phone ? 2 : 3, w, 'arch');
          for (let x = -hw + .15; x < hw - .2; x += .42) box(x, roof - .48, 0, .2, .2, .24, stone.map(v => v * .7));
          box(-W * .22, roof, 0, W * .44, .55, .2, wall);
          box(-W * .24, roof + .55, 0, W * .48, .12, .3, stone);
        } else if (style === 'deco') {
          const n = 3;
          for (let k = 0; k <= n; k++) box(-hw + .06 + k * (W - .3) / n, L.height + .28, 0, .18, roof - L.height + .1, .26, a1);
          row(y0, Math.max(.8, space), n, phone ? .34 : .6, 'flat');
          [[.7, 0, .42], [.46, .42, .42], [.18, .84, .7]].forEach(([w, y, h]) => {
            box(-W * w / 2, roof + y, 0, W * w, h, .18, wall);
            box(-W * w / 2 - .05, roof + y + h, 0, W * w + .1, .08, .28, a1);
          });
        } else if (style === 'stucco') {
          const d = W * .66;
          add(quad(at(-d / 2 - .1, roof - .02, .02), d + .2, d / 2 + .1, 15, a2));
          add(quad(at(-d / 2, roof - .02, .03), d, d / 2, 15, wall, {}));
          pane(-.5, roof + .28, 1, 1, 'round', 1);
          for (const x of [-.3, .3]) pane(x * W - .36, y0 - .12, .72, .72, 'round');
        } else if (style === 'gable') {
          const gh = phone ? 1.7 : 2.3;
          row(y0, Math.max(1.1, Math.min(2.2, space)), phone ? 2 : 3, phone ? .7 : .8, 'arch');
          add(quad(at(-hw, roof, .02), W, gh, 22, wall, walled('gable', { uv: [0, 0, 1, 0] })));
          const len = Math.hypot(hw, gh), ang = Math.atan2(gh, hw);
          add(quad(M.chain(at(-hw, roof, .12), M.rz(ang)), len, .14, 0, stone));
          add(quad(M.chain(at(0, roof + gh, .12), M.rz(-ang)), len, .14, 0, stone));
          pane(-.38, roof + .4, .76, .76, 'round', 1);
        } else if (style === 'garage') {
          box(-hw, roof - .72, 0, W, .44, .2, a1, 11, { color2: [.03, .03, .05] });
          const h = Math.max(.45, space - .5);
          add(quad(at(-hw + .4, y0 - .1, .03), W - .8, h, 8, [0, 0, 0], { uv: [1, 0, 0, 0] }));
          for (let k = 0; k <= 6; k++) box(-hw + .38 + k * (W - .84) / 6, y0 - .12, 0, .08, h + .04, .08, dark);
          for (const x of [-.28, .22]) box(x * W, roof, -.2, .8, .42, .5, [.16, .17, .2]);
        } else if (style === 'tower') {
          const cols = phone ? 3 : 5, rows = Math.max(2, Math.floor(space / 1.3)), h = space / rows - .34, w = (W - .6) / cols - .3;
          for (let k = 0; k < rows; k++) row(y0 + k * (h + .34), h, cols, w, 'flat');
          box(-hw + .5, roof, -.1, W - 1, .34, .2, dark);
          box(-.04, roof + .34, -.1, .08, 1.5, .08, stone);
        } else if (style === 'siding') {
          row(y0, Math.max(1, Math.min(1.7, space)), 2, phone ? .76 : 1.15, 'flat');
          box(-W * .34, roof, 0, W * .68, .7, .14, wall, 22, walled('siding'));
          box(-W * .36, roof + .7, 0, W * .72, .14, .28, a2);
          box(-W * .16, roof + .84, 0, W * .32, .4, .14, wall);
          box(-W * .18, roof + 1.24, 0, W * .36, .1, .24, a2);
        } else {
          row(y0, Math.max(.8, Math.min(1.2, space)), phone ? 2 : 3, phone ? .76 : 1.0, 'flat');
        }

        /* the display window */
        add(quad(at(win.x - .06, win.y - .06, .015), win.w + .12, win.h + .12, 0, [.02, .015, .025]));
        add(quad(at(win.x, win.y, .03), win.w, win.h, 2, [0, 0, 0], { screen: true }));
        box(win.x - .16, win.y - .18, 0, win.w + .32, .14, .24, trim);
        box(win.x - .16, top + .04, 0, win.w + .32, .09, .14, trim);
        box(win.x - .16, win.y - .04, 0, .1, win.h + .08, .14, trim);
        box(win.x + win.w + .06, win.y - .04, 0, .1, win.h + .08, .14, trim);
        if (s.hazard) box(win.x - .16, 0, 0, win.w + .32, win.y - .2, .2, a1, 11, { color2: a2 });
        else box(win.x - .16, 0, 0, win.w + .32, win.y - .2, .2, dark);
        /* door */
        if (!phone) {
          const dx = win.x + win.w + .42, dw = hw - .3 - dx;
          if (style === 'garage') add(quad(at(dx, 0, .03), dw, top, 14, stone.map(v => v * .8), { uv: [1, 0, 0, 0] }));
          else add(quad(at(dx, 0, .03), dw, top, 12, style === 'open' ? [.9, .7, .45] : wall));
          box(dx - .1, top, 0, dw + .2, .12, .2, trim);
          box(dx - .12, 0, 0, dw + .24, .08, .55, [.16, .14, .18]);
        }
        /* awning */
        const aw = win.w + (phone ? .36 : .5), ax = cx - aw / 2, deep = phone ? .46 : .54, tilt = .42, run = Math.hypot(deep, .2);
        add(quad(M.chain(at(ax, top + .5, .08), M.rx(Math.PI / 2 + tilt)), aw, run, 3, a1, { color2: a2, uv: [0, 0, 0, 0], flipY: true }));
        add(quad(at(ax, top + .5 - run * Math.sin(tilt) - .17, .08 + run * Math.cos(tilt)), aw, .18, 3, a1, { color2: a2, uv: [1, 0, 0, 0] }));
        /* sign board and neon */
        const sw = Math.min(W - .4, signH * 4), sh2 = sw / 4, sy = signY + (signH - sh2) / 2;
        box(cx - sw / 2 - .06, sy + .03, 0, sw + .12, sh2 - .06, .1, [.045, .035, .06]);
        const sign = quad(at(cx - sw / 2, sy, .14), sw, sh2, 4, [1, 1, 1], { sign: i, uv: [s.sparkle ? 1 : 0, 0, 0, 0], shop: i, transparent: true });
        glows.push(quad(at(cx - sw * .72, sy - sh2 * .8, .12), sw * 1.44, sh2 * 2.6, 5, sh.neon, { additive: true, gain: .15, shop: i }));
        glows.push(sign); blooms.push(sign);
        /* window light on the pavement */
        glows.push(quad(M.mul(at(win.x - .4, .012, 3.4), M.rx(-Math.PI / 2)), win.w + .8, 3.4, 5, sh.neon, { additive: true, gain: s.next ? .4 : .13, shop: i }));
        /* marquee bulbs round the last sign and window */
        if (s.next) {
          let n = 0;
          const bulb = (x, y) => { const q = quad(at(x - .065, y - .065, .17), .13, .13, 13, [1, .7, .28], { uv: [1, 2.1 * n++, 0, 0], shop: i }); opaque.push(q); blooms.push(q); };
          const bw = sw + .34, bx = cx - bw / 2, by = sy - .08, bh = sh2 + .16;
          for (let k = 0; k <= 14; k++) { bulb(bx + bw * k / 14, by); bulb(bx + bw * k / 14, by + bh); }
          for (let k = 1; k < 4; k++) { bulb(bx, by + bh * k / 4); bulb(bx + bw, by + bh * k / 4); }
          for (let k = 0; k <= 8; k++) { bulb(win.x - .11, win.y + .05 + (win.h - .25) * k / 8); bulb(win.x + win.w + .11, win.y + .05 + (win.h - .25) * k / 8); }
        }
        /* details that say what the business is */
        if (s.pole) {
          const px = phone ? hw - .16 : win.x + win.w + .24, py = phone ? 1.5 : 1.25;
          add(quad(at(px - .11, py, .36), .22, 1.5, 9, [1, 1, 1]));
          box(px - .14, py - .14, .22, .28, .14, .28, [.75, .7, .6]);
          box(px - .14, py + 1.5, .22, .28, .14, .28, [.75, .7, .6]);
          glows.push(quad(at(px - .7, py + .1, .4), 1.4, 1.3, 5, [1, .8, .75], { additive: true, gain: .12, shop: i }));
        }
        if (s.sparkle) {
          [[-.47, L.height - .1, .5], [.45, signY + .15, .34], [-.4, signY - .05, .26], [.38, L.height + .05, .24]].forEach((k, n) => {
            const q = quad(at(k[0] * W - k[2] / 2, k[1] - k[2] / 2, .34), k[2], k[2], 10, [.82, .97, 1], { additive: true, uv: [n / 4, 0, 0, 0], shop: i });
            glows.push(q); blooms.push(q);
          });
        }
      });
      /* photo-scanned street lamps with volumetric light cones */
      /* none where the first camera would see a post or glow across a sign or window */
      for (const k of (phone ? [2, 4, 6] : [4, 6])) {
        const a = L.shops[k - 1], b = L.shops[k], th = (a.th - a.W / 2 / L.R + b.th + b.W / 2 / L.R) / 2, z0 = 2.75;
        const x = (L.R - z0) * Math.sin(th), z = L.R - (L.R - z0) * Math.cos(th), sc = 1.22, yaw = -th + Math.PI / 2;
        const m = M.chain(M.tr(x, 0, z), M.ry(yaw), M.sc(sc, sc, sc));
        streetProps.push({ mod: models.lamp, m, rim: [1, .74, .4], c: [x, 2.4, z], r: 3 });
        shadow(x, z, -th, 1.3, 1.3);
        const g = models.lamp.glow || [0, 3.4, 0];
        const lx = x + (Math.cos(yaw) * g[0] + Math.sin(yaw) * g[2]) * sc, ly = g[1] * sc, lz = z + (-Math.sin(yaw) * g[0] + Math.cos(yaw) * g[2]) * sc;
        const at = (dx, y, dz) => M.chain(M.tr(lx, y, lz), M.ry(-th), M.tr(dx, 0, dz));
        const q = quad(at(-.16, ly - .16, .03), .32, .32, 13, [1, .76, .44]); opaque.push(q); blooms.push(q);
        glows.push(quad(at(-1.3, ly - 1.3, .06), 2.6, 2.6, 5, [1, .72, .4], { additive: true, gain: .24 }));
        glows.push(quad(at(-1.3, .05, .06), 2.6, ly, 19, [1, .76, .46], { additive: true, gain: .5 }));
      }
      /* street furniture: every piece gets a soft contact shadow */
      function shadow(x, z, yaw, w, d) {
        shadows.push(quad(M.chain(M.tr(x, .012, z), M.ry(yaw), M.rx(-Math.PI / 2), M.tr(-w / 2, -d / 2, 0)), w, d, 21, [0, 0, 0], { wall: null, gain: .72 }));
      }
      const placeProp = (name, shopIdx, lx, ly, lz, sc, ry = 0, rx = 0) => {
        const mod = models[name], sh = L.shops[shopIdx];
        if (!mod || !sh) return;
        const p = sh.local(lx, ly, lz), yaw = -sh.th + ry;
        const base = M.chain(M.tr(p[0], p[1], p[2]), M.ry(yaw), M.rx(rx));
        streetProps.push({ mod, base, sc, m: M.mul(base, M.sc(sc, sc, sc)), rim: sh.neon, c: [p[0], p[1] + mod.size[1] * sc / 2, p[2]], r: Math.hypot(...mod.size) * sc,
          loose: ly === 0 && !['car', 'manhole'].includes(name), t0: -9 });
        if (ly === 0) shadow(p[0], p[2], yaw, mod.size[0] * sc * 1.5 + .15, mod.size[2] * sc * 1.5 + .15);
      };
      const half = i => L.shops[i].W / 2;
      /* phones show no loose pieces: they would sit half behind the card or across the demo */
      const beside = i => L.shops[i].win.x + L.shops[i].win.w - 1.0; /* under the window, clear of the card */
      if (!phone) placeProp('hydrant', 0, -half(0) + .35, 0, 2.35, 1.15, .3);
      if (!phone) placeProp('bench', 1, beside(1), 0, 1.85, .72, .06);
      if (!phone) placeProp('trash', 2, -half(2) + .3, 0, 1.3, 1.1, .2);
      if (!phone) placeProp('plant', 2, 1.3, 0, .55, 2.6);
      if (!phone) placeProp('utility', 3, -half(3) + .07, .75, .24, .55);
      if (!phone) placeProp('plant', 3, -1.4, 0, .5, 2.4, 1.2);
      if (!phone) placeProp('barrel', 4, -half(4) + .5, 0, 1.0, 1.05);
      placeProp('car', 7, -half(7) - 2.9, 0, 3.7, 1.12, Math.PI / 2 + .06);
      if (!phone) placeProp('bench', 6, beside(6), 0, 1.85, .72, -.06);
      if (!phone) placeProp('stool', 6, half(6) - 1.3, 0, 1.7, 1.2);
      if (!phone) placeProp('plant', 7, -half(7) + .5, 0, .6, 3, 2.2);
      placeProp('manhole', 2, 1.0, -.035, 4.6, 1.2);
      placeProp('manhole', 5, -.6, -.035, 4.4, 1.2);
      for (const i of [1, 3, 6]) placeProp('aircon', i, -half(i) + .72, L.height + .75, .24, .72);
      placeProp('escape', 5, 0, L.height + .4, .56, .82);
      if (!phone) L.shops.forEach((sh, i) => {
        if (sh.style === 'garage') return;
        const x = sh.win.x + sh.win.w + .42 + (half(i) - .3 - (sh.win.x + sh.win.w + .42)) / 2, top = sh.win.y + sh.win.h;
        placeProp('walllamp', i, x, top + .14, .08, .95);
        const q = quad(M.mul(sh.m, M.tr(x - .55, top - .32, .2)), 1.1, 1.1, 5, [1, .7, .38], { additive: true, gain: .3, shop: i });
        glows.push(q);
      });
      /* one group of objects by each door says what the shop does; they react to the pointer and spin on a tap */
      const HERO = [
        [['chair', 0, 0, 0, 1.0, -.55]],
        [['chalk', 0, 0, 0, .95, -.2]],
        [['wetsign', -.18, 0, .12, 1.6, .3], ['bucket', .3, 0, -.12, 1.15, 0], ['cleaner', .2, 0, .34, 2.2, -.4]],
        [['barrel', 0, 0, 0, .9, 0], ['cans', 0, .84, 0, 2.3, -.3]],
        [['toolchest', .05, 0, -.15, 1.2, -.2], ['tyre', -.35, 0, .35, 1.05, 0, 1], ['tyre', -.33, .17, .36, 1.05, .5, 1], ['tyre', -.36, .34, .34, 1.05, 1, 1]],
        [['chair', 0, 0, 0, 1.0, .1]],
        [['chair', 0, 0, 0, 1.0, .55]],
        [['crate', 0, 0, 0, 1.0, .5], ['box', 0, .47, 0, 1.15, -.2], ['box', .55, 0, .25, 1.0, .9]]
      ];
      L.shops.forEach((sh, i) => {
        const w = sh.win, dx = (w.x + w.w + .42 + sh.W / 2 - .3) / 2;
        /* phones: forward, in the strip of pavement between the window and the card (app.js frames for it) */
        const lx = phone ? w.x + w.w - .55 : dx + (sh.s.pole ? .2 : 0), lz = phone ? HERO_Z : 1.15, k = phone ? 1 : 1.2;
        const p = sh.local(lx, 0, lz);
        const items = (HERO[i] || []).map(([name, x, y, z, sc, ry, flat]) => ({ mod: models[name], x, y, z, sc, ry, flat }));
        let height = 0, wide = 0;
        for (const it of items) {
          height = Math.max(height, it.y + (it.flat ? it.mod.size[2] : it.mod.size[1]) * it.sc);
          wide = Math.max(wide, Math.abs(it.x) + Math.max(it.mod.size[0], it.mod.size[2]) * it.sc / 2);
        }
        heroes[i] = { pos: p, yaw: -sh.th, k, items, raw: height, wide };
      });
      /* drifting vent steam wisps along the curb */
      for (const si of [1, 4, 6]) {
        const sh = L.shops[si]; if (!sh) continue;
        const p = sh.local(-1.8, 0, 1.6);
        const m = M.chain(M.tr(p[0], 0, p[2]), M.ry(-sh.th), M.tr(-1.1, 0, 0));
        glows.push(quad(m, 2.2, 2.6, 20, [.76, .78, .92], { additive: true, gain: .18, uv: [si * 2.1, 0, 0, 0] }));
      }
      /* far skyline, invented shapes */
      const r = rng(4242);
      for (let row = 0; row < 2; row++) {
        let x = -130;
        while (x < 90) {
          const w = 3 + r() * 6, h = (row ? 13 : 9) + r() * (row ? 17 : 9), z = -16 - row * 16 - r() * 6;
          const col = row ? [.085, .055, .125] : [.052, .036, .082];
          opaque.push(quad(M.tr(x, 0, z), w, h, 6, col, { uv: [Math.floor(r() * 90), Math.floor(r() * 90), 0, 0] }));
          if (r() > .7) opaque.push(quad(M.tr(x + w * .45, h, z), .14, 1.2 + r() * 2.4, 0, col));
          x += w + .3 + r() * 1.6;
        }
      }
    }

    const lightPos = new Float32Array(24), lightCol = new Float32Array(24);
    function lights(state) {
      L.shops.forEach((sh, i) => {
        const p = V.add(sh.pos, V.mul(sh.n, 1.15));
        lightPos.set([p[0], 2.6, p[2]], i * 3);
        const k = .52 + .34 * (state.glow[i] || 0) + (sh.s.next ? .2 : 0);
        lightCol.set([(sh.neon[0] * .65 + .35) * k, (sh.neon[1] * .65 + .22) * k, (sh.neon[2] * .65 + .14) * k], i * 3);
      });
    }

    /* ---------- render targets ---------- */
    let T = null;
    function target(w, h, depth) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      let rb = null;
      if (depth) {
        rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      }
      return { fb, tex, rb, w, h };
    }
    function targets(w, h) {
      if (T) {
        for (const t of [T.scene, T.refl, T.b1, T.b2, T.s1, T.s2]) { gl.deleteFramebuffer(t.fb); gl.deleteTexture(t.tex); if (t.rb) gl.deleteRenderbuffer(t.rb); }
        gl.deleteFramebuffer(T.ms); gl.deleteRenderbuffer(T.msC); gl.deleteRenderbuffer(T.msD);
      }
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      const ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
      const msC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msC);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msC);
      const msD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msD);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msD);
      const half = [Math.max(2, w >> 1), Math.max(2, h >> 1)], quarter = [Math.max(2, w >> 2), Math.max(2, h >> 2)];
      T = { ms, msC, msD, w, h, scene: target(w, h, false), refl: target(half[0], half[1], true), b1: target(quarter[0], quarter[1], false), b2: target(quarter[0], quarter[1], false), s1: target(quarter[0], quarter[1], false), s2: target(quarter[0], quarter[1], false) };
    }

    /* ---------- camera ---------- */
    function camera(pose, w, h) {
      const f = V.norm(V.sub(pose.target, pose.pos)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
      const ty = Math.tan(pose.fov * Math.PI / 360), tx = ty * w / h, near = .3, far = 260;
      const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -V.dot(r, pose.pos), -V.dot(u, pose.pos), V.dot(f, pose.pos), 1]);
      const proj = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -pose.off[0], -pose.off[1], -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
      return { f, r, u, tan: [tx, ty], off: pose.off, pos: pose.pos, vp: M.mul(proj, view), vpMirror: M.chain(proj, view, M.sc(1, -1, 1)) };
    }
    function project(vp, p) {
      const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
      const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
      const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      return w > .1 ? [x / w, y / w] : null;
    }

    /* ---------- drawing ---------- */
    let cur = null;
    function setSurf(vp, camPos) {
      gl.useProgram(surf.p); gl.bindVertexArray(quadVao);
      gl.uniformMatrix4fv(surf.u.uVP, false, vp);
      gl.uniform1f(surf.u.uTime, cur.time);
      gl.uniform3fv(surf.u.uCam, camPos);
      gl.uniform3fv(surf.u.uLP, lightPos); gl.uniform3fv(surf.u.uLC, lightCol);
      gl.uniform1i(surf.u.uTex, 0); gl.uniform1i(surf.u.uMask, 3); gl.uniform1i(surf.u.uWall, 4);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.activeTexture(gl.TEXTURE0);
    }
    const zero4 = [0, 0, 0, 0];
    function draw(q, forBloom) {
      const u = surf.u, glow = q.shop === undefined ? 0 : (cur.glow[q.shop] || 0);
      gl.uniformMatrix4fv(u.uM, false, q.m);
      gl.uniform1i(u.uMode, q.mode);
      gl.uniform3fv(u.uColor, q.color);
      if (q.color2) gl.uniform3fv(u.uColor2, q.color2);
      gl.uniform2f(u.uSize, q.size[0], q.size[1]);
      let uv = q.uv || zero4, g = glow;
      gl.uniform1f(u.uWallOn, q.wall ? 1 : 0);
      if (q.wall) { bind(4, artTex(q.wall)); gl.uniform1f(u.uTile, q.tile || 2); }
      if (q.screen) {
        const tex = sites[q.shop].next ? roomTex[L.mode] : shotTex[L.mode][q.shop] || shotTex[L.mode === 'd' ? 'p' : 'd'][q.shop];
        gl.bindTexture(gl.TEXTURE_2D, tex ? tex.t : blank);
        const span = tex ? Math.min(1, (q.size[1] / q.size[0]) * tex.w / tex.h) : 1;
        uv = [0, (cur.scroll[q.shop] || 0) * (1 - span), 1, span];
        const here = q.shop === cur.fogShop;
        gl.uniform1f(u.uFogK, here ? cur.fogK : cur.fogIdle); gl.uniform1f(u.uMaskOn, here ? 1 : 0);
      } else if (q.sign !== undefined) gl.bindTexture(gl.TEXTURE_2D, signTex[q.sign] || blank);
      if (q.sign !== undefined && !cur.live) uv = zero4; /* a still picture never catches the flicker */
      gl.uniform4fv(u.uUV, uv);
      if (q.mode === 5) g = q.gain * (1 + glow * .8) * (forBloom ? .4 : 1);
      if (q.mode === 21) g = q.gain;
      gl.uniform1f(u.uGlow, g);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function drawSky(c, mirrored) {
      gl.useProgram(sky.p); gl.bindVertexArray(quadVao);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND);
      gl.uniform3fv(sky.u.uF, c.f); gl.uniform3fv(sky.u.uR, c.r); gl.uniform3fv(sky.u.uU, c.u);
      gl.uniform2fv(sky.u.uTan, c.tan); gl.uniform2fv(sky.u.uOff, c.off);
      gl.uniform1f(sky.u.uTime, cur.time);
      gl.uniform1i(sky.u.uSky, 5); gl.uniform1f(sky.u.uMoon, .17); bind(5, artTex('sky'));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
    }
    function drawShadows() {
      gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const q of shadows) if (inView(q)) draw(q);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function drawGlows() {
      gl.enable(gl.BLEND); gl.depthMask(false);
      for (const q of glows) {
        if (!inView(q)) continue;
        if (q.additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        draw(q);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    /* how big each shop's object group is right now: on phones it must fit under the window, or it is hidden */
    function heroK(i) {
      const h = heroes[i];
      if (!h) return 0;
      const k = L.phone ? Math.min(h.k, (state.heroMax[i] || 0) / h.raw) : h.k;
      return k * (state.grow[i] === undefined ? 1 : state.grow[i]);
    }
    /* centre of each shop's object group: used for halos and bubbles */
    function propSpot(i) {
      const h = heroes[i], k = heroK(i);
      return { p: [h.pos[0], h.raw * k * .55, h.pos[2]], s: Math.max(L.phone ? .4 : .8, h.raw * k * .85), k };
    }
    /* each shop's object has its own move; age is seconds since the tap (-1 when at rest) */
    function move(i, name, n, age) {
      const o = { lift: 0, turn: 0, rx: 0, rz: 0 };
      if (age < 0) return o;
      const fade = k => Math.exp(-age * k), arc = d => age < d ? Math.sin(Math.PI * age / d) : 0;
      if (i === 0) o.turn = Math.PI * 2 * smooth(Math.min(1, age / 1.3));            /* chair swivels */
      else if (i === 1) o.rz = Math.sin(age * 11) * .24 * fade(2.2);                 /* board rocks */
      else if (i === 2) {                                                            /* wet-floor sign wobbles */
        if (name === 'wetsign') o.rz = Math.sin(age * 13) * .32 * fade(2);
        else if (name === 'cleaner') { o.lift = arc(.8) * .32; o.rz = -arc(.8) * .6; }
        else o.lift = Math.abs(Math.sin(age * 9)) * .1 * fade(3);
      } else if (i === 3) {                                                          /* spray cans hop */
        if (name === 'cans') { o.lift = Math.abs(Math.sin(age * 10)) * .2 * fade(2); o.turn = Math.sin(age * 8) * .7 * fade(1.8); }
        else o.rz = Math.sin(age * 17) * .035 * fade(3);
      } else if (i === 4) {                                                          /* tyres bounce, drawer opens */
        if (name === 'tyre') { const a = Math.max(0, age - n * .07); o.lift = Math.abs(Math.sin(a * 8)) * .24 * Math.exp(-a * 1.8); }
      } else if (i === 5) o.rx = -arc(1.5) * .34;                                    /* chair reclines */
      else if (i === 6) o.lift = arc(1.6) * .2 * (1 + .2 * Math.sin(age * 20));      /* chair pumps up */
      else { const a = Math.max(0, age - n * .14); o.lift = Math.abs(Math.sin(a * 7)) * .22 * Math.exp(-a * 2.2); } /* boxes hop */
      return o;
    }
    /* skip whatever the camera cannot see */
    let planes = [];
    function frustum(vp) {
      const row = i => [vp[i], vp[4 + i], vp[8 + i], vp[12 + i]], w = row(3);
      planes = [];
      for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
        const p = row(a).map((v, k) => w[k] + s * v), len = Math.hypot(p[0], p[1], p[2]);
        planes.push(p.map(v => v / len));
      }
    }
    const seen = (c, r) => planes.every(p => p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] > -r);
    function inView(q) {
      if (!q.c) {
        const m = q.m;
        q.c = [m[0] * .5 + m[4] * .5 + m[12], m[1] * .5 + m[5] * .5 + m[13], m[2] * .5 + m[6] * .5 + m[14]];
        q.r = .5 * (Math.hypot(m[0], m[1], m[2]) + Math.hypot(m[4], m[5], m[6]));
      }
      return seen(q.c, q.r);
    }
    function meshStart(vp, camPos, st) {
      gl.useProgram(mesh.p); gl.bindVertexArray(meshVao);
      gl.uniformMatrix4fv(mesh.u.uVP, false, vp);
      gl.uniform3fv(mesh.u.uCam, camPos); gl.uniform1f(mesh.u.uTime, st.time);
      gl.uniform3fv(mesh.u.uLP, lightPos); gl.uniform3fv(mesh.u.uLC, lightCol);
      gl.uniform1i(mesh.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
    }
    function drawModel(mod, m, glowOnly, tint) {
      gl.uniformMatrix4fv(mesh.u.uM, false, m);
      for (const part of mod.parts) {
        if (glowOnly && !part.glow) continue;
        gl.uniform1i(mesh.u.uKind, part.glow ? 2 : 5);
        if (part.glow) gl.uniform3f(mesh.u.uColor, 1, .74, .42);
        else { gl.uniform3fv(mesh.u.uColor, tint || [1.12, 1.12, 1.12]); gl.bindTexture(gl.TEXTURE_2D, artTex(part.tex)); }
        gl.drawArrays(gl.TRIANGLES, part.range[0], part.range[1]);
      }
    }
    function drawStreetProps(vp, camPos, st, glowOnly, mirrored) {
      meshStart(vp, camPos, st);
      gl.uniform3f(mesh.u.uKey, .25, .8, .55);
      gl.uniform1f(mesh.u.uHot, 0);
      for (const sp of streetProps) {
        /* only the tall pieces show up in the wet street; the rest is not worth drawing twice */
        if (mirrored && sp.mod !== models.lamp && sp.mod !== models.car) continue;
        if (!seen(sp.c, sp.r)) continue;
        const age = st.clock - (sp.t0 === undefined ? -9 : sp.t0);
        const m = sp.loose && st.live && age >= 0 && age < 1.5 ? M.chain(sp.base, M.rz(Math.sin(age * 15) * .13 * Math.exp(-age * 3)), M.sc(sp.sc, sp.sc, sp.sc)) : sp.m;
        gl.uniform3fv(mesh.u.uRim, sp.rim); drawModel(sp.mod, m, glowOnly);
      }
    }
    function drawProps(vp, camPos, st, glowOnly, mirrored) {
      if (glowOnly) return;
      meshStart(vp, camPos, st);
      L.shops.forEach((sh, i) => {
        const h = heroes[i], k = heroK(i);
        if (k < .04 || (mirrored && i !== Math.max(0, st.focus)) || !seen([h.pos[0], h.raw * k / 2, h.pos[2]], (h.raw + h.wide) * k)) return;
        const hot = st.hot[i] || 0, sc = k * (1 + .08 * hot), age = st.live && st.act[i] !== undefined ? st.act[i] : -1;
        /* while you stand at a shop its object gives a small hop now and then, to say it can be touched */
        const beat = st.clock % 3.6, hop = st.live && st.focus === i && age < 0 && beat < .55 ? Math.sin(Math.PI * beat / .55) * .055 : 0;
        const key = V.norm([sh.n[0] - sh.tx[0] * .5, 1, sh.n[2] - sh.tx[2] * .5]);
        gl.uniform3fv(mesh.u.uKey, key); gl.uniform3fv(mesh.u.uRim, sh.neon); gl.uniform1f(mesh.u.uHot, hot);
        const G = M.chain(M.tr(h.pos[0], 0, h.pos[2]), M.ry(h.yaw), M.ry(st.look[0] * .22 * (.4 + hot)), M.sc(sc, sc, sc));
        const seenName = {};
        for (const it of h.items) {
          const name = it.name, n = seenName[name] = (seenName[name] || 0) + 1, o = move(i, name, i === 7 ? h.items.indexOf(it) : n - 1, age);
          let m = M.chain(G, M.tr(it.x, it.y + o.lift + hop, it.z), M.rz(o.rz), M.rx(o.rx), M.ry(it.ry + o.turn), M.sc(it.sc, it.sc, it.sc));
          if (it.flat) m = M.chain(m, M.tr(0, it.mod.size[2] / 2, 0), M.rx(Math.PI / 2), M.tr(0, -it.mod.size[1] / 2, 0));
          const open = name === 'toolchest' && age >= 0 && age < 2.2 ? Math.min(1, Math.sin(Math.PI * age / 2.2) * 1.8) : 0;
          if (open) {
            const lo = it.mod.size[1] * .42, hi = it.mod.size[1] * .66;
            gl.uniform3f(mesh.u.uBand, lo, hi, -1); drawModel(it.mod, m, false, WARM);
            gl.uniform3f(mesh.u.uBand, lo, hi, 1); drawModel(it.mod, M.mul(m, M.tr(0, 0, it.mod.size[2] * .7 * open)), false, WARM);
            gl.uniform3f(mesh.u.uBand, 0, 0, 0);
          } else drawModel(it.mod, m, false, WARM);
        }
      });
    }
    /* a tight contact shadow and a pool of warm light under each object */
    function drawFootings() {
      setSurf(cur.vp, cur.camPos);
      gl.enable(gl.BLEND); gl.depthMask(false);
      L.shops.forEach((sh, i) => {
        const h = heroes[i], k = heroK(i);
        if (k < .04) return;
        const flat = (y, w, d, extra) => Object.assign({ m: M.chain(M.tr(h.pos[0], y, h.pos[2]), M.ry(h.yaw), M.rx(-Math.PI / 2), M.tr(-w / 2, -d / 2, 0), M.sc(w, d, 1)), size: [w, d] }, extra);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE); draw(flat(.014, h.wide * 3.6 * k, h.wide * 3 * k, { mode: 5, color: [1, .66, .36], gain: .3 }));
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); draw(flat(.018, h.wide * 1.7 * k, h.wide * 1.4 * k, { mode: 21, color: [0, 0, 0], gain: .92 }));
      });
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    /* soap bubbles from the spray bottle */
    function drawBubbles(vp, camPos, st) {
      const i = L.shops.findIndex(sh => sh.s.sparkle);
      if (i < 0 || heroK(i) < .04) return;
      const sh = L.shops[i], spot = propSpot(i), n = 18, t = st.live;
      /* on phones the bubbles stay under the window */
      const rise = L.phone ? Math.max(.1, (state.heroMax[i] || 0) - spot.p[1]) : 1.25 * spot.s, age = st.act[i] === undefined ? -1 : st.act[i];
      meshStart(vp, camPos, st);
      gl.uniform3fv(mesh.u.uRim, sh.neon); gl.uniform1i(mesh.u.uKind, 4); gl.uniform1f(mesh.u.uHot, 0);
      gl.uniform3fv(mesh.u.uKey, V.norm([sh.n[0], 1, sh.n[2]])); gl.uniform3f(mesh.u.uColor, 1, 1, 1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
      const burst = age >= 0 && age < 1.8 ? Math.sin(Math.PI * age / 1.8) : 0;
      const r = rng(19);
      for (let k = 0; k < n; k++) {
        const h = r(), h2 = r(), h3 = r(), ph = (t * (.12 + .1 * h) + h2) % 1;
        const x = ((h - .5) * 1.1 + Math.sin(t * 1.2 + k) * .07) * (1 + burst), y = -.1 + ph * rise, z = (h3 - .5) * .5;
        const rad = (.03 + .06 * h3) * (1 + burst * .5) * Math.min(1, ph * 6) * Math.min(1, (1 - ph) * 5) * spot.s;
        const m = M.chain(M.tr(spot.p[0], spot.p[1], spot.p[2]), M.ry(-sh.th), M.tr(x * spot.s, y, z), M.sc(rad, rad, rad));
        gl.uniformMatrix4fv(mesh.u.uM, false, m);
        gl.drawArrays(gl.TRIANGLES, bubbleRange[0], bubbleRange[1]);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    /* a soft halo behind each object */
    function drawHalos(st) {
      gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      L.shops.forEach((sh, i) => {
        if (heroK(i) < .04) return;
        const spot = propSpot(i), k = spot.s * 1.9;
        const m = M.chain(M.tr(spot.p[0] - sh.n[0] * .3, spot.p[1], spot.p[2] - sh.n[2] * .3), M.ry(-sh.th), M.tr(-k / 2, -k / 2, 0), M.sc(k, k, 1));
        draw({ m, size: [k, k], mode: 5, color: sh.neon, gain: .07 + .34 * (st.hot[i] || 0) + (st.live && st.focus === i ? .05 + .05 * Math.sin(st.clock * 2.6) : 0), shop: i });
      });
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    function drawShapes(st) {
      if (!st.shapeCount) return;
      const n = Math.min(SHAPE_MAX, st.shapeCount);
      gl.useProgram(shape.p); gl.bindVertexArray(shapeVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, st.shapes, 0, n * SHAPE_FLOATS);
      gl.uniform2f(shape.u.uRes, canvas.clientWidth, canvas.clientHeight);
      gl.uniform4fv(shape.u.uHole, st.hole);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }

    const floorM = M.chain(M.tr(-90, 0, 70), M.rx(-Math.PI / 2), M.sc(180, 90, 1));

    function render(state) {
      cur = state;
      load.calls = 0; load.tris = 0;
      const c = camera(state.pose, T.w, T.h);
      cur.vp = c.vp; cur.camPos = c.pos;
      lights(state);
      gl.activeTexture(gl.TEXTURE0);
      /* reflection pass */
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.refl.fb); gl.viewport(0, 0, T.refl.w, T.refl.h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawSky(c, true);
      setSurf(c.vpMirror, c.pos);
      frustum(c.vpMirror);
      /* trim too small to read in a reflection is left out */
      for (const q of opaque) if (inView(q) && q.r > .22) draw(q);
      drawStreetProps(c.vpMirror, c.pos, state, false, true);
      drawProps(c.vpMirror, c.pos, state, false, true);
      setSurf(c.vpMirror, c.pos);
      drawGlows();
      /* main pass */
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, T.w, T.h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      drawSky(c, false);
      gl.useProgram(floor.p); gl.bindVertexArray(quadVao);
      gl.uniformMatrix4fv(floor.u.uVP, false, c.vp); gl.uniformMatrix4fv(floor.u.uM, false, floorM);
      gl.uniform1i(floor.u.uRefl, 0); gl.bindTexture(gl.TEXTURE_2D, T.refl.tex);
      gl.uniform2f(floor.u.uRes, T.w, T.h);
      gl.uniform1f(floor.u.uTime, state.time); gl.uniform1f(floor.u.uRain, state.rain);
      gl.uniform3fv(floor.u.uCam, c.pos);
      gl.uniform3fv(floor.u.uLP, lightPos); gl.uniform3fv(floor.u.uLC, lightCol);
      gl.uniform4fv(floor.u.uRip, state.ripples);
      gl.uniform1i(floor.u.uPave, 4); gl.uniform1i(floor.u.uRoad, 5); gl.uniform1f(floor.u.uArcR, L.R);
      bind(4, artTex('w/concrete_pavement')); bind(5, artTex('w/asphalt_02'));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      setSurf(c.vp, c.pos);
      frustum(c.vp);
      for (const q of opaque) if (inView(q)) draw(q);
      drawShadows();
      drawFootings();
      drawGlows();
      drawHalos(state);
      drawStreetProps(c.vp, c.pos, state, false);
      drawProps(c.vp, c.pos, state, false);
      drawBubbles(c.vp, c.pos, state);
      if (state.rain > 0) {
        gl.useProgram(rain.p); gl.bindVertexArray(rainVao);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
        gl.uniformMatrix4fv(rain.u.uVP, false, c.vp);
        gl.uniform1f(rain.u.uTime, state.time);
        gl.uniform2fv(rain.u.uPtr, state.ptr); gl.uniform1f(rain.u.uPush, state.push); gl.uniform1f(rain.u.uStretch, state.speed); gl.uniform1f(rain.u.uAspect, T.w / T.h);
        const center = V.lerp(c.pos, state.pose.target, .72);
        gl.uniform3f(rain.u.uCenter, center[0], 0, center[2]);
        gl.drawArrays(gl.LINES, 0, (L.phone ? 650 : RAIN_MAX) * 2);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.fb);
      gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      /* bloom: only the lamps and neon go in, so white pages never wash out */
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.b1.fb); gl.viewport(0, 0, T.b1.w, T.b1.h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      setSurf(c.vp, c.pos);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const q of blooms) if (inView(q)) draw(q, true);
      drawStreetProps(c.vp, c.pos, state, true);
      drawProps(c.vp, c.pos, state, true);
      gl.disable(gl.BLEND);
      gl.useProgram(blur.p); gl.bindVertexArray(quadVao); gl.uniform1i(blur.u.uTex, 0);
      for (const spread of [1, 2.4]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.b2.fb); gl.bindTexture(gl.TEXTURE_2D, T.b1.tex);
        gl.uniform2f(blur.u.uDir, spread / T.b1.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.b1.fb); gl.bindTexture(gl.TEXTURE_2D, T.b2.tex);
        gl.uniform2f(blur.u.uDir, 0, spread / T.b1.h); gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      /* a soft copy of the whole picture, for everything beside the shop in focus */
      let fx0 = 0, fx1 = 1;
      if (state.dim > .01 && L.shops[state.focus]) {
        const sh = L.shops[state.focus];
        const xs = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([a, b]) => project(c.vp, sh.local(a * sh.W / 2, b * sh.roof, 0))).filter(Boolean).map(p => p[0] * .5 + .5);
        if (xs.length) { fx0 = Math.min(...xs) - .004; fx1 = Math.max(...xs) + .004; }
        gl.viewport(0, 0, T.s1.w, T.s1.h);
        let src = T.scene.tex;
        for (const spread of [1.2, 2.6]) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, T.s2.fb); gl.bindTexture(gl.TEXTURE_2D, src);
          gl.uniform2f(blur.u.uDir, spread / T.s1.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
          gl.bindFramebuffer(gl.FRAMEBUFFER, T.s1.fb); gl.bindTexture(gl.TEXTURE_2D, T.s2.tex);
          gl.uniform2f(blur.u.uDir, 0, spread / T.s1.h); gl.drawArrays(gl.TRIANGLES, 0, 6);
          src = T.s1.tex;
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(comp.p);
      gl.uniform2f(comp.u.uPtr, state.ptr[0] * .5 + .5, state.ptr[1] * .5 + .5); gl.uniform1f(comp.u.uLens, state.push);
      gl.uniform1f(comp.u.uSpeed, state.speed); gl.uniform1f(comp.u.uAspect, T.w / T.h); gl.uniform4fv(comp.u.uWave, state.wave);
      gl.uniform1i(comp.u.uSoft, 2); gl.uniform1f(comp.u.uDim, state.dim || 0); gl.uniform1f(comp.u.uShade, state.shade); gl.uniform2f(comp.u.uFocus, fx0, fx1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.s1.tex);
      gl.uniform1i(comp.u.uScene, 0); gl.uniform1i(comp.u.uBloom, 1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.b1.tex);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.scene.tex);
      gl.uniform1f(comp.u.uTime, state.time); gl.uniform1f(comp.u.uFade, state.fade);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      drawShapes(state);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
      state.dirty = false;
      state.load = { calls: load.calls, tris: Math.round(load.tris) };
      return c;
    }

    const state = { time: 0, rain: 1, fade: 1, glow: [], scroll: [], dim: 0, shade: .3, focus: -1, ripples: new Float32Array(40).fill(-99), pose: null, dirty: true,
      live: 0, look: [0, 0], act: [], grow: [], heroMax: [], clock: 0, hot: [], ptr: [0, 0], push: 0, speed: 0, wave: new Float32Array(4), fogShop: -1, fogK: 0, fogIdle: 0,
      shapes: new Float32Array(SHAPE_MAX * SHAPE_FLOATS), shapeCount: 0, shapeMax: SHAPE_MAX, hole: new Float32Array([-1, -1, -1, -1]) };

    return {
      gl, state, render, build, loadShots, buildSigns, project,
      get layout() { return L; },
      resize(cssW, cssH, dpr) {
        const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
        if (canvas.width === w && canvas.height === h && T) return;
        canvas.width = w; canvas.height = h; targets(w, h); state.dirty = true;
      },
      /* screen rectangle of a shop window, in CSS pixels */
      windowRect(c, i, cssW, cssH) {
        const sh = L.shops[i], w = sh.win;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          const lx = w.x + w.w * dx, p = V.add(sh.pos, V.mul(sh.tx, lx));
          p[1] = w.y + w.h * dy;
          const n = project(c.vp, p); if (!n) return null;
          const x = (n[0] * .5 + .5) * cssW, y = (.5 - n[1] * .5) * cssH;
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      },
      /* where a screen point meets the pavement */
      floorHit(nx, ny, cssW, cssH) {
        if (!state.pose) return null;
        const c = camera(state.pose, cssW, cssH);
        const d = V.add(c.f, V.add(V.mul(c.r, (nx - c.off[0]) * c.tan[0]), V.mul(c.u, (ny - c.off[1]) * c.tan[1])));
        if (d[1] >= -.02) return null;
        const t = -c.pos[1] / d[1];
        return [c.pos[0] + d[0] * t, c.pos[2] + d[2] * t];
      },
      smooth, V, uploadMask,
      /* where a shop's 3D object sits on screen */
      propRect(c, i, cssW, cssH) {
        const h = heroes[i], k = heroK(i), sh = L.shops[i];
        if (!h || k < .04 || (state.grow[i] !== undefined && state.grow[i] < .6)) return null;
        const xs = [], ys = [];
        for (const dx of [-1, 1]) for (const up of [0, 1]) {
          const n = project(c.vp, [h.pos[0] + sh.tx[0] * dx * h.wide * k, up * h.raw * k, h.pos[2] + sh.tx[2] * dx * h.wide * k]);
          if (!n) return null;
          xs.push((n[0] * .5 + .5) * cssW); ys.push((.5 - n[1] * .5) * cssH);
        }
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        if (x1 < 8 || x0 > cssW - 8) return null;
        return { x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
      },
      /* a tap near a loose street piece makes it wobble */
      nudge(c, x, y, cssW, cssH) {
        for (const sp of streetProps) {
          if (!sp.loose) continue;
          const n = project(c.vp, sp.c);
          if (n && Math.hypot(x - (n[0] * .5 + .5) * cssW, y - (.5 - n[1] * .5) * cssH) < 70) sp.t0 = state.clock;
        }
      },
      heroZ: HERO_Z
    };
  };
})();
