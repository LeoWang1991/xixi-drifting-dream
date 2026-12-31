import * as THREE from 'three';

const col = h => ({ value: new THREE.Color(h) });
export const NL = 6;
/** 噪声查找图：把 512×512 个格点的随机数预先算好，一个像素里存同一格的四个角。
 *  着色器取一次就够，不必每次现算四回哈希；插值仍由着色器做，画面不变 */
const noiseTex = (() => { const N = 512, fr = x => x - Math.floor(x), H = new Uint8Array(N * N), D = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = fr(x * 123.34), b = fr(y * 456.21); const k = a * (a + 45.32) + b * (b + 45.32); a += k; b += k; H[y * N + x] = Math.round(fr(a * b) * 255); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, x1 = (x + 1) % N, y1 = (y + 1) % N; D[i] = H[y * N + x]; D[i + 1] = H[y * N + x1]; D[i + 2] = H[y1 * N + x]; D[i + 3] = H[y1 * N + x1]; }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();

/** 全局共享 uniform —— 所有材质引用同一对象，改一处即全局生效 */
export const G = {
  tNz: { value: noiseTex },
  uTime: { value: 0 },
  uSkyTop: col('#1a2744'), uSkyMid: col('#4a5a80'), uSkyLow: col('#c8a8a0'),
  uMidH: { value: 0.3 },
  uSunDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
  uSunCol: col('#fff0d8'), uGlow: { value: 1 },
  uLightDir: { value: new THREE.Vector3(0.3, 0.6, -0.6).normalize() },
  uLightCol: col('#ffffff'), uAmbCol: col('#8090b0'), uGndCol: col('#303848'),
  uFogD: { value: 0.004 }, uMistH: { value: 9 }, uMistA: { value: 0.6 },
  uReflM: { value: new THREE.Matrix4() }, uSnow: { value: 0 }, uFrost: { value: 0 }, uWind: { value: 1 },
  uClip: { value: 0 }, // 0 主画面 1 倒影 2 投影
  uRain: { value: 0 }, uWet: { value: 0 }, uFlash: { value: 0 }, uNight: { value: 0 }, uGust: { value: new THREE.Vector2(0, 0) }, uFar: { value: 330 }, uOwn: { value: 1 }, uLate: { value: 0 }, uUnder: { value: 0 }, uHull: { value: new THREE.Vector4(1e5, 1e5, 0, 0) }, uShB: { value: new THREE.Vector3(1e5, 1e5, 0) }, /* 船：x,z,航向,1=在水上 */
  tShadow: { value: null }, uShM: { value: new THREE.Matrix4() }, uShA: { value: 0 }, uShPx: { value: 1 / 2048 },
  uPL: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uPC: { value: Array.from({ length: NL }, () => new THREE.Color(0, 0, 0)) },
  uPulse: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -1, 0)) }, // x,z,半径,强度
  uPulseCol: col('#ffdca0'),
  uInkCol: col('#141a26'),
  uCamPos: { value: new THREE.Vector3() },
};

export const NOISE = /* glsl */`
uniform highp sampler2D tNz;
float h21(vec2 p){ p=mod(p,512.); p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=mod(p,1024.); p=fract(p*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  vec4 h=texture2D(tNz,(i+.5)/512.); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<4;i++){ s+=a*vn(p); p=m*p; a*=.5; } return s; }
`;

