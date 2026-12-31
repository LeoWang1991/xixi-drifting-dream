import * as THREE from 'three';
import { V3, C, TAU, GeoBuilder, prim, mat, stick, clamp, lerp, smooth, noise2, fbm } from '../core/util.js';
import { G, COMMON, solidMaterial } from '../core/glsl.js';
import { plant } from './flora.js';
import { GROT, land } from './river.js';

/** 水道后半程的三处景：石幔与边石坝、满顶洞萤映在静水里、一口露天的深坑里落下来的一线泉 */
const { pos, wide, tall, arch, D1, D3 } = GROT, Z = { stroke: 0.25, snow: 0 };
const surf = (V, K, idx, want) => { const g = new THREE.BufferGeometry(), A = (n, v, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, s)), n = V.length / 3; A('position', V, 3); A('color', K, 3); A('uv', new Array(n * 2).fill(0), 2); A('aCenter', V, 3); A('aFx', new Array(n).fill([0, 0, 0.28, 0]).flat(), 4); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; let q = 0; for (let i = 0; i < n; i++) q += N.getX(i) * want.x + N.getY(i) * want.y + N.getZ(i) * want.z; if (q < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g; };
const cream = C('#efe4cf'), ochre = C('#c8a074'), ash = C('#a8a69c');

