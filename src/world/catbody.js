import * as THREE from 'three';
import { C, V3, clamp, smooth, prim, mat, stick, GeoBuilder } from '../core/util.js';
import { G, solidMaterial, variant } from '../core/glsl.js';
import { el, limb, Tube } from '../core/blob.js';
import { NB, skin } from './rig.js';

/**
 * 狸花猫的身子：一张没有接缝的皮，十八块骨头。脊柱顺着骨头弯，四只脚先定落点、再反推腿怎么折，所以踩得住地。
 * 站着捏，坐、卧、蜷、伸都由它弯出来。1 = 1 米：肩高约二十八厘米，头身约五十厘米。
 * 骨：0 胯 1 腰 2 胸 3 颈 4 头 5/6 左前 7/8 右前 9/10/11 左后 12/13/14 右后 15/16 前掌 17 下颌
 */
const c3 = h => { const c = C(h); return [c.r, c.g, c.b]; }, BASE = c3('#85745c');
const two = f => [-1, 1].flatMap(f);

/* 关节（站姿） */
const HIP = [0, 0.235, 0.14], MID = [0, 0.245, 0.04], CH = [0, 0.24, -0.06], NK = [0, 0.255, -0.135], HD = [0, 0.315, -0.19], TAIL = [0, 0.252, 0.196], JAW = [0, 0.302, -0.215];
const SH = s => [s * 0.036, 0.215, -0.115], EL = s => [s * 0.041, 0.135, -0.085], WR = s => [s * 0.037, 0.035, -0.105];
const HJ = s => [s * 0.036, 0.215, 0.15], KN = s => [s * 0.044, 0.135, 0.105], HK = s => [s * 0.04, 0.075, 0.185], TO = s => [s * 0.038, 0.014, 0.165];

const PARTS = [
  [0, el(0, 0.222, 0.14, 0.049, 0.06, 0.07, 0.05)], [1, limb([0, 0.226, -0.03], [0, 0.226, 0.1], 0.055, 0.052, 0.05)], [1, el(0, 0.196, 0.03, 0.044, 0.036, 0.075, 0.05)],
  [2, limb([0, 0.22, -0.105], [0, 0.224, -0.03], 0.054, 0.056, 0.05)], [2, el(0, 0.196, -0.118, 0.043, 0.056, 0.044, 0.05)],
  [3, limb([0, 0.238, -0.125], [0, 0.302, -0.188], 0.046, 0.037, 0.045)],
  /* 头：偏圆而不肥，腮有肉，吻短而方 */
  [4, el(0, 0.327, -0.205, 0.0455, 0.04, 0.045, 0.02)], ...two(s => [[4, el(s * 0.0265, 0.3145, -0.212, 0.023, 0.0205, 0.027, 0.018)], [4, el(s * 0.0095, 0.306, -0.2505, 0.0135, 0.0098, 0.0125, 0.008)], [4, el(s * 0.021, 0.3385, -0.231, 0.014, 0.0085, 0.012, 0.012)]]),
  [4, limb([0, 0.337, -0.234], [0, 0.3145, -0.257], 0.0145, 0.0078, 0.014)], [17, el(0, 0.2935, -0.244, 0.0138, 0.0078, 0.014, 0.006)], [17, el(0, 0.2945, -0.224, 0.0215, 0.0105, 0.019, 0.008)],
  ...two(s => { const f = s < 0 ? 5 : 7, h = s < 0 ? 9 : 12, p = s < 0 ? 15 : 16; return [
    [f, limb([s * 0.034, 0.212, -0.108], [s * 0.04, 0.15, -0.088], 0.033, 0.0235, 0.03)], [f, limb([s * 0.04, 0.15, -0.088], EL(s), 0.0235, 0.0205, 0.02)], [f + 1, limb(EL(s), [s * 0.037, 0.045, -0.103], 0.0198, 0.0138, 0.015)], [p, el(s * 0.037, 0.0165, -0.114, 0.0165, 0.0135, 0.0205, 0.011)], ...[-1, 0, 1].map(i => [p, el(s * 0.037 + i * 0.0088, 0.012, -0.1295 + Math.abs(i) * 0.0035, 0.0064, 0.0098, 0.0085, 0.005)]),
    [h, limb([s * 0.032, 0.205, 0.145], [s * 0.042, 0.15, 0.116], 0.045, 0.031, 0.035)], [h, limb([s * 0.042, 0.15, 0.116], KN(s), 0.031, 0.025, 0.02)], [h + 1, limb(KN(s), HK(s), 0.0245, 0.0135, 0.018)], [h + 2, limb(HK(s), [s * 0.038, 0.024, 0.17], 0.0132, 0.0125, 0.012)], [h + 2, el(s * 0.038, 0.0145, 0.156, 0.0158, 0.0132, 0.0205, 0.011)], ...[-1, 0, 1].map(i => [h + 2, el(s * 0.038 + i * 0.0085, 0.0115, 0.1405 + Math.abs(i) * 0.0035, 0.0062, 0.0094, 0.0082, 0.005)])]; }),
];