export const COMMON = /* glsl */`
precision highp float;
uniform float uTime,uMidH,uGlow,uFogD,uMistH,uMistA,uSnow,uFrost,uWind,uClip,uRain,uWet,uFlash,uShA,uShPx,uNight,uFar,uOwn,uUnder,uLate; uniform vec2 uGust;
uniform highp sampler2D tShadow; uniform mat4 uShM;
uniform vec3 uSkyTop,uSkyMid,uSkyLow,uSunDir,uSunCol,uLightDir,uLightCol,uAmbCol,uGndCol,uPulseCol,uInkCol,uCamPos;
uniform vec4 uHull; uniform vec3 uShB; uniform vec4 uPL[${NL}]; uniform vec3 uPC[${NL}]; uniform vec4 uPulse[4];
${NOISE}
// 水面上的叶与花给船让路：o 为它的位置，r 为半径。船头前两三米开始往两边让，船尾过后慢慢合拢
vec2 hullPush(vec2 o,float r){ if(uHull.w<.5) return vec2(0.); vec2 d=o-uHull.xy, fw=-vec2(sin(uHull.z),cos(uHull.z)), rt=vec2(-fw.y,fw.x); float lz=dot(d,fw), lx=dot(d,rt); float e=lz>0.?smoothstep(6.4,2.6,lz):smoothstep(-10.5,-3.4,lz); return rt*(lx<0.?-1.:1.)*max((1.32+r*.82)*e-abs(lx),0.); }
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uSkyLow,uSkyMid,smoothstep(0.,uMidH,h));
  c=mix(c,uSkyTop,smoothstep(uMidH*.55,.85,h));
  float s=max(dot(d,uSunDir),0.);
  c+=uSunCol*(pow(s,6.)*.08+pow(s,40.)*.13)*uGlow;
  return c;
}
// 水下的颜色：越往上越亮
vec3 underCol(float y){ return (uAmbCol*vec3(.13,.30,.34)+uLightCol*vec3(.03,.09,.09))*(.35+.95*smoothstep(-3.6,.2,y)); }
/* 从水面斜斜落下来的光束 */
vec3 underRay(vec3 v){ float k=(v.x*.8+v.z*.5)/(max(v.y,-.2)+1.15); float r=vn(vec2(k*11.+uTime*.10,2.3))*vn(vec2(k*23.-uTime*.16,7.1)); return (uLightCol*.42+uAmbCol*.12)*pow(r,1.8)*smoothstep(-.35,.55,v.y); }
vec3 applyFog(vec3 c,vec3 wp){
  vec3 v=wp-uCamPos; float d=length(v); v/=max(d,.001);
  if(uUnder>.5){ vec2 q=wp.xz*1.1+wp.y*.6; float ca=pow(1.-abs(vn(q+uTime*.5)-vn(q*1.3-uTime*.42+9.))*1.6,6.); c*=vec3(.55,.85,.9)*(1.+.9*max(ca,0.)*smoothstep(-3.6,-.4,wp.y)); return mix(c,underCol(uCamPos.y+v.y*min(d,9.)),1.-exp(-d*.10))+underRay(v)*(1.-exp(-d*.16)); }
  float f=1.-exp(-d*uFogD);
  float m=exp(-max(wp.y,0.)/uMistH)*smoothstep(25.,190.,d)*uMistA;
  f=clamp(1.-(1.-f)*(1.-m),0.,1.);
#ifndef FAR
  f=max(f,smoothstep(uFar*.5,uFar*.8,d));
#endif
  vec3 fd=normalize(vec3(v.x,max(v.y,0.)*.6+.015,v.z));
  return mix(c,skyBase(fd),f);
}
// 投影：旋转泊松采样的软阴影
#ifdef attribute
float shadowAt(vec3 wp,vec3 n){ return 1.; }
float shadowSoft(vec3 wp,vec2 wob){ return 1.; }
#else
// 影子图隔帧才画一次，船却每帧在走：船身近旁的点先退回到画影子图那一刻的位置再查，影子便始终贴着船
vec3 shBack(vec3 wp){ vec2 d=wp.xz-uHull.xy; float k=smoothstep(9.,6.,length(d)); if(k<=0.) return wp; float c=cos(uShB.z),s=sin(uShB.z); vec2 o=uShB.xy+vec2(c*d.x+s*d.y,-s*d.x+c*d.y); return vec3(mix(wp.xz,o,k),wp.y).xzy; }
// 水面专用：边缘更软，随波推移变形
float shadowSoft(vec3 wp,vec2 wob){
  if(uShA<.01||uClip>.5) return 1.;
  vec3 w0=shBack(wp); w0.xz+=wob; vec4 q=uShM*vec4(w0,1.); vec3 s=q.xyz*.5+.5; vec2 e=abs(s.xy-.5); float edge=smoothstep(.5,.40,max(e.x,e.y)); if(edge<=0.||s.z>1.) return 1.;
  float k=0.; vec2 P=uShPx*vec2(3.2); for(int i=0;i<12;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/12.); k+=smoothstep(-.0004,.0012,texture2D(tShadow,s.xy+vec2(cos(a),sin(a))*r*P).r-s.z+.0009); }
  return 1.-(1.-k/12.)*edge*uShA; }
float shadowAt(vec3 wp,vec3 n){
  if(uShA<.01||uClip>.5) return 1.;
  wp=shBack(wp);
  vec4 q=uShM*vec4(wp+n*.10,1.); vec3 s=q.xyz*.5+.5; vec2 e=abs(s.xy-.5); float edge=smoothstep(.5,.40,max(e.x,e.y)); if(edge<=0.||s.z>1.) return 1.;
  float a=6.2831*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); vec2 r=vec2(cos(a),sin(a))*uShPx; mat2 R=mat2(r.x,r.y,-r.y,r.x); float k=0.,b=.0009;
  k+=step(s.z-b,texture2D(tShadow,s.xy+R*vec2(.4,.1)).r); k+=step(s.z-b,texture2D(tShadow,s.xy+R*vec2(-.7,1.1)).r); k+=step(s.z-b,texture2D(tShadow,s.xy+R*vec2(1.6,-.8)).r);
  k+=step(s.z-b,texture2D(tShadow,s.xy+R*vec2(-1.5,-1.3)).r); k+=step(s.z-b,texture2D(tShadow,s.xy+R*vec2(.6,2.3)).r); k+=step(s.z-b,texture2D(tShadow,s.xy+R*vec2(-2.4,.3)).r);
  return 1.-(1.-k/6.)*edge*uShA; }
#endif
float pulseAt(vec2 xz){
  float s=0.;
  for(int i=0;i<4;i++){ float w=uPulse[i].w; if(w>0.001){ float d=distance(xz,uPulse[i].xy)-uPulse[i].z; s+=w*exp(-d*d*.012); } }
  return s;
}
vec3 pointLights(vec3 wp,vec3 n){
  vec3 s=vec3(0.); if(uNight<.02) return s;
  for(int i=0;i<${NL};i++){ vec3 l=uPL[i].xyz-wp; float d2=dot(l,l); float r=uPL[i].w; float a=1./(1.+d2/(r*r)); a*=a;
    s+=uPC[i]*a*(.35+.65*max(dot(n,normalize(l)),0.)); }
  return s/(1.+.55*max(s.r,max(s.g,s.b)))*(1.-.55*uSnow);
}
// snowA≥2 表示哑光（竹篾、布、草），不带任何镜面
// lp、ln：物体自己的坐标。纹理与积雪跟着物体走，船动时花纹不会在船上滑
vec3 inkLightL(vec3 base,vec3 n,vec3 wp,vec3 lp,vec3 ln,float stroke,float snowA){
  float matte=step(1.5,snowA); snowA-=2.*matte; float deep=step(1.5,snowA); snowA-=2.*deep; /* ≥4：篾与旧布，吸光，雪天也不映天色 */ float gloss=(1.-matte)*(1.-uSnow*.92);
  float dc=distance(wp,uCamPos), nr=smoothstep(55.,12.,dc);
  // 近处细节：沿法线主轴投影的细纹，给木、石、土以颗粒和起伏
  if(nr>.01&&uClip<.5){ vec3 an=abs(ln); vec2 tp=an.y>.6?lp.xz:(an.x>an.z?lp.zy:lp.xy); float e=.03;
    float h0=vn(tp*7.)+.5*vn(tp*19.), hx=vn((tp+vec2(e,0.))*7.)+.5*vn((tp+vec2(e,0.))*19.), hy=vn((tp+vec2(0.,e))*7.)+.5*vn((tp+vec2(0.,e))*19.);
    vec2 g=vec2(h0-hx,h0-hy)*(.5+1.3*stroke)*nr; n=normalize(n+(an.y>.6?vec3(g.x,0.,g.y):(an.x>an.z?vec3(0.,g.y,g.x):vec3(g.x,g.y,0.)))); base*=1.+(h0-.75)*.34*nr*(.4+stroke); }
  // 皴法：沿坡面拉伸的噪声 → 墨线
  vec2 sp=vec2(dot(lp,vec3(.8,.0,.6)),lp.y*.35);
  stroke*=smoothstep(260.,40.,dc)*.8+.2; if(stroke>.02&&uClip<.5){ float st=vn(sp*1.7+vn(sp*.6)*3.); st=smoothstep(.35,.75,st); base*=mix(1.,.62+.5*st,stroke); }
  float up=smoothstep(.25,.75,n.y+(vn(lp.xz*.7)-.5)*.5);
  float fl=0.; if(deep*snowA*uSnow>.01){ float q=vn(lp.xz*2.3)*.6+vn(lp.xz*7.)*.28+vn(lp.xz*24.)*.12; fl=smoothstep(.0,.3,ln.y-1.12+q*.62+uSnow*.32)*snowA*smoothstep(.15,.8,uSnow); } // 篷上的薄雪：顶上厚、两侧稀，露出篾纹；没有高光也不映天
  base=mix(base,mix(vec3(.93,.95,.98),vec3(.9,.9,.885)*(.9+.14*vn(lp.xz*40.)),deep),mix(up*uSnow*snowA,fl,deep));
  base=mix(base,vec3(.72,.8,.9),up*uFrost*snowA*(.4+.6*vn(lp.xz*3.)));
  float sh=shadowAt(wp,n); float l=dot(n,uLightDir)*.5+.5; l=l*l; float dl=max(dot(n,uLightDir),0.);
  l=mix(l,mix(l*.16,.30*l+dl*.98,sh),step(.01,uShA));
  base*=1.-uWet*.28*(1.-uSnow);
  vec3 ab=mix(uGndCol,uAmbCol,n.y*.5+.5); ab=mix(ab,vec3(1.04,1.,.93)*dot(ab,vec3(.3,.6,.1))*mix(.9,.55,uSnow),deep); l*=1.-deep*.45*uSnow;
  vec3 c=base*(ab*(1.-.18*uShA*(1.-sh))+uLightCol*l*(1.+uFlash*3.)+uFlash*vec3(.5,.55,.7));
  { vec3 V=normalize(uCamPos-wp), Hh=normalize(V+uLightDir); if(nr*gloss>.01&&uClip<.5){ float gl=pow(max(dot(n,Hh),0.),mix(18.,70.,uWet)); float fre=pow(1.-max(dot(n,V),0.),4.); c+=uLightCol*gl*sh*(.03+.32*uWet)*nr*gloss; c+=skyBase(reflect(-V,n))*fre*(.03+.24*uWet)*max(n.y,.15)*nr*gloss; } }
  c+=base*pointLights(wp,n);
  c+=(base*.8+.05)*uPulseCol*pulseAt(wp.xz)*.55;
  return c;
}
vec3 inkLight(vec3 base,vec3 n,vec3 wp,float stroke,float snowA){ return inkLightL(base,n,wp,wp,n,stroke,snowA); }
`;