/** 石幔：水顺着石壁流了几万年，凝成一层层垂下来的帘。它就是洞壁的一部分：返回 [这里有多厚的幔 0..1, 往里鼓出多少, 褶的明暗] */
export const drape = (u, sg, y) => { const w = smooth(22, 15, Math.abs(u - D1)); if (w <= 0 || y < -1.9) return [0, 0, 0]; const m = noise2(u * 0.155 + sg * 4.3, 2.5), k = w * smooth(0.40, 0.56, m) * smooth(8.5 + 5 * m, 5 + 5 * m, y); if (k <= 0) return [0, 0, 0]; const tr = y * 0.42 + 0.9 * noise2(u * 0.28, sg * 5), q = tr - Math.floor(tr), fd = Math.abs(Math.sin(u * 1.65 + 1.3 * noise2(u * 0.4, y * 0.12 + sg))); return [k, k * (0.5 + 1.5 * smooth(6, -0.5, y) + 0.55 * fd + 0.5 * Math.pow(1 - q, 2)), fd * (0.55 + 0.45 * (1 - q))]; };
/** 边石坝：一池叠一池的浅水，池沿弯弯曲曲 */
function pools(at, u0, sd) {
  const V = [], K = [], idx = [], nT = 48, w = C('#6d9a90'), deep = C('#41676a'), t = new THREE.Color(); [[4.6, 0.10], [3.6, 0.42], [2.7, 0.78], [1.8, 1.18]].forEach(([R, y], n) => { const b0 = V.length / 3, c = [u0 + (n % 2 ? 0.7 : -0.5), wide(u0) + 0.5]; const rim = a => R * (1 + 0.10 * Math.sin(a * 5 + n * 2) + 0.07 * Math.sin(a * 11 + n) + 0.12 * (noise2(Math.cos(a) * 2 + n, Math.sin(a) * 2) - 0.5));
    for (let i = 0; i <= nT; i++) { const a = -Math.PI * (i / nT), r = rim(a); [[0.05, -0.07, 1], [0.62, -0.06, 1], [0.93, -0.05, 1], [0.955, 0.05, 0], [1.0, 0.045, 0], [1.05, -0.12, 0], [1.10, -0.6, 0], [1.13, -1.5, 0]].forEach(([k, dy, wt], j) => { const f = 1 + (k - 1) * (R > 2 ? 1 : 1.4), q = at(c[0] + Math.cos(a) * r * f, sd * (c[1] + Math.sin(a) * r * f), y + dy + (j > 5 ? 0.05 * Math.sin(a * 30) : 0)); V.push(q.x, q.y, q.z); if (wt) t.copy(deep).lerp(w, j / 2); else t.copy(cream).lerp(ochre, j > 4 ? 0.35 + 0.4 * noise2(a * 9, n) : 0.1).multiplyScalar(j > 4 ? 0.8 : 1); K.push(t.r, t.g, t.b); }); }
    for (let i = 0; i < nT; i++) for (let j = 0; j < 7; j++) { const a = b0 + i * 8 + j, d = a + 8; idx.push(a, d, a + 1, a + 1, d, d + 1); } }); return surf(V, K, idx, V3(0, 1, 0));
}
/* 一线细泉：几缕水丝往下抽，越落越散 */
const threadMat = () => new THREE.ShaderMaterial({ uniforms: G, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `varying vec3 vW; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: COMMON + `varying vec3 vW; varying vec2 vUv; void main(){ if(uClip>1.5) discard; float f=1.-vUv.y, x=vUv.x*2.-1.+.10*sin(f*5.+uTime*.7)*f, w=mix(.12,.80,pow(f,.8)); /* 三层水丝，各走各的快慢，近看也不成格子 */ float X=vUv.x*13.+.6*sin(vW.y*.5+uTime*1.3), s1=.5+.5*sin(X*1.7+2.2*sin(vW.y*.16+uTime*2.6+X*.4)), s2=vn(vec2(vUv.x*26.+sin(vW.y*.35)*.8,vW.y*.05+uTime*1.1)); s1=mix(s1,vn(vec2(X,vW.y*.07+uTime*1.7)),.6); float a=smoothstep(w,w*.25,abs(x))*mix(.35,1.,smoothstep(.3,.9,s1*.62+s2*.5))*mix(.62,.26,f)*smoothstep(0.,.04,vUv.y)*smoothstep(1.,.97,vUv.y); a*=smoothstep(1.5,7.,distance(vW,uCamPos)); gl_FragColor=vec4((uAmbCol*.8+uLightCol*.7)*vec3(.95,1.,1.02),a*.85); }` });

export function* karst(o, at, roofY, r) {
  const gp = o.group, zone = (m, a, b) => { o.zones.push({ m, a, b }); m.layers.set(1); gp.add(m); };
  // —— 石幔厅 ——
  const b = new GeoBuilder(), F = { stroke: 0.25, snow: 0 }; 
  b.add(pools(at, D1 - 3, -1), mat(), C('#fff'), { stroke: 0.1, snow: 0 }); yield;
  /* 水边一簇簇石笋，一节节地长，敲得响 */ for (const [du, sd, k, dg] of [[0.5, 1, 1, 2], [-12, 1, 0.8, 4], [13, -1, 0.9, 7], [6.5, 1, 0.75, 6], [-17, -1, 0.7, 5]]) for (let e = 0; e < 5; e++) { const u = D1 + du + (e ? r.range(-1.7, 1.7) : 0), l = sd * (wide(u) - 0.5 + (e ? r.range(-0.5, 0.9) : -0.2)), p = at(u, l, 0), h = k * (e ? r.range(0.7, 1.7) : 2.7), R0 = k * (e ? 0.30 : 0.46), n = e ? 9 : 14, lx = r.range(-0.12, 0.12), lz = r.range(-0.12, 0.12); let a = null, w0 = 0; for (let i = 0; i <= n; i++) { const f = i / n, w = R0 * (1 - 0.62 * Math.pow(f, 0.8)) * (1 + 0.16 * (i % 2) + 0.12 * (noise2(i, e + du) - 0.5)) * (f > 0.94 ? 0.6 : 1) + (i ? 0 : R0 * 0.7), q = V3(p.x + lx * f * f * 2, -0.9 + (h + 0.9) * f, p.z + lz * f * f * 2); if (a) stick(b, a, q, w0, w, cream.clone().lerp(ochre, 0.45 + 0.4 * noise2(i * 0.7, du)).lerp(ash, 0.6).multiplyScalar(0.66 + 0.2 * f), { n: 11, ...F }); a = q; w0 = w; } if (!e) o.items.push({ kind: 'drip', x: p.x, y: 1.4, z: p.z, r: 0.95, deg: dg }); }
  zone(new THREE.Mesh(b.build(), solidMaterial()), D1 - 20, D1 + 20); yield;
  // —— 天坑：崖口有树，一线泉水从亮处落下来 ——
  const w = o.wins[o.wins.length - 1], T = tall(w.u) + 4.5, fu = w.u + 2.2, fl = w.lat - Math.sign(w.lat) * -w.r * 0.52, f0 = at(fu, fl, 0); o.thread = f0; const mt = threadMat(); for (const a of [0.4, 0.4 + Math.PI / 2]) { const g = new THREE.PlaneGeometry(2.3, T, 1, 10); const m = new THREE.Mesh(g, mt); m.position.set(f0.x, T / 2, f0.z); m.rotation.y = a; m.renderOrder = 7; zone(m, w.u - 6, w.u + 6); } yield;
  const L = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r.range(-0.2, 0.2), R = w.r + r.range(3.2, 5.6), p = pos(w.u + Math.sin(a) * R, w.lat + Math.cos(a) * R); L.push({ x: p.x, y: land(p.x, -p.s) + 0.1, z: -(p.s - o.S0), s: r.range(0.7, 1.2), rot: r() * TAU, tx: 0, tz: 0 }); } { const t = plant('green', L); t.userData.lod?.(0); o.zones.push({ m: t, a: w.u - 6, b: w.u + 6 }); gp.add(t); } yield;
  /* 坑里打着旋的燕子 */ o.swift = Array.from({ length: 6 }, (_, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0.34, 0.02, -0.16, 0, 0, -0.05, 0, 0, 0.12, 0, 0, -0.05, -0.34, 0.02, -0.16, 0, 0.01, 0.17, 0.035, 0, -0.1, -0.035, 0, -0.1, 0, 0, -0.05, 0.05, 0, -0.25, 0, 0, -0.16, 0, 0, -0.05, 0, 0, -0.16, -0.05, 0, -0.25], 3)); const m = new THREE.Mesh(g, o.swiftM ??= new THREE.MeshBasicMaterial({ color: '#23262c', side: THREE.DoubleSide })); m.userData = { a: i * 1.1, r: r.range(2.4, 5.6), y: r.range(7, 13), v: r.range(0.7, 1.05), c: at(w.u, w.lat, 0) }; zone(m, w.u - 6, w.u + 6); return m; });
}