/** 毛色逐像素画（vL 是站姿里的位置）：灰褐底子上一根根深浅的麻毛；身侧是细而断续的竖纹，背脊一道深线，腿上横纹，额上 M，眼角拖两道到腮后 */
const v3 = h => `vec3(${c3(h).map(q => q.toFixed(4))})`, COAT = /* glsl */`
uniform float uCatLid,uCatJaw; varying float vJaw;
float ln1(float d,float w){ return smoothstep(w,w*.35,abs(d)); }
vec3 coat(vec3 q,vec3 m){
  const vec3 BASE=${v3('#85745c')},WARM=${v3('#a1845c')},DARK=${v3('#231c17')},CREAM=${v3('#d8c8aa')},PALE=${v3('#efe6d2')};
  float ax=abs(q.x), sx=q.x<0.?-1.:1., n1=vn(vec2(q.x*70.+9.,q.z*70.+q.y*50.)), n2=vn(vec2(q.z*26.+3.,q.y*30.+q.x*20.)), tk=vn(vec2(q.x*420.+q.y*130.,q.z*260.+q.y*210.));
  vec3 c=mix(BASE,WARM,clamp(n1*.8,0.,1.))*(.74+.5*tk);
  if(q.z<-.172&&q.y>.272){
    float X=ax,Y=q.y-.327,Z=q.z+.205,fr=smoothstep(-.014,-.03,Z),w=(vn(q.xy*130.)-.5)*.0016; vec2 ev=vec2((X-.0205)/1.16,(q.y-.3285)-(X-.0205)*.12); float ex=length(ev), ed=length(vec2(ev.x,ev.y/max(.16,1.-uCatLid))); // 眼皮合上，眼线就收成一道
    float up=smoothstep(.0125,.018,Y+max(0.,-Z-.034)*.3); // 额上：中间两细道，外侧两道粗的折下来接到眉上，一路走到头顶后面
    float M=max(max(ln1(X-.0042-max(0.,Y-.02)*.08+w,.0021),ln1(X-.0105-max(0.,Y-.018)*.22+w,.0024)),ln1(X-.0185-(Y-.022)*.45+w,.0030)); c=mix(c,DARK,M*up*.86);
    c=mix(c,DARK,ln1(Y-.0142-.16*(X-.0145)+w,.0024)*smoothstep(.006,.0095,X)*smoothstep(.0265,.022,X)*fr*.7);
    float bk=smoothstep(.0305,.0345,X)*smoothstep(.022,.006,Z); c=mix(c,DARK,(ln1(Y-.0005+(Z+.034)*.30+w,.0026)+ln1(Y+.0135+(Z+.030)*.16+w,.0023)*.85+ln1(Y-.012+(Z+.03)*.34+w,.0021)*.55)*bk*.86);
    c=mix(c,WARM*1.15,smoothstep(.0085,.004,X)*fr*smoothstep(.014,.004,Y)*.7);
    c=mix(c,PALE,fr*(smoothstep(.0158,.0128,ex)*(.16+.4*smoothstep(.0,-.006,q.y-.3285))*(1.-.6*uCatLid)+.5*ln1(X-.0095-(Y-.004)*.1,.0026)*smoothstep(.012,.006,Y)*smoothstep(-.014,-.004,Y)));
    c=mix(c,DARK*.8,fr*smoothstep(.0118,.0107,ed)); c=mix(c,DARK,fr*ln1((Y+.0035)+(X-.0095)*.9,.0016)*smoothstep(.0115,.0095,X)*smoothstep(.0055,.0075,X)*.8); // 眼线，内眼角往鼻侧拖一小笔
    c=mix(c,PALE,smoothstep(.3125,.3085,q.y+max(0.,X-.016)*.5)*smoothstep(-.026,-.037,Z)*.95); c=mix(c,PALE,smoothstep(.3005,.2955,q.y)*smoothstep(.0,-.02,Z)*.8);
    c=mix(c,DARK,fr*.55*step(.0065,X)*smoothstep(.0125,.0115,X)*smoothstep(.0014,.0007,abs(fract((q.y-.3012)/.0031)-.5)*.0031)*smoothstep(.0012,.0006,abs(fract((X-.0065)/.0034)-.5)*.0034)*smoothstep(.3095,.308,q.y)*smoothstep(.3005,.302,q.y)); // 须根的细点
    return c; }
  float leg=smoothstep(.168,.128,q.y),lo=smoothstep(.235,.165,q.y),torso=smoothstep(.15,.185,q.y)*smoothstep(-.155,-.125,q.z),wob=n2*3.6+vn(vec2(q.z*60.+1.,q.y*18.+sx*5.))*1.5+sin(q.y*42.+q.z*9.)*.5+ax*10.;
  float st=smoothstep(.22,.62,sin(q.z*236.+wob))*smoothstep(.22+lo*.24,.42+lo*.24,vn(vec2(q.z*44.+7.+sx*3.,q.y*62.+2.))*.8+.16*(1.-lo)); c=mix(c,DARK,st*torso*.84); // 竖纹：上头连着背线，往下渐细、断成点
  c=mix(c,DARK,smoothstep(.0165,.006,ax+(n2-.5)*.006)*smoothstep(.5,.85,m.y)*.85*smoothstep(-.15,-.1,q.z));
  float os=m.x*sx, bar=smoothstep(.0,.55,sin(q.y*235.+n2*2.4+(q.z<0.?0.:q.z*60.))); c=mix(c,DARK,bar*leg*smoothstep(.022,.04,q.y)*(.3+.5*smoothstep(-.3,.5,os)));
  c=mix(c,DARK,smoothstep(.25,.7,sin((q.y-q.z)*125.+n2*1.5))*smoothstep(-.115,-.15,q.z)*smoothstep(-.35,.25,m.y+.25*ax*20.)*.68); // 颈环
  c=mix(c,CREAM,clamp(smoothstep(-.35,-.9,m.y)*smoothstep(.13,.17,q.y)*.75+smoothstep(-.3,-.85,m.z)*smoothstep(-.13,-.155,q.z)*smoothstep(.275,.22,q.y)*.55+leg*smoothstep(.2,.9,-os)*.35,0.,.85)); c=mix(c,DARK,max(ln1(q.y-.232+ax*ax*6.+(n2-.5)*.006,.0038),ln1(q.y-.254+ax*ax*5.-(n2-.5)*.008,.0032)*.8)*smoothstep(-.4,-.85,m.z)*smoothstep(-.125,-.145,q.z)*smoothstep(.25,.6,n2+ax*9.)*.62); // 胸前一道项圈似的纹
  c=mix(c,CREAM,smoothstep(.034,.016,q.y)*.55); return c;
}
`;
const coat = () => BASE;