/** 实体材质（顶点色 + 墨韵光照） */
/** 渐入：远处的东西一点点溶出来，远近两档模型在四十几到六十米间互相溶换。
 *  DR 水上与活物（更近处才现身）  LN/LF 近档/远档  GR 只在近处长的草  uOwn 单个物件自己的淡入 */
export const FADE = /* glsl */`
float ign(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); }
void melt(vec3 w){
  float d=distance(w.xz,uCamPos.xz), k=uOwn, n=ign();
#ifndef FAR
  k*=1.-smoothstep(uFar*.74,uFar*.84,d);
#endif
#ifdef DR
  k*=1.-smoothstep(90.,122.,d);
#endif
  if(uClip>.5){ if(n>=k) discard; return; } // 倒影也跟着慢慢显出来，不会先于实物突然亮起
#ifdef GR
  k*=1.-smoothstep(38.,62.,d);
#endif
#ifdef LN
  if(n>=1.-smoothstep(37.,51.,d)) discard;
#endif
#ifdef LF
  if(n<1.-smoothstep(37.,51.,d)) discard;
#endif
#if defined(LN)||defined(GR)
  k*=smoothstep(3.,9.,distance(w,uCamPos)); // 草木擦着镜头过去时让开
#endif
  if(n>=k) discard;
}
`;
/** 同一材质加一个开关的分身 */
const _var = new Map(); export function variant(m, def) { const k = m.uuid + def; let v = _var.get(k); if (!v) { v = m.clone(); v.uniforms = m.uniforms; v.defines = { ...m.defines, [def]: 1 }; v.userData.shared = true; _var.set(k, v); } return v; }
/** 让一个物件（可含多件网格）由透明慢慢变实 */
export function fadeIn(o, sec = 2.2) {
  const u = o.userData; u.fade = 0; u.fadeV = 1 / sec; if (u.fadeSet) return; u.fadeSet = true; let last = 0;
  o.traverse(m => { if (!m.isMesh) return; m.onBeforeRender = (r, s, c, g, mat) => { if (u.fade >= 1 || !mat.uniforms?.uOwn) return; const t = G.uTime.value; if (t !== last) { u.fade = Math.min(1, u.fade + Math.min(0.1, Math.max(0, t - last)) * u.fadeV); last = t; } mat.uniforms.uOwn.value = u.fade; mat.uniformsNeedUpdate = true; }; m.onAfterRender = (r, s, c, g, mat) => { if (mat.uniforms?.uOwn && mat.uniforms.uOwn.value !== 1) { mat.uniforms.uOwn.value = 1; mat.uniformsNeedUpdate = true; } }; });
}
let _solid, _leaf;
const VERT_HEAD = /* glsl */`
attribute vec4 aFx; attribute vec3 aCenter;
varying vec3 vW,vN,vC,vL,vLN; varying vec4 vFx; varying vec2 vUv;
vec3 swayF(vec3 w,float s,float ph){
  float t=uTime; float a=sin(t*.9+w.x*.13+w.z*.09+ph)+.5*sin(t*2.1+w.z*.31+ph*2.);
  w.x+=a*s*.13*uWind; w.z+=cos(t*.7+w.x*.11)*s*.08*uWind;
  float gz=(w.z-uGust.x+w.x*.25)/11.; float gg=exp(-gz*gz)*uGust.y; w.x+=gg*s*(.42+.1*sin(t*9.+w.x*2.)); w.y-=gg*s*.10; return w; }
`;
export function solidMaterial() {
  if (_solid) return _solid;
  _solid = new THREE.ShaderMaterial({
    uniforms: G, vertexColors: true,
    vertexShader: COMMON + VERT_HEAD + /* glsl */`
    #ifdef USE_INSTANCING
    attribute float iGlow; varying float vGlow;
    #endif
    void main(){
      vec4 p=vec4(position,1.); vec3 n=normal;
      vFx=aFx; vUv=uv; vC=color;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vGlow=iGlow;
        #ifdef USE_INSTANCING_COLOR
        vC*=instanceColor;
        #endif
      #endif
      vec4 w=modelMatrix*p; w.xyz=swayF(w.xyz,aFx.x,w.x);
      vN=normalize(mat3(modelMatrix)*n); vW=w.xyz; vL=position; vLN=normal;
      #if defined(GROUND)||defined(FAR)
      vL=vW; vLN=vN;
      #endif
      #if defined(PUSH)&&defined(USE_INSTANCING)
      { vec2 pu=hullPush((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,.45)*clamp(position.y+1.,0.,1.); w.xz+=pu; vW.xz+=pu; }
      #endif
      gl_Position=projectionMatrix*viewMatrix*w;
      #if defined(USE_INSTANCING)&&(defined(LN)||defined(LF))
      if(uClip<.5){ float td=distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,uCamPos.xz);
      #ifdef LN
        if(td>70.)
      #else
        if(td<38.)
      #endif
        gl_Position=vec4(2.,2.,2.,1.); } // 过渡带以外只留一档
      #endif
    }`,
    fragmentShader: COMMON + FADE + /* glsl */`
    varying vec3 vW,vN,vC,vL,vLN; varying vec4 vFx; varying vec2 vUv;
    #ifdef USE_INSTANCING
    varying float vGlow;
    #endif
    void main(){
      if(uClip>1.5){ gl_FragColor=vec4(1.); return; } if(uClip>.5&&vW.y<-.06) discard; melt(vW);
      vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
      vec3 bc=vC;
      #ifdef GROUND
      { float d=distance(vW,uCamPos), q=smoothstep(70.,15.,d), hh=vW.y; float m1=uClip>.5?vn(vW.xz*.7):fbm(vW.xz*.35), m2=d<140.?vn(vW.xz*2.3):.5;
        float gr=smoothstep(.35,1.1,hh+m1*.9-.3)*smoothstep(.55,.8,n.y); vec3 G1=mix(vec3(.13,.19,.07),vec3(.27,.31,.11),m1)*(.7+.6*m2); bc=mix(bc,mix(bc,G1,.62),gr);
        if(q>.01&&uClip<.5) bc*=1.+(vn(vec2(vW.x*26.+m2*3.,vW.z*9.))-.5)*.75*gr*q;                             // 草丝
        float sz=smoothstep(.95,.35,hh+m1*.7+m2*.35)*q; if(sz>.01&&uClip<.5){ float bd=9.,b2=9.,hid=0.; vec2 sp=mat2(.8,.6,-.6,.8)*vW.xz*4.3+vec2(m1,m2)*.5, ip=floor(sp), fp=fract(sp); // 岸边卵石：大小不一，挤在一起
          for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); float h=h21(ip+g); vec2 dv=g+vec2(h,h21(ip+g+7.3))-fp; float dd=length(dv)*(.75+.6*h21(ip+g+3.1)); if(dd<bd){ b2=bd; bd=dd; hid=h; } else b2=min(b2,dd); }
          float eg=smoothstep(.02,.22,b2-bd); vec3 pcx=mix(vec3(.17,.165,.155),vec3(.34,.31,.265),hid*hid)*(.55+.45*eg)*(1.1-.5*bd); bc=mix(bc,pcx,sz*(.55+.45*eg)); }
        bc*=mix(.5,1.,smoothstep(.02,.42,hh+m2*.14));                                                       // 水线湿痕
      }
      #endif
      vec3 c=inkLightL(bc,n,vW,vL,normalize(vLN),vFx.z,vFx.w);
      float g=1.;
      #ifdef USE_INSTANCING
      g=vGlow;
      #endif
      float fl=.88+.12*sin(uTime*3.1+vW.x)+.06*sin(uTime*11.+vW.z);
      float ey=vFx.y, bed=0.; if(ey<-9.){ bed=floor(-ey*.1); ey+=bed*10.; } /* 十位是几更熄灯 */ float em=ey<0.?-ey*(.06+.94*uNight)*(bed<.5?1.:1.-.94*smoothstep(bed*.1-.012,bed*.1+.012,uLate)):ey; vec3 e=vC*em*g*fl;
      c=mix(c,c*.4+e,step(.001,em)*min(1.,em*3.));
      vec3 f=applyFog(c,vW);
      f=mix(f,max(f,e*.75),step(.001,em)*g*(1.-smoothstep(uFar*.5,uFar*.8,distance(vW,uCamPos))));
      gl_FragColor=vec4(f,1.);
    }`,
    side: THREE.DoubleSide,
  });
  _solid.userData.shared = true;
  return _solid;
}

