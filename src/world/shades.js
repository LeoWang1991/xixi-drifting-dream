import * as THREE from 'three';
import { V3, damp, smooth } from '../core/util.js';
import { G } from '../core/glsl.js';

/**
 * 窗纸上的人影：入夜后水镇里偶尔有一两扇窗映出人来——看书的、梳头的、对坐下棋的、做针线的、喝茶的。
 * 过一会儿人走开，灯也跟着熄了。影子画在一张小图上：上排是身子，下排是动的那只手。
 */
const POSE = [ // 手绕着哪里转（格内坐标，左下为原点），怎么动
  { at: [0.44, 0.34], turn: t => 0.05 * Math.sin(t * 0.5) + 0.16 * smooth(0.985, 1, Math.sin(t * 0.37)) },
  { at: [0.40, 0.50], turn: t => { const c = t * 0.42 % 1; return c < 0.72 ? 0.32 - 0.62 * smooth(0, 0.72, c) : -0.3 + 0.62 * smooth(0.72, 1, c); } },
  { at: [0.31, 0.36], turn: t => 0.28 - 0.3 * smooth(0.55, 0.9, Math.sin(t * 0.33)) },
  { at: [0.43, 0.38], turn: t => 0.42 * smooth(-0.2, 1, Math.sin(t * 1.15)) },
  { at: [0.44, 0.36], turn: t => 0.5 * smooth(0.5, 0.95, Math.sin(t * 0.28)) },
];
const C = 256, N = POSE.length;
/** 画法：都是侧影。坐在灯前，影子落到窗纸上，只见腰以上 */
function atlas() {
  const cv = document.createElement('canvas'); cv.width = C * N; cv.height = C * 2; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
  const cell = (i, j, f) => { c.save(); c.beginPath(); c.rect(i * C, j * C, C, C); c.clip(); c.translate(i * C, j * C + C); c.scale(C, -C); f(); c.restore(); }, path = (P, close = true) => { c.beginPath(); c.moveTo(...P[0]); for (let i = 1; i < P.length; i++) { const q = P[i]; if (q.length === 6) c.bezierCurveTo(...q); else if (q.length === 4) c.quadraticCurveTo(...q); else c.lineTo(...q); } if (close) { c.closePath(); c.fill(); } else c.stroke(); }, line = (w, ...P) => { c.lineWidth = w; path(P, false); }, disc = (x, y, a, b = a, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
  /** 侧脸朝右：额、鼻、唇、颔。(x,y) 是头心，k 大小，d 低头多少 */
  const head = (x, y, k, d, hair) => { c.save(); c.translate(x, y); c.rotate(-d); c.scale(k, k); path([[0.02, 0.105], [0.085, 0.1, 0.092, 0.035], [0.094, 0.012], [0.118, -0.018], [0.098, -0.028], [0.106, -0.043], [0.096, -0.054], [0.1, -0.072, 0.072, -0.09], [0.035, -0.088], [0.02, -0.13], [-0.055, -0.13], [-0.06, -0.06], [-0.115, -0.03, -0.11, 0.045], [-0.08, 0.108, 0.02, 0.105]]); hair(); c.restore(); };
  const knot = () => { disc(-0.035, 0.128, 0.034, 0.03); line(0.011, [-0.085, 0.118], [0.02, 0.14]); }, bun = () => { disc(-0.1, 0.055, 0.062, 0.054, 0.5); disc(-0.055, 0.125, 0.05, 0.036, 0.4); line(0.009, [-0.16, 0.02], [-0.01, 0.17]); disc(-0.008, 0.172, 0.012); };
  /** 坐着的身子：溜肩、交领，袍子往下散开 */
  const robe = (x, y, k, lean = 0) => path([[x - 0.045 * k + lean, y], [x - 0.13 * k + lean, y - 0.05 * k, x - 0.175 * k + lean * 0.6, y - 0.17 * k], [x - 0.215 * k, y - 0.36 * k, x - 0.24 * k, -0.02], [x + 0.2 * k, -0.02], [x + 0.17 * k, y - 0.34 * k, x + 0.125 * k + lean * 0.6, y - 0.18 * k], [x + 0.1 * k + lean, y - 0.06 * k, x + 0.045 * k + lean, y]]);
  const desk = (x0, x1, y) => { c.fillRect(x0, y, x1 - x0, 0.026); c.fillRect(x1 - 0.05, -0.02, 0.026, y); };
  // 看书
  cell(0, 0, () => { robe(0.33, 0.53, 1, 0.03); head(0.4, 0.64, 1, 0.26, knot); desk(0.5, 0.97, 0.17); c.fillRect(0.86, 0.19, 0.045, 0.1); line(0.008, [0.882, 0.29], [0.882, 0.33]); });
  cell(0, 1, () => { path([[0.36, 0.45], [0.47, 0.37, 0.57, 0.33], [0.66, 0.4], [0.655, 0.355], [0.6, 0.22, 0.5, 0.2], [0.4, 0.22, 0.33, 0.3]]); path([[0.63, 0.35], [0.74, 0.54], [0.762, 0.53], [0.68, 0.33]]); disc(0.665, 0.38, 0.026); });
  // 梳头：长发垂下来，一手拢着，一手往下梳
  cell(1, 0, () => { robe(0.5, 0.53, 0.94, 0.0); head(0.53, 0.64, 1, 0.1, () => { path([[0.0, 0.11], [-0.13, 0.11, -0.13, -0.02], [-0.13, -0.2, -0.19, -0.42], [-0.1, -0.46], [-0.05, -0.25, -0.03, -0.1]]); }); c.fillRect(0.8, -0.02, 0.02, 0.24); disc(0.81, 0.34, 0.082, 0.1); c.fillRect(0.72, 0.1, 0.2, 0.022); });
  cell(1, 1, () => { path([[0.53, 0.47], [0.43, 0.5, 0.36, 0.56], [0.33, 0.53], [0.36, 0.42, 0.44, 0.34], [0.54, 0.33]]); disc(0.345, 0.56, 0.026); path([[0.3, 0.6], [0.395, 0.62], [0.4, 0.595], [0.305, 0.565]]); });
  // 对坐下棋
  cell(2, 0, () => { robe(0.17, 0.49, 0.8, 0.02); head(0.215, 0.58, 0.82, 0.2, knot); c.save(); c.translate(1, 0); c.scale(-1, 1); robe(0.16, 0.47, 0.8, 0.0); head(0.2, 0.56, 0.82, 0.05, () => { knot(); path([[0.05, -0.08], [0.1, -0.12, 0.075, -0.2], [0.03, -0.13]]); }); path([[0.19, 0.38], [0.3, 0.3, 0.34, 0.24], [0.3, 0.17], [0.16, 0.2]]); c.restore(); desk(0.36, 0.64, 0.2); c.fillRect(0.38, -0.02, 0.026, 0.22); disc(0.42, 0.236, 0.03, 0.02); disc(0.585, 0.236, 0.03, 0.02); });
  cell(2, 1, () => { path([[0.2, 0.41], [0.31, 0.38, 0.41, 0.31], [0.46, 0.325], [0.45, 0.295], [0.36, 0.2, 0.26, 0.22], [0.18, 0.28]]); disc(0.462, 0.308, 0.019); });
  // 做针线
  cell(3, 0, () => { robe(0.35, 0.52, 0.96, 0.04); head(0.425, 0.625, 1, 0.38, bun); path([[0.4, 0.4], [0.52, 0.32, 0.62, 0.3], [0.66, 0.26], [0.6, 0.1, 0.56, -0.02], [0.3, -0.02]]); disc(0.64, 0.3, 0.05, 0.062); });
  cell(3, 1, () => { path([[0.38, 0.45], [0.48, 0.38, 0.58, 0.35], [0.66, 0.37], [0.65, 0.33], [0.56, 0.24, 0.46, 0.26], [0.36, 0.34]]); disc(0.665, 0.353, 0.022); line(0.006, [0.68, 0.36], [0.715, 0.4]); });
  // 喝茶
  cell(4, 0, () => { robe(0.34, 0.53, 1, 0.0); head(0.385, 0.645, 1, 0.08, knot); desk(0.54, 0.97, 0.19); path([[0.74, 0.216], [0.71, 0.26, 0.745, 0.31], [0.79, 0.33], [0.84, 0.31], [0.87, 0.26, 0.85, 0.216]]); disc(0.793, 0.34, 0.014); line(0.014, [0.735, 0.25], [0.69, 0.31]); });
  cell(4, 1, () => { path([[0.37, 0.46], [0.48, 0.38, 0.58, 0.33], [0.645, 0.37], [0.64, 0.33], [0.56, 0.21, 0.47, 0.21], [0.38, 0.24, 0.34, 0.32]]); disc(0.648, 0.36, 0.024); path([[0.635, 0.385], [0.7, 0.385], [0.69, 0.35], [0.648, 0.35]]); });
  const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

const MAX = 6, NEAR = 50; // 同时最多两扇有人，其余几格记着已经熄了灯的窗
export class Shades {
  constructor(scene) { this.scene = scene; this.slots = []; this.T = 3; this.used = new Map(); }
  build() {
    const g = new THREE.PlaneGeometry(1, 1), A = (n, w) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.aW = A('iW', 4); this.aS = A('iS', 4);
    const at = POSE.map(p => `vec2(${p.at})`);
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: atlas() } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec4 iW,iS; varying vec2 vU; varying vec4 vW,vS; void main(){ vU=uv; vW=iW; vS=iS; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
      /* iW=(窗宽, 窗高, 朝左朝右, 人在窗里的左右)，iS=(哪一种, 手的角度, 人影浓淡, 灯熄了多少) */
      fragmentShader: `uniform sampler2D uMap; varying vec2 vU; varying vec4 vW,vS; const vec2 P[${N}]=vec2[${N}](${at});
        float cell(vec2 q,float j,float b){ if(q.x<.004||q.x>.996||q.y<0.||q.y>.996) return 0.; return texture2D(uMap,vec2((vS.x+q.x)/${N}.,(q.y+j)*.5),b).r; }
        void main(){ vec2 m=vec2((vU.x-.5)*vW.x-vW.w,vU.y*vW.y)/1.34; vec2 q=vec2(m.x*vW.z+.5,m.y); int i=int(vS.x+.5); vec2 o=P[i], d=q-o; float c=cos(vS.y), s=sin(vS.y); vec2 h=o+vec2(c*d.x+s*d.y,-s*d.x+c*d.y);
          float a=max(smoothstep(.12,.8,cell(q,1.,1.6)),smoothstep(.12,.8,cell(h,0.,1.6)))*.86*vS.z; /* 灯在人身后低处，影子往上淡一点 */ a*=1.-.18*vU.y; a=1.-(1.-a)*(1.-.9*vS.w); gl_FragColor=vec4(mix(vec3(.085,.04,.018),vec3(.022,.020,.026),vS.w),a); }` });
    const m = this.mesh = new THREE.InstancedMesh(g, mat, MAX); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.layers.set(1); m.renderOrder = 0.8; m.count = 0; this.scene.add(m);
  }
  /** homes：附近各段的房子；L：夜有多深 */
  update(dt, t, b, homes, night, late) {
    if (night < 0.5 || !homes.length) { if (this.slots.length) { this.slots = []; if (this.mesh) this.mesh.count = 0; } if (night < 0.2) this.used.clear(); return; }
    if (!this.mesh) this.build();
    this.slots = this.slots.filter(q => q.z < b.z + 12 && q.z > b.z - 80);
    if ((this.T -= dt) < 0) { this.T = 2.5; const live = this.slots.filter(q => q.t < q.len).length; if (live < 2 && this.slots.length < MAX) { const w = this.pick(b, homes, late); if (w) { this.slots.push(w); this.T = 7 + Math.random() * 8; } } }
    const M = this.mesh; M.count = this.slots.length; this.slots.forEach((q, i) => { q.t += dt; const out = smooth(q.len, q.len - 3, q.t); q.k = smooth(0, 3.5, q.t) * out; q.off = damp(q.off, q.t > q.len + 1.5 ? 1 : 0, 2.2, dt); M.setMatrixAt(i, q.m); this.aW.setXYZW(i, q.w, q.h, q.f, q.x + 0.03 * Math.sin(t * 0.23 + q.ph)); this.aS.setXYZW(i, q.p, POSE[q.p].turn(t + q.ph), q.k * smooth(0.5, 0.75, night), q.off); });
    if (M.count) { M.instanceMatrix.needsUpdate = this.aW.needsUpdate = this.aS.needsUpdate = true; }
  }
  pick(b, homes, late) {
    const O = [], p = this._p ??= V3(), n = this._n ??= V3(), m = this._m ??= new THREE.Matrix4(); for (const h of homes) for (const w of h.m.userData.wins || []) { m.multiplyMatrices(h.m.matrixWorld, w.M); p.setFromMatrixPosition(m); const d = b.z - p.z; if (d < 9 || d > NEAR || Math.abs(p.x - b.x) > 30) continue; const key = `${Math.round(p.x * 4)},${Math.round(p.y * 4)},${Math.round(p.z * 4)}`; if (this.used.has(key) || w.bed && late > w.bed * 0.1 - 0.04) continue; n.set(0, 0, 1).transformDirection(m); const f = ((b.x - p.x) * n.x + (b.z - 4 - p.z) * n.z) / Math.hypot(b.x - p.x, b.z - p.z); if (f < 0.3) continue; O.push([key, w, m.clone(), p.z, f - 0.008 * d + Math.random() * 0.5]); }
    if (!O.length) return null; const [key, w, mm, z] = O.sort((a, c) => c[4] - a[4])[0]; this.used.set(key, 1); const last = this.last, c = [0, 1, 2, 3, 4].filter(i => i !== last && (i !== 2 || w.w > 1.5)), pz = this.last = c[Math.random() * c.length | 0];
    return { m: mm.multiply(new THREE.Matrix4().makeScale(w.w, w.h, 1)), w: w.w, h: w.h, z, t: 0, len: 22 + Math.random() * 22, k: 0, off: 0, p: pz, f: pz === 2 || Math.random() < 0.5 ? 1 : -1, x: (Math.random() - 0.5) * Math.max(0, w.w - 1.3), ph: Math.random() * 40 };
  }
}

/* —————— 熄灯后的河：芦荡这一段，夜深了岸上一盏灯也没有 —————— */
/** z 处该暗去多少，0…1 */
export const hush = z => { const q = G.uHush.value; return q.z > 0.001 ? q.z * smooth(q.y + 22, q.y, Math.abs(z - q.x)) : 0; };