/* 姿态里的每一项。脚：前脚给腕的位置与掌的俯仰，后脚给脚尖的位置与跖的仰角（平贴地 0.1，站着 1.25） */
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'mp', 'my', 'cp', 'cy', 'np', 'ny', 'dp', 'dy', 'dr', 'ax', 'ay', 'az', 'aa', 'bx', 'by', 'bz', 'ba', 'cx', 'cY', 'cz', 'ca', 'ex', 'ey', 'ez', 'ea', 'fy', 'gy', 'te', 'tc', 'ts', 'ty', 'jaw'], K = Object.fromEntries(KEYS.map((k, i) => [k, i]));
export const NP = KEYS.length, I = K;
const STAND = { hx: 0, hy: 0.233, hz: 0.14, hp: 0, hw: 0, hr: 0, mp: 0, my: 0, cp: 0, cy: 0, np: 0.12, ny: 0, dp: 0, dy: 0, dr: 0, ax: -0.032, ay: 0.035, az: -0.108, aa: 0, bx: 0.032, by: 0.035, bz: -0.108, ba: 0, cx: -0.036, cY: 0.014, cz: 0.165, ca: 1.25, ex: 0.036, ey: 0.014, ez: 0.165, ea: 1.25, fy: 0, gy: 0, te: 0.25, tc: 1.1, ts: 0.25, ty: 0, jaw: 0 };
const P = (o, b = STAND) => ({ ...b, ...o }), F = (x, y, z, a, x2 = -x, y2 = y, z2 = z, a2 = a) => ({ ax: -x, ay: y, az: z, aa: a, bx: -x2, by: y2, bz: z2, ba: a2 }), H = (x, y, z, a, x2 = -x, y2 = y, z2 = z, a2 = a) => ({ cx: -x, cY: y, cz: z, ca: a, ex: -x2, ey: y2, ez: z2, ea: a2 });
const LIE = P({ hy: 0.08, hz: 0.11, mp: 0.05, cp: 0.02, np: 0.5, ...F(0.04, 0.026, -0.235, 0, -0.036, 0.026, -0.222), ...H(0.068, 0.014, 0.035, 0.1), te: -0.5, tc: 0.3, ts: 2.5, ty: 0.3 });
const SIT = P({ hy: 0.07, hz: 0.085, hp: 0.66, mp: 0.12, cp: -0.06, np: 0.62, ...F(0.023, 0.035, -0.118, 0), ...H(0.054, 0.014, -0.02, 0.1), te: -0.7, tc: 0.5, ts: 3.5, ty: 0.25 });
const CROUCH = P({ hy: 0.135, hz: 0.11, hp: -0.16, mp: -0.1, cp: 0.12, np: 0.15, ...F(0.036, 0.03, -0.205, 0), ...H(0.046, 0.014, 0.085, 0.5), te: -0.35, tc: 0.5, ts: 0.3 });
const POSE = {
  stand: STAND, lie: LIE, sit: SIT, crouch: CROUCH,
  loaf: P({ np: 0.42, ...F(0.02, 0.02, -0.16, 0), ts: 2.9 }, LIE), /* 农民揣 */
  curl: P({ hx: -0.06, hy: 0.074, hz: 0.085, hw: -1.5, hr: 0.22, my: 1.1, cy: 1.0, np: -0.32, ny: 0.9, dp: -0.2, dy: 0.5, dr: 0.25, ...F(0.02, 0.02, -0.045, 0, 0.045, 0.02, -0.028, 0), fy: 1.6, ...H(-0.015, 0.014, -0.02, 0.1, -0.045, 0.016, 0.0, 0.1), gy: -1.2, te: -0.6, tc: 0.3, ts: -4.3, ty: 0.25 }),
  flop: P({ hx: -0.02, hy: 0.06, hz: 0.1, hr: 1.38, my: 0.12, np: 0.1, ny: 0.1, dr: -0.55, dp: 0.1, ...F(-0.19, 0.03, -0.16, 0.1, -0.155, 0.07, -0.105, 0.1), fy: -1.5, ...H(-0.15, 0.02, 0.17, 0.9, -0.165, 0.062, 0.125, 0.9), gy: -1.3, te: -0.4, tc: 0.4, ts: -0.9, ty: -0.2 }),
  stretch: P({ hy: 0.232, hz: 0.1, hp: -0.52, mp: -0.27, cp: 0.42, np: 0.4, dp: 0.25, ...F(0.042, 0.024, -0.275, 0), ...H(0.04, 0.014, 0.15, 1.2), te: 1.15, tc: 2.1, ts: 0.2 }),
  arch: P({ hy: 0.214, hp: 0.4, mp: -0.4, cp: -0.34, np: 0.3, dp: 0.1, ...F(0.028, 0.035, -0.085, 0), ...H(0.032, 0.014, 0.135, 1.2), te: 1.35, tc: 0.9, ts: 0.3 }),
  leap: P({ hy: 0.232, hp: 0.03, np: 0.1, ...F(0.028, 0.13, -0.285, 0.35), ...H(0.034, 0.1, 0.36, 2.5), te: 0.35, tc: 0.5, ts: 0 }),
  land: P({ hy: 0.225, hp: -0.1, np: 0.15, ...F(0.03, 0.04, -0.235, 0.1), ...H(0.038, 0.06, 0.09, 1.1), te: 0.9, tc: 0.6, ts: 0 }),
  lick: P({ np: 0.5, dp: -0.42, dr: 0.16, dy: -0.1, bx: 0.01, by: 0.279, bz: -0.194, ba: 0.95 }, SIT),
  scratch: P({ hy: 0.066, hp: 0.5, hr: -0.12, mp: 0.16, my: -0.14, np: 0.28, ny: -0.25, dp: -0.12, dy: -0.35, dr: -0.55, ex: 0.07, ey: 0.2, ez: -0.075, ea: -0.85 }, SIT),
  /* 船头：后脚站在矮凳上，前爪搭着船舷往水里看；伸爪去捞时再探出去一截 */
  prop: P({ hy: 0.2, hz: -0.02, hp: 0.86, mp: 0.16, cp: -0.04, np: 0.85, dp: -0.35, ...F(0.036, 0.372, -0.288, -0.15), ...H(0.05, 0.014, 0.035, 1.05), te: -0.1, tc: 0.7, ts: 0.5 }),
  dip: P({ hy: 0.236, hz: -0.065, hp: 0.78, mp: 0.08, cp: -0.12, np: 0.35, dp: -0.75, ...F(0.045, 0.37, -0.3, -0.2, 0.03, 0.29, -0.4, -0.7), ...H(0.045, 0.014, 0.02, 1.2), te: 0.15, tc: 0.9, ts: 0.2 }),
  knead: P({ hy: 0.085, hp: 0.16, mp: 0.05, np: 0.45, dp: -0.1, ...F(0.034, 0.03, -0.2, 0) }, LIE),
  rub: P({ hp: 0.02, np: 0.3, dp: 0.35, te: 1.45, tc: 0.5, ts: 0.25 }),
}; export const POSES = Object.fromEntries(Object.entries(POSE).map(([k, o]) => [k, Float64Array.from(KEYS, q => o[q])]));

