import * as THREE from 'three';
import { rng, C, V3, TAU, clamp, lerp, smooth, noise2, fbm, ridge, GeoBuilder, prim, mat } from '../core/util.js';
import { G, COMMON, solidMaterial } from '../core/glsl.js';
import { CELL, FALL, cx, hw, land as height } from './river.js';
import { Billboards } from './life.js';
import { tex } from './textures.js';
import { plant } from './flora.js';

/** 枫山尽头的瀑布：石壁自成一片，水从豁口翻下来，在半腰的石台上碎一次，再落进潭里，流入河中。坐标：a 沿河往前，d 往岸里，y 高 */
let _mat, _bill;
const waterMat = () => { if (_mat) return _mat; _mat = new THREE.ShaderMaterial({ uniforms: { ...G }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: COMMON + /* glsl */`
    attribute vec4 aF; varying vec3 vW; varying vec4 vF; void main(){ vF=aF; vec3 p=position; float k=aF.y; p.x+=(vn(vec2(p.z*2.1,k*5.-uTime*1.7))-.5)*.22*k; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: COMMON + /* glsl */`
    varying vec3 vW; varying vec4 vF; // u -1..1，落程 0..1，半宽，层
    void main(){ if(uClip>1.5) discard; if(uClip>.5&&vW.y<-.06) discard; float l=vF.y*FL, t=uTime, ux=vF.x*(1.02+.75*(vn(vec2(vF.w*9.+sign(vF.x)*4.,l*.55-t*.35))-.42)+.35*(vn(vec2(sign(vF.x)*7.,l*1.9-t*2.2))-.5)), u=ux*vF.z; float acc=l*.55+l*l*.012; // 越落越快，纹路越拉越长
      float a=vn(vec2(u*5.2+vF.w*7.,acc*1.1-t*2.5)), b=vn(vec2(u*13.+vF.w*3.+a*.6,acc*2.1-t*3.9)), c=vn(vec2(u*31.,acc*3.2-t*5.2)); float s=a*.42+b*.36+c*.30;
      float e=1.-pow(min(1.,abs(ux)),2.+a*1.5); float al=smoothstep(.30,.62,s+e*.22)*smoothstep(0.,.32,e); al=mix(al,min(1.,al+.35),smoothstep(.12,0.,vF.y)); al*=mix(.95,.62,smoothstep(.55,1.,vF.y)); if(vF.w>.5) al*=.72;
      vec3 wc=mix(vec3(.42,.56,.62),vec3(.96,.98,1.),smoothstep(.35,.78,s)); vec3 col=wc*(uAmbCol*1.05+uLightCol*.62+uFlash*vec3(.5,.55,.7)); col+=wc*pointLights(vW,normalize(uCamPos-vW))*.8;
      float fd=smoothstep(uFar*.84,uFar*.7,distance(vW.xz,uCamPos.xz)); if(al*fd<.01) discard; gl_FragColor=vec4(applyFog(col,vW),al*fd*(uClip>.5?.8:1.)); }`.replace(/FL/g, FALL.h.toFixed(1)) }); _mat.userData.shared = true; return _mat; };

export function* waterfall(ch, taken) {
  const { s, sd, d: D, h: H } = FALL; let ds = s - ch.s0; if (ds < -30 || ds > CELL + 30) return; const z0 = ch.z0 - ds, X0 = cx(z0) + sd * hw(z0);
  for (const [a, d, q] of [[0, 4, 9], [0, 11, 10], [-9, 8, 4], [9, 8, 4], [0, 19, 5]]) taken.push([X0 + sd * d, z0 - a, q]);
  if (ds < 0 || ds >= CELL) return;
  const r = rng(91), own = g => { ch.own.push(g); return g; }, cT = Math.cos(FALL.turn), sT = Math.sin(FALL.turn), P = (a, d, y) => V3(X0 + sd * (D + (d - D) * cT - a * sT), y, z0 - (a * cT + (d - D) * sT));
  // —— 石壁：竖向劈开的一条条石棱，几道横的石台 ——
  const lip = a => H - 0.35 + 0.9 * smooth(1.6, 4.2, Math.abs(a)) + (fbm(a * 0.23 + 3, 1.7, 3) - 0.45) * 3.4 * smooth(2, 9, Math.abs(a)) - 5.5 * smooth(13, 24, Math.abs(a)); // 壁顶高低
  const face = (a, y) => { const aa = Math.abs(a), v = clamp(y / H); let q = D + 1.3 * smooth(3.4, 0.6, aa) + 0.05 * y * smooth(2, 8, aa) + 0.028 * a * a * 0.6; q -= 1.35 * smooth(0.36, 0.33, v) * smooth(8.5, 3, aa) + 0.7 * smooth(0.70, 0.67, v) * smooth(1.8, 4, aa); q -= (ridge(a * 0.34 + 4, y * 0.05 + 1, 3) - 0.4) * 2.4 * smooth(1.2, 3.2, aa); q -= (ridge(a * 1.05, y * 0.12 + 7, 2) - 0.4) * 0.7; q -= (fbm(a * 0.7, y * 0.9 + 3, 3) - 0.45) * 0.9; return q; };
  { const NA = 84, NY = 34, pos = [], col = [], fx = [], idx = [], t = new THREE.Color(), rock = C('#7d776e'), dark = C('#4c4a47'), moss = C('#6d7a48'), wet = C('#3c3f41'); const W = 25, at = (i, j) => { const a = -W + 2 * W * i / NA, top = Math.max(1.2, lip(a)), k = j / (NY - 5); if (j <= NY - 5) { const y = -1.8 + (top + 1.8) * k; return [a, face(a, y), y]; } const b = (j - NY + 5) / 5; return [a, face(a, top) + b * 9.5, top + 0.25 * Math.sin(b * 3) + (noise2(a * 0.8, b * 6) - 0.5) * 0.5 - b * b * 0.8]; };
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) { const [a, d, y] = at(i, j), p = P(a, d, y); pos.push(p.x, p.y, p.z - z0); const e = fbm(a * 0.6, y * 0.6, 3), cr = ridge(a * 1.05, y * 0.12 + 7, 2); t.copy(dark).lerp(rock, clamp(0.25 + cr * 0.75 + (e - 0.45) * 0.9)); const top = j > NY - 6 ? 1 : smooth(0.55, 0.75, fbm(a * 0.3 + 9, y * 0.5, 3)) * 0.7; t.lerp(moss, top * 0.8); t.lerp(wet, 0.75 * smooth(4.6, 1.8, Math.abs(a + 0.4)) * smooth(H, H - 1, y) + 0.4 * smooth(1.6, 0, y)); col.push(t.r, t.g, t.b); fx.push(0, 0, 0.85, 2.2); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const q = j * (NA + 1) + i, u = q + NA + 1; if (sd > 0) idx.push(q, q + 1, u, q + 1, u + 1, u); else idx.push(q, u, q + 1, q + 1, u, u + 1); }
    const g = own(new THREE.BufferGeometry()), A = (n, v, c) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, c)); A('position', pos, 3); A('color', col, 3); A('aFx', fx, 4); A('aCenter', pos, 3); A('uv', new Array(pos.length / 3 * 2).fill(0), 2); g.setIndex(idx); g.computeVertexNormals(); { /* 法线朝河 */ const N = g.attributes.normal; let q = 0; for (let i = 0; i < N.count; i++) q += N.getX(i) * -sd; if (q < 0) { for (let i = 0; i < idx.length; i += 3) { const x = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = x; } g.setIndex(idx); g.computeVertexNormals(); } } g.computeBoundingSphere(); const m = new THREE.Mesh(g, solidMaterial()); m.position.z = z0; ch.group.add(m); }
  yield;
  // —— 潭边乱石 ——
  { const b = new GeoBuilder(), rk = (a, d, y, q, c = '#6e6a63') => { const g = new THREE.IcosahedronGeometry(1, 2), N = g.attributes.position; for (let i = 0; i < N.count; i++) { const v = V3().fromBufferAttribute(N, i), k = 0.72 + 0.55 * fbm(v.x * 1.3 + a * 3 + 9, v.y * 1.3 + v.z * 1.7 + d * 2 + 5, 3); N.setXYZ(i, v.x * k, v.y * k * 0.72, v.z * k); } g.computeVertexNormals(); const p = P(a, d, y); b.add(g, mat(p.x, p.y, p.z, r() * 0.4, r() * TAU, r() * 0.4, q), C(c).multiplyScalar(r.range(0.8, 1.12)), { stroke: 0.85, snow: 2, shade: v => 0.55 + 0.5 * clamp((v.y + 0.1) / 0.8) }); };
    for (const [a, d, y, q] of [[-3.4, D - 1.6, 0.1, 1.5], [3.6, D - 1.2, 0.2, 1.7], [-5.6, D - 3, 0.2, 1.2], [5.9, D - 3.6, 0.1, 1.35], [1.3, D - 2.6, -0.25, 0.85], [-1.9, D - 3.1, -0.3, 0.7], [-6.6, D - 6, 0.2, 0.95], [6.9, D - 6.6, 0.25, 1.05], [-5.8, 1.2, 0.05, 0.8], [6.0, 0.6, 0.0, 0.9], [4.6, D - 5.2, -0.3, 0.6], [-4.3, D - 5.4, -0.25, 0.55], [-7.4, 2.8, 0.4, 0.7], [7.6, 3.4, 0.4, 0.8]]) rk(a, d, y, q); const g = own(b.build()); ch.group.add(new THREE.Mesh(g, solidMaterial())); }
  yield;
  // —— 水 ——
  { const pos = [], F = [], idx = []; let n = 0; const strand = (a0, w0, w1, lay, off, y0 = H - 0.3, drift = 0) => { const NV = 34, NU = 8, q = n; for (let j = 0; j <= NV; j++) { const v = j / NV; let y, d; if (v < 0.09) { const k = v / 0.09; y = y0 + 0.12 * (1 - k * k); d = face(a0, y0 - 0.4) + 2.2 * (1 - k) - 0.35; } else { const k = (v - 0.09) / 0.91; y = lerp(y0, -0.05, k); const st = H * 0.36, dl = face(a0, y0 - 0.4) - 0.35; const f1 = Math.sqrt(Math.max(0, y0 - y)) * 0.2; d = dl - f1; if (y < st) d = Math.min(d, face(a0, st - 0.6) - 0.3) - Math.sqrt(st - y) * 0.42 - 0.25; } const w = lerp(w0, w1, v * v * 0.6 + v * 0.4) * (y < H * 0.36 ? 1.22 : 1); for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, p = P(a0 + drift * v + u * w, d - off + 0.22 * u * u, y); pos.push(p.x, p.y, p.z - z0); F.push(u, v, w, lay); n++; } } for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = q + j * (NU + 1) + i, b = a + NU + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } };
    strand(0, 1.35, 1.9, 0, 0); strand(0.15, 1.0, 1.5, 1, 0.22); strand(-3.7, 0.22, 0.5, 0, 0.1, H + 0.25, -0.25); strand(4.5, 0.14, 0.34, 1, 0.1, H + 0.35, 0.3); const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 4)); g.setIndex(idx); g.computeBoundingSphere(); const m = new THREE.Mesh(g, waterMat()); m.position.z = z0; m.layers.set(1); m.renderOrder = 3; ch.group.add(m); }
  // —— 水雾、溅起的水珠、潭里的白沫 ——
  if (!_bill) { _bill = new Billboards(84, { map: tex.mist(), additive: false, order: 4, frag: `float a=texture2D(uMap,vUv).a; a*=smoothstep(.5,.12,length(vUv-.5))*vCol.a; vec3 c=vCol.rgb*(uAmbCol*1.05+uLightCol*.55); gl_FragColor=vec4(applyFog(c,vW),a*smoothstep(3.,9.,distance(vW,uCamPos)));` }); }
  ch.group.add(_bill.mesh); ch.keep = _bill.mesh; const R = Array.from({ length: 84 }, (_, i) => ({ p: r(), a: r.range(-1, 1), d: r.range(-1, 1), v: r.range(0.7, 1.3), k: i < 40 ? 0 : i < 62 ? 1 : 2, q: r() * TAU }));
  const st = H * 0.36, da = face(0, st - 0.6), db = D - 3.6; ch.tick.push(t => { const cp = G.uCamPos.value, B = _bill; B.begin(); if (Math.abs(cp.z - z0) < 170) for (const o of R) { const u = (t * (o.k === 1 ? 0.75 : o.k ? 0.35 : 0.13) * o.v + o.p) % 1, f = Math.sin(u * Math.PI);
    if (!o.k) { const p = P(o.a * (2.4 + 3.4 * u), db + o.d * 1.6 - u * 3.2, 0.25 + u * 4.2 * o.v), w = 2.2 + u * 4.6; B.put(p.x, p.y, p.z, w, w * 0.85, o.q + u * 0.5, 0.96, 0.98, 1, 0.24 * f); }
    else if (o.k === 1) { const up = u < 0 ? 0 : 1, lo = o.a > 0.35, p = P(o.a * 2.2 * (0.7 + u * 0.6), (lo ? da - 1.2 : db + 0.4) + o.d * 0.7 - u * 0.9, (lo ? st - 0.3 : 0) + 2.2 * u * (1.25 - u) * o.v); void up; B.put(p.x, p.y, p.z, 0.8 + u, 0.8 + u, o.q, 1, 1, 1, 0.42 * f); }
    else { const p = P(o.a * (1.6 + u * 3), db + 0.4 + o.d - u * 5, 0.07), w = 1.2 + u * 1.7; B.put(p.x, p.y + 0.1, p.z, w * 1.5, w * 0.34, 0, 1, 1, 1, 0.42 * f); } } B.end(); });
  ch.fall = P(0, db - 0.6, 0);
  // —— 壁顶斜出的枫与松 ——
  const own2 = o => { ch.veg.push(o); ch.group.add(o); }, T = (kind, L) => own2(plant(kind, L.map(([a, d, q, tz]) => { const p = P(a, face(a, lip(a)) + d, lip(a) - 0.25); return { x: p.x, y: p.y, z: p.z, s: q, rot: r() * TAU, tx: 0, tz: sd * tz, bloom: 0.9 }; })));
  yield; T('maple', [[-4.6, 1.4, 1.0, 0.22], [5.4, 1.6, 1.12, 0.2], [-10, 2.4, 1.2, 0.1], [12, 2.6, 1.15, 0.1]]); yield; T('pine', [[8.4, 1.0, 0.9, 0.26], [-13.6, 1.6, 1.0, 0.12]]); void height; yield;
}