/** 叶/花材质：贴图镂空 + iBloom 控制开放程度 */
export function leafMaterial(tex) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, uMap: { value: tex } }, vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: COMMON + VERT_HEAD + /* glsl */`
    attribute float iBloom; varying float vB;
    void main(){
      vFx=aFx; vUv=uv; vC=color; vB=iBloom;
      float r=fract(dot(aCenter,vec3(12.9,7.2,3.7)));
      float b=smoothstep(r*.6,r*.6+.4,iBloom);
      vec4 p=vec4(aCenter+(position-aCenter)*mix(aFx.y,1.,b),1.); vec3 n=normal;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
        #ifdef USE_INSTANCING_COLOR
        vC*=instanceColor;
        #endif
      #endif
      vec4 w=modelMatrix*p; w.xyz=swayF(w.xyz,aFx.x,r*6.);
      vN=normalize(mat3(modelMatrix)*n); vW=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
      #if defined(USE_INSTANCING)&&(defined(LN)||defined(LF))
      if(uClip<.5){ float td=distance((modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz,uCamPos.xz);
      #ifdef LN
        if(td>70.)
      #else
        if(td<38.)
      #endif
        gl_Position=vec4(2.,2.,2.,1.); } // 过渡带以外只留一档
      #endif
    }`,
    fragmentShader: COMMON + FADE + /* glsl */`
    uniform sampler2D uMap; varying vec3 vW,vN,vC; varying vec4 vFx; varying vec2 vUv; varying float vB;
    void main(){
      if(uClip>.5&&vW.y<-.06) discard; melt(vW);
      vec4 t=texture2D(uMap,vUv); float al=clamp((t.a-.4)/max(fwidth(t.a),.0001)+.5,0.,1.); if(al<.02) discard;
      if(uClip>1.5){ if(t.a<.5) discard; gl_FragColor=vec4(1.); return; }
      vec3 n=normalize(vN);
      vec3 base=vC*t.rgb*mix(.45,1.,vB);
      vec3 c=inkLight(base,n,vW,0.,vFx.w);
      // 透光
      float back=pow(max(dot(normalize(vW-uCamPos),uLightDir),0.),3.);
      c+=base*uLightCol*back*1.1*(uShA>.01?.35+.65*shadowAt(vW,n*2.):1.);
      c+=base*vFx.z*vB*.5;
      gl_FragColor=vec4(applyFog(c,vW),al);
    }`,
  });
  return m;
}
export { VERT_HEAD };

let _ground; export function groundMaterial() { if (_ground) return _ground; _ground = solidMaterial().clone(); _ground.uniforms = G; _ground.defines = { GROUND: 1 }; _ground.userData.shared = true; return _ground; }

/** 远山用：不受近景雾墙遮挡 */
let _far; export function farMaterial() { if (_far) return _far; _far = solidMaterial().clone(); _far.uniforms = G; _far.defines = { FAR: 1 }; _far.userData.shared = true; return _far; }