/* 皮与毛同一套花纹；毛是一层层极薄的壳，凑近了才画 */
G.uCatLid = { value: 0 }; G.uCatJaw = { value: 0 };
const catMat = fur => { const s = variant(solidMaterial(), 'RIG'), m = s.clone(), rep = (k, a, b) => { if (!m[k].includes(a)) throw new Error('猫：着色器改过了'); m[k] = m[k].replace(a, b); }; m.uniforms = s.uniforms; m.defines = { ...s.defines }; m.userData.shared = true;
  rep('fragmentShader', 'void main(){', COAT + 'void main(){'); rep('fragmentShader', 'vec3 bc=vC;', fur ? 'if(uCatJaw>.12&&vL.z<-.222&&vJaw>.1&&vJaw<.9) discard; vec3 bc=coat(vL,vLN)*(.72+.42*vGlow)*(.74+.46*hr);' : 'if(uCatJaw>.12&&vL.z<-.222&&vJaw>.1&&vJaw<.9) discard; vec3 bc=uClip>.5?vC:coat(vL,vLN);'); rep('vertexShader', 'void main(){', 'varying float vJaw; void main(){ vJaw=aB.x>16.5?aB.z:aB.y>16.5?1.-aB.z:0.;'); if (!fur) return m;
  rep('vertexShader', 'p=instanceMatrix*p;', `{ vec3 q=position; float hd=smoothstep(-.17,-.19,q.z)*smoothstep(.27,.29,q.y), fl=mix(mix(.0026,.0076,smoothstep(.03,.17,q.y)),.0042,hd); fl*=mix(1.,smoothstep(.0115,.018,length(vec2((abs(q.x)-.0205)/1.22,q.y-.3285))),step(q.z,-.215)*hd)*mix(1.,.3,smoothstep(-.236,-.25,q.z)*hd)*mix(1.,smoothstep(.006,.011,length(q-vec3(0.,.3135,-.265))),hd); p.xyz+=(n*iGlow+mat3(uBone[int(aB.x+.5)])*vec3(0.,-.35,.7)*iGlow*iGlow*(1.-hd*.5))*fl; }`);
  rep('fragmentShader', 'vec3 n=normalize(vN);', 'if(uClip>.5||!gl_FrontFacing) discard; float hr=h31(floor(vL*760.)+3.); if(hr<.2+vGlow*.72) discard; vec3 n=normalize(vN);'); rep('fragmentShader', 'g=vGlow;', 'g=1.;'); return m; };
/* 尾：深浅不匀的环，背上一道连着，尖是深的；边缘一根根散开 */
const tailMat = () => { const s = solidMaterial(), m = s.clone(), a = 'vec3 bc=vC;'; if (!m.fragmentShader.includes(a)) throw new Error('猫：着色器改过了'); m.uniforms = s.uniforms; m.userData.shared = true; m.fragmentShader = m.fragmentShader.replace('void main(){', COAT + 'void main(){').replace(a, `float ta=abs(vUv.y-.5)*2.,tk=vn(vec2(vUv.x*150.,ta*26.)),h0=h31(floor(vec3(vUv.x*240.,ta*20.,step(vUv.y,.5)))+2.),wv=vn(vec2(vUv.x*11.+4.,ta*2.)); vec3 bc=mix(${v3('#85745c')},${v3('#a1845c')},tk)*(.68+.5*h0); float rg=smoothstep(-.15,.45,sin(vUv.x*44.+wv*2.6)),sp=smoothstep(.75,.45,abs(ta-.5)*2.); bc=mix(bc,${v3('#231c17')},max(max(rg*(.45+.4*vUv.x)*(.5+.5*sp),sp*.45),smoothstep(.84,.88,vUv.x+.03*tk)*.92)*(.8+.35*h0)); if(uClip<.5&&abs(dot(n,normalize(uCamPos-vW)))<.42*h0) discard;`); return m; };
/* 耳：一片薄而微凹的叶，尖是圆的 */
const earGeo = (w, h, d) => { const P = [], N = [], X = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const v = i / 8, u = j / 4 - 1, k = w * Math.pow(1 - v * v * 0.985, 0.62) * (1 - 0.34 * v); P.push(u * k, v * h * (1 - 0.03 * u * u), d * (1 - u * u) * (1 - v * 0.55)); N.push(0, 0, 1); if (i < 8 && j < 8) { const a = i * 9 + j; X.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(X); g.computeVertexNormals(); return g; };
const bind = (x, B) => { x.onBeforeRender = (r, s, c, g, m) => { m.uniforms.uBone.value = B; m.uniformsNeedUpdate = true; }; x.frustumCulled = false; };

const Q = Array.from({ length: 5 }, () => new THREE.Quaternion()), X = Array.from({ length: 5 }, () => V3()), E = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), qs = new THREE.Quaternion(), v = V3(), u = V3(), A = V3(), B2 = V3(), KP = V3(), D = V3(), R0 = V3(), R1 = V3(), one = V3(1, 1, 1), M = new THREE.Matrix4();
const sub = (a, b) => V3(a[0] - b[0], a[1] - b[1], a[2] - b[2]), LEN = a => Math.hypot(...a.toArray());
const SP = [HIP, MID, CH, NK, HD], DS = SP.map((p, i) => i ? sub(p, SP[i - 1]) : V3()), LEG = [-1, 1].map(s => ({ s, f: { j: sub(SH(s), CH), a: sub(EL(s), SH(s)), b: sub(WR(s), EL(s)), J: [SH(s), EL(s), WR(s)] }, h: { j: sub(HJ(s), HIP), a: sub(KN(s), HJ(s)), b: sub(HK(s), KN(s)), J: [HJ(s), KN(s), HK(s)], m: LEN(sub(HK(s), TO(s))), a0: Math.atan2(HK(s)[1] - TO(s)[1], HK(s)[2] - TO(s)[2]) } }));

export class CatBody {
  constructor() { this.g = new THREE.Group(); this.B = Array.from({ length: NB }, () => new THREE.Matrix4()); this.head = new THREE.Group(); this.g.add(this.head); this.fur = []; this.eyes = []; this.ears = []; this.br = 0; this.wave = 0; this.flick = 0; }
  *build() {
    const m = catMat(false), sm = solidMaterial(), H = this.head, add = (geo, p = H) => { const x = new THREE.Mesh(geo, sm); x.renderOrder = 2; p.add(x); return x; }, L = (x, y, z) => V3(x, y - HD[1], z - HD[2]), o = { stroke: 0, snow: 4 };
    const geo = yield* skin(PARTS, 0.0076, coat, [], { soft: 1.9, crisp: [17], stroke: 0 }); this.body = new THREE.Mesh(geo, m); this.body.renderOrder = 2; bind(this.body, this.B); this.g.add(this.body); yield;
    { const b = new GeoBuilder(), at = (x, y, z) => { const p = L(x, y, z); return [p.x, p.y, p.z]; }; b.add(prim.sphere(8, 6), mat(...at(0, 0.3138, -0.2655), 0.5, 0, 0, 0.0054, 0.0033, 0.003), C('#7e4a3e'), o); for (const s of [-1, 1]) { stick(b, L(0, 0.3105, -0.2672), L(s * 0.0035, 0.3045, -0.2662), 0.0005, 0.0004, C('#5a4436'), { n: 3, ...o }); for (let i = 0; i < 4; i++) { const r = L(s * 0.0165, 0.3025 + i * 0.0022, -0.2545), k = L(s * (0.05 + (i % 2) * 0.006), 0.2985 + i * 0.0072, -0.2455 + i * 0.004), e = L(s * 0.085, 0.289 + i * 0.0105, -0.226 + i * 0.004); stick(b, r, k, 0.0004, 0.0003, C('#f4efe2'), { n: 3, ...o }); stick(b, k, e, 0.0003, 0.00015, C('#f4efe2'), { n: 3, ...o }); } for (let i = 0; i < 2; i++) stick(b, L(s * 0.018, 0.3435, -0.2365), L(s * (0.026 + i * 0.008), 0.369 - i * 0.004, -0.245), 0.0004, 0.0002, C('#f4efe2'), { n: 3, ...o }); } this.face = add(b.build()); } yield;
    /* 眼：圆眼仁里一道竖瞳，亮处细、暗处圆 */ this.eyes = [-1, 1].map(s => { const e = new THREE.Group(), b = new GeoBuilder(), d = new GeoBuilder(); e.position.copy(L(s * 0.0205, 0.3285, -0.2428)); e.rotation.set(0.06, -s * 0.34, 0, 'YXZ'); H.add(e); b.add(prim.sphere(14, 10), mat(0, 0, 0, 0, 0, s * 0.14, 0.0113, 0.0099, 0.0086), C('#17110c'), o); b.add(prim.sphere(14, 10), mat(0, 0, -0.0016, 0, 0, s * 0.14, 0.0107, 0.0093, 0.0083), C('#a3a845'), { ...o, emis: 0.05 }); add(b.build(), e); d.add(prim.sphere(10, 8), mat(0, 0, -0.0078, 0, 0, 0, 0.0058, 0.0078, 0.003), C('#0a0807'), o); const p = add(d.build(), e), l = new GeoBuilder(); l.add(prim.sphere(5, 4), mat(0.0028, 0.0036, -0.0106, 0, 0, 0, 0.0013), C('#ffffff'), { ...o, emis: 0.6 }); add(l.build(), e); e.userData.p = p; return e; }); yield;
    /* 耳：宽底、微微外翻，里头一撮浅毛 */ this.ears = [-1, 1].map(s => { const e = new THREE.Group(), b = new GeoBuilder(); e.position.copy(L(s * 0.0285, 0.352, -0.196)); H.add(e); e.userData = { rz: -s * 0.3, ry: -s * 0.42, a: 0, b: 0 }; const O = { ...o, emis: 0 }; b.add(earGeo(0.0225, 0.05, 0.0095), mat(0, -0.004, 0.002, -0.08, 0, 0), C('#7d6a52'), { ...O, stroke: 0.1, shade: p => 1 - 0.55 * smooth(0.034, 0.046, p.y) - 0.25 * smooth(0.0075, 0.002, p.z) }); b.add(earGeo(0.0195, 0.0445, 0.0092), mat(0, -0.004, 0.0002, -0.08, 0, 0), C('#c7a48c'), { ...O, shade: p => 0.62 + 0.4 * smooth(0.0, 0.03, p.y) }); for (let i = 0; i < 9; i++) { const q = (i - 4) / 4; stick(b, V3(q * 0.016, 0.001, 0.0035), V3(q * 0.009 - s * 0.002, 0.014 + (i * 7 % 5) * 0.0025, 0.0005), 0.0009, 0.0002, C('#e9dfc8'), { n: 3, ...O }); } add(b.build(), e); return e; }); yield;
    /* 张嘴才看见的舌与口 */ this.mouth = new THREE.Group(); this.mouth.position.copy(L(0, 0.2995, -0.24)); H.add(this.mouth); { const b = new GeoBuilder(); b.add(prim.sphere(10, 7), mat(0, 0, 0, 0, 0, 0, 0.0165, 0.0125, 0.0165), C('#3a1414'), o); b.add(prim.sphere(9, 6), mat(0, -0.0085, -0.0085, -0.35, 0, 0, 0.0068, 0.0028, 0.011), C('#c9716c'), o); for (const s of [-1, 1]) b.add(prim.cone(5), mat(s * 0.0072, 0.004, -0.0125, Math.PI, 0, 0, 0.0012, 0.0062, 0.0012), C('#f4eee0'), o); add(b.build(), this.mouth); this.mouth.visible = false; }
    this.tongue = new THREE.Group(); this.tongue.position.copy(L(0, 0.2995, -0.2565)); H.add(this.tongue); { const b = new GeoBuilder(); b.add(prim.sphere(9, 6), mat(0, -0.002, -0.006, -0.5, 0, 0, 0.0052, 0.0022, 0.0105), C('#d17e78'), o); add(b.build(), this.tongue); this.tongue.visible = false; } yield;
    this.tail = new Tube(26, 10, t => (0.0182 - 0.0046 * t) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 16))) + 0.0004, () => BASE, 4); { const u = this.tail.geo.attributes.uv; for (let i = 0; i <= 26; i++) for (let j = 0; j < 10; j++) u.setXY(i * 10 + j, i / 26, j / 10); } this.tail.carry = true; this.tail.geo.attributes.color.array.forEach((_, i, A) => { A[i] = BASE[i % 3] * (i / 30 % 3 < 1.2 ? 0.45 : 1); }); const tm = this.tm = new THREE.Mesh(this.tail.geo, solidMaterial()); tm.renderOrder = 2; tm.frustumCulled = false; this.g.add(tm);
    const N = 8, fg = geo.clone(), I4 = new THREE.Matrix4(); fg.setAttribute('iGlow', new THREE.InstancedBufferAttribute(new Float32Array(N).map((_, i) => (i + 1) / N), 1)); const f = new THREE.InstancedMesh(fg, catMat(true), N); for (let i = 0; i < N; i++) f.setMatrixAt(i, I4); bind(f, this.B); f.renderOrder = 3; f.layers.set(3); f.visible = false; this.late = f; yield;
  }
  /** 绒毛和尾巴的细活不抢开场的时间：开画后再在后台编好，编好了才换上 */
  dress(compile) { const g = new THREE.Group(), t = new THREE.Mesh(this.tail.geo, tailMat()); g.add(this.late, t); const ok = compile(g); return () => { if (!ok()) return false; this.tm.material = t.material; this.g.add(this.late); this.fur.push(this.late); return true; }; }
  bone(i, pos, rot, J, s = one) { const m = this.B[i]; m.compose(pos, rot, s); M.makeTranslation(-J[0], -J[1], -J[2]); m.multiply(M); }
  /** 两截骨头够向一点：返回中间的关节，够不着就伸直 */
  reach(a, t, l1, l2, pole) { u.subVectors(t, a); const d0 = u.length() || 1e-6, d = clamp(d0, Math.abs(l1 - l2) + 0.004, l1 + l2 - 0.0015); u.multiplyScalar(1 / d0); t.copy(a).addScaledVector(u, d); const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d); pole.addScaledVector(u, -pole.dot(u)).normalize(); return KP.copy(a).addScaledVector(u, k).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - k * k))); }
  seg(i, a, b, rest, qp, J) { R0.copy(rest).normalize().applyQuaternion(qp); R1.subVectors(b, a).normalize(); qs.setFromUnitVectors(R0, R1).multiply(qp); this.bone(i, a, qs, J); }
  /** p：一组姿态数；t：时间 */
  solve(p, t) {
    const s = 1 + 0.02 * this.br; X[0].set(p[0], p[1], p[2]); Q[0].setFromEuler(E.set(p[3], p[4], p[5])); const sum = p[3] + p[6] + p[8], rot = [0, [p[6], p[7], 0], [p[8], p[9], 0], [p[10] - sum, p[11], 0], [p[12] - p[10], p[13], p[14]]];
    for (let i = 1; i < 5; i++) { X[i].copy(DS[i]).applyQuaternion(Q[i - 1]).add(X[i - 1]); Q[i].copy(Q[i - 1]).multiply(q.setFromEuler(E.set(...rot[i]))); } for (let i = 0; i < 5; i++) this.bone(i, X[i], Q[i], SP[i], i === 1 || i === 2 ? v.set(s, s, 1) : one);
    this.bone(17, A.set(JAW[0] - HD[0], JAW[1] - HD[1], JAW[2] - HD[2]).applyQuaternion(Q[4]).add(X[4]), qs.copy(Q[4]).multiply(q.setFromEuler(E.set(-p[37] * 0.8, 0, 0))), JAW); this.head.position.copy(X[4]); this.head.quaternion.copy(Q[4]);
    for (let k = 0; k < 2; k++) { const { s, f, h } = LEG[k], i = 15 + k * 4, n = 23 + k * 4;
      A.copy(f.j).applyQuaternion(Q[2]).add(X[2]); B2.set(p[i], p[i + 1], p[i + 2]); { const k = smooth(-0.03, 0.05, B2.y - A.y); D.set(s * (0.25 + 1.1 * k), -0.15 - 0.75 * k, 1 - 1.25 * k).applyQuaternion(Q[2]); } /* 抬爪过肩时，肘往外往下开 */ const e = this.reach(A, B2, LEN(f.a), LEN(f.b), D); this.seg(5 + k * 2, A, e, f.a, Q[2], f.J[0]); this.seg(6 + k * 2, e, B2, f.b, Q[2], f.J[1]); this.bone(15 + k, B2, q.setFromEuler(E.set(p[i + 3], p[31], 0)), f.J[2]);
      A.copy(h.j).applyQuaternion(Q[0]).add(X[0]); const a = p[n + 3], w = p[32]; B2.set(Math.sin(w) * Math.cos(a), Math.sin(a), Math.cos(w) * Math.cos(a)).multiplyScalar(h.m).add(D.set(p[n], p[n + 1], p[n + 2])); D.set(s * 0.45, 0.25, -1).applyQuaternion(Q[0]); const c = this.reach(A, B2, LEN(h.a), LEN(h.b), D), b = 9 + k * 3; this.seg(b, A, c, h.a, Q[0], h.J[0]); this.seg(b + 1, c, B2, h.b, Q[0], h.J[1]); this.bone(b + 2, B2, q.setFromEuler(E.set(h.a0 - a, w, 0)), h.J[2]); }
    /* 尾巴：从尾根一节节接出去，碰到地就贴着地走；尾尖自己有主意 */ A.set(TAIL[0] - HIP[0], TAIL[1] - HIP[1], TAIL[2] - HIP[2]).applyQuaternion(Q[0]).add(X[0]); const n = 26, d = 0.285 / n; let el = p[33], ya = p[4] + p[36]; const T = this.T ??= Array.from({ length: n + 1 }, () => V3()); T[0].copy(A); D.set(0, 0.1, 1).applyQuaternion(Q[0]);
    for (let i = 1; i <= n; i++) { const k = i / n, tip = smooth(0.4, 1, k); el += p[34] / n + Math.sin(t * 1.3 - k * 3) * 0.012 * this.wave; ya += p[35] / n + (Math.sin(t * 1.7 - k * 3.4) * 0.03 * this.wave + this.flick * Math.sin(t * 7.5 - k * 2.6) * 0.17 * tip); u.set(Math.sin(ya) * Math.cos(el), Math.sin(el), Math.cos(ya) * Math.cos(el)); if (k < 0.16) u.lerp(D, 1 - k / 0.16).normalize(); T[i].copy(T[i - 1]).addScaledVector(u, d); const fl = 0.0155 - 0.004 * k; if (T[i].y < fl) { T[i].y = fl; el = Math.max(el, 0); } }
    this.tail.set(k => T[Math.round(k * n)]);
  }
}
