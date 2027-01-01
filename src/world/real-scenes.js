import * as THREE from 'three';
import { GeoBuilder, prim, mat, stick, rng, V3, C, TAU } from '../core/util.js';
import { solidMaterial } from '../core/glsl.js';
import { cx, hw, land } from './river.js';
import { houseMesh, jetty } from './houses.js';
import { smallBoat } from './boat.js';
import { plant } from './flora.js';
import { archBridge, pavilion, hall, roof } from './buildings.js';
import { buildWestLakeGeo, LAKE_ROUTE, LAKE_START, lakeTerrain } from './west-lake.js';

/**
 * 真实场景：在原河之上叠加一层按真实地貌生成的地标，不改原有场景。
 * 新增地点时往 REAL_SCENES 里加一项即可，「游」面板里会自动多出一张卡：
 * { id, name, card（卡上竖排的短名）, en, gradient（卡片渐变）, start, build }
 * build(game) 返回一个 THREE.Group；soon: true 的还没做好，不出卡、不可选，
 * 做好后去掉 soon、补上 start 与 build，卡片便自己出现。
 */
export const REAL_SCENES = [
  { id: 'xixi', name: '西溪湿地', card: '西溪', en: 'Xixi Wetland', gradient: '#7d9a6a,#c9c48a 42%,#e8a05c 68%,#33503e', start: 742, from: '周家村码头出发', build: buildXixi },
  { id: 'west-lake', name: '西湖', card: '西湖', en: 'West Lake', gradient: '#7fa6c8,#cfe0dc 40%,#f2c8c0 66%,#3c5a52', start: 568, from: '断桥出发', build: buildWestLakeGeo },
  { id: 'grand-canal', name: '大运河', card: '运河', en: 'Grand Canal', gradient: '#4a5a7a,#8a9ab0 42%,#d8b078 68%,#2e3a4a', start: 1318, from: '武林门码头出发', build: buildGrandCanal },
  { id: 'xianghu', name: '湘湖', card: '湘湖', en: 'Xianghu Lake', gradient: '#6a8ab0,#a8c4c0 45%,#e0c8a0 70%,#3c5a52', soon: true },
];
const KEY = 'drifting-real-scene';
export const defaultSceneId = () => {
  const q = new URLSearchParams(location.search).get('scene');
  if (q) return q === 'original' ? null : q;
  try { const v = localStorage.getItem(KEY); if (v !== null) return v === 'original' ? null : v; } catch { /* 无存储 */ }
  return 'xixi';
};

const at = (s, side, off) => { const z = -s; return { x: cx(z) + side * (hw(z) + off), z }; };
const bankY = (x, z, min = 0.85) => Math.max(min, land(x, z) - 0.15);

function sign(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#2e2419'; x.fillRect(0, 0, 512, 128);
  x.strokeStyle = '#a8813c'; x.lineWidth = 5; x.strokeRect(9, 9, 494, 110);
  x.fillStyle = '#f3e7cf'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '58px "Ma Shan Zheng","Kaiti SC",serif';
  x.fillText(text, 256, sub ? 50 : 66);
  if (sub) { x.font = '24px Georgia,serif'; x.fillStyle = '#c9b48a'; x.fillText(sub, 256, 98); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, fog: true }));
  board.position.y = 2.15; g.add(board);
  const b = new GeoBuilder();
  for (const px of [-2.2, 2.2]) stick(b, V3(px, -0.6, -0.08), V3(px, 2.6, -0.08), 0.09, 0.08, C('#4c382a'), { n: 6, stroke: 0.7, snow: 0 });
  g.add(new THREE.Mesh(b.build(), solidMaterial()));
  return g;
}

function placeSign(group, s, side, text, sub, off = -1.6) {
  const { x, z } = at(s, side, off), m = sign(text, sub);
  m.position.set(x, 0, z); m.rotation.y = side * 0.16; group.add(m);
}
function placeHouse(group, s, side, kind, seed, off = 4.2, turn = 0.22, scale = 1) {
  const { x, z } = at(s, side, off), m = houseMesh(kind, seed, false);
  m.position.set(x, bankY(x, z), z);
  m.rotation.y = -side * Math.PI / 2 + side * turn;
  m.scale.setScalar(scale); group.add(m); return m;
}
function placeJetty(group, s, side) {
  const { x, z } = at(s, side, -0.6), m = new THREE.Mesh(jetty(7), solidMaterial());
  m.position.set(x, 0, z); m.rotation.y = side * Math.PI / 2; group.add(m);
}
function placeBoat(group, s, side, seed, off = -5.5) {
  const { x, z } = at(s, side, off), m = smallBoat(seed, { canopy: true, man: seed % 2 === 0 });
  m.position.set(x, 0.08, z); m.rotation.y = side > 0 ? 0.25 : Math.PI - 0.25;
  group.add(m);
}

/** 柿林：深绿树冠上缀满橙红柿子 */
function persimmons(spots) {
  const b = new GeoBuilder(), r = rng(2027);
  for (const p of spots) {
    const h = 2.6 * p.s;
    stick(b, V3(p.x, p.y - 0.3, p.z), V3(p.x + r.range(-0.3, 0.3), p.y + h, p.z + r.range(-0.3, 0.3)), 0.16 * p.s, 0.1 * p.s, C('#4a3a2c'), { n: 6, stroke: 0.7 });
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + r(), rad = (i ? 1.05 : 0.2) * p.s;
      b.add(prim.sphere(9, 7), mat(p.x + Math.cos(a) * rad, p.y + h + (i ? r.range(0.1, 0.7) : 0.95) * p.s, p.z + Math.sin(a) * rad, 0, r() * TAU, 0, 1.25 * p.s, 0.85 * p.s, 1.25 * p.s),
        C(['#44543a', '#3c4f36', '#4e5c3e'][i % 3]), { stroke: 0.35 });
    }
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU, e = r.range(-0.5, 1.1), rad = r.range(0.7, 1.75) * p.s;
      b.add(prim.sphere(6, 5), mat(p.x + Math.cos(a) * rad, p.y + h + e * p.s, p.z + Math.sin(a) * rad, 0, 0, 0, 0.13 * p.s),
        C(r() < 0.7 ? '#d95f26' : '#e8832e'), { stroke: 0.15, emis: 0.12 });
    }
  }
  return new THREE.Mesh(b.build(), solidMaterial());
}

/** 河汊：一条支汊斜斜分进芦苇深处，口上架一座小石桥 */
function branch(group, s, side) {
  const { x, z } = at(s, side, -2), b = new GeoBuilder(), r = rng(s);
  const dir = V3(side * 0.82, 0, -0.57).normalize();
  for (let i = 0; i < 9; i++) {
    const t = i / 8, px = x + dir.x * t * 34 + Math.sin(t * 5 + s) * 2.2, pz = z + dir.z * t * 34;
    b.add(prim.quad(), mat(px, 0.045, pz, -Math.PI / 2, 0, Math.atan2(dir.x, dir.z) + Math.PI / 2, 5.6 - t * 2.4, 5.2, 1),
      C('#31483f'), { stroke: 0.05, snow: 0 });
  }
  for (let i = -4; i <= 4; i++) { // 小石桥
    const px = x + dir.x * 5 - dir.z * i * 0.85, pz = z + dir.z * 5 + dir.x * i * 0.85;
    b.add(prim.box(), mat(px, 0.55 + (1 - (i / 4.6) ** 2) * 0.85, pz, 0, Math.atan2(dir.x, dir.z), 0, 1.5, 0.22, 0.95),
      C('#8d8d84').multiplyScalar(r.range(0.88, 1.05)), { stroke: 0.7, snow: 2 });
  }
  group.add(new THREE.Mesh(b.build(), solidMaterial()));
}

function buildXixi() {
  const group = new THREE.Group(); group.name = 'real-xixi';
  const r = rng(991);

  // 周家村码头 → 烟水渔庄 → 深潭口 → 茭芦田庄 → 河渚街
  placeSign(group, 752, 1, '周家村码头', 'ZHOUJIACUN PIER');
  placeJetty(group, 758, 1); placeJetty(group, 766, 1);
  placeHouse(group, 762, 1, 'B', 41, 5.2); placeHouse(group, 774, 1, 'A', 42, 6.2);
  placeBoat(group, 756, 1, 11); placeBoat(group, 770, -1, 12);

  placeSign(group, 826, -1, '烟水渔庄', 'YANSHUI FISHING VILLAGE');
  placeHouse(group, 834, -1, 'C', 51, 3.4); placeHouse(group, 846, -1, 'J', 52, 2.6);
  placeHouse(group, 858, -1, 'F', 53, 5.4); placeJetty(group, 840, -1);
  placeBoat(group, 852, -1, 13, -6.5);

  placeSign(group, 902, 1, '深潭口', 'SHENTANKOU');
  placeHouse(group, 912, 1, 'A', 61, 5.6); placeHouse(group, 924, 1, 'B', 62, 5.0);
  placeHouse(group, 918, -1, 'F', 63, 6.0); placeJetty(group, 908, 1);
  placeBoat(group, 930, 1, 14);

  placeSign(group, 968, -1, '茭芦田庄', 'JIAOLU FARMSTEAD');
  placeHouse(group, 978, -1, 'E', 71, 5.8); placeHouse(group, 990, -1, 'F', 72, 6.4);
  placeHouse(group, 984, 1, 'C', 73, 3.6); placeJetty(group, 974, -1);

  placeSign(group, 1042, 1, '河渚街', 'HEZHU STREET');
  for (let i = 0; i < 5; i++) placeHouse(group, 1050 + i * 13, 1, i % 2 ? 'A' : 'B', 81 + i, 4.6 + (i % 2), 0.16);
  for (let i = 0; i < 3; i++) placeHouse(group, 1056 + i * 15, -1, 'B', 91 + i, 5.2, 0.18);
  placeJetty(group, 1062, 1); placeBoat(group, 1080, -1, 15);

  branch(group, 800, -1); branch(group, 884, 1); branch(group, 946, -1); branch(group, 1024, 1);

  // 柿林（火柿映波一带）与梅林
  const pers = [];
  for (let s = 786; s < 868; s += 7) for (const side of [1, -1]) {
    if (r() < 0.35) continue;
    const { x, z } = at(s + r.range(-2, 2), side, r.range(2.5, 9));
    pers.push({ x, y: bankY(x, z, 0.5), z, s: r.range(0.85, 1.25) });
  }
  group.add(persimmons(pers));

  const plums = [];
  for (let s = 996; s < 1040; s += 5) for (const side of [1, -1]) {
    if (r() < 0.3) continue;
    const { x, z } = at(s + r.range(-1.5, 1.5), side, r.range(1.8, 8));
    plums.push({ x, y: bankY(x, z, 0.5) - 0.1, z, s: r.range(0.85, 1.25), rot: r() * TAU, sd: side, bloom: 0.85 });
  }
  if (plums.length) group.add(plant('plum', plums));

  // 芦苇荡：两岸浅水密植，留出船道
  const reeds = [];
  for (let s = 740; s < 1110; s += 3.2) for (const side of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      if (r() < 0.28) continue;
      const { x, z } = at(s + r.range(-1.6, 1.6), side, r.range(-4.5, 2.5));
      reeds.push({ x, y: -0.25, z, s: r.range(0.9, 1.45), rot: r() * TAU });
    }
  }
  group.add(plant('reed', reeds));
  return group;
}

/* —— 西湖与大运河共用的小件：塔、殿、桥、灯、货船 —— */
function placeObj(group, obj, s, side, off, y = 0, rotY = 0) {
  const { x, z } = at(s, side, off);
  obj.position.set(x, y, z); obj.rotation.y = rotY; group.add(obj); return obj;
}
/** 楼阁式塔：逐层收分，每层一圈飞檐，顶上宝刹。雷峰塔壮、保俶塔瘦、香积寺铜殿沉 */
function pagoda({ levels = 5, w = 7, lh = 2.6, body = '#8a5a44', tile = '#3a4148' } = {}) {
  const b = new GeoBuilder();
  b.add(prim.cyl(8), mat(0, 0.5, 0, 0, Math.PI / 8, 0, w * 0.78, 1.6, w * 0.78), C('#8d8a80'), { stroke: 0.8 });
  for (let i = 0; i < levels; i++) {
    const f = 1 - i * 0.11, ww = w * f, y = 1.2 + i * lh;
    b.add(prim.cyl(8), mat(0, y + lh * 0.42, 0, 0, Math.PI / 8, 0, ww * 0.52, lh * 0.84, ww * 0.52), C(body).multiplyScalar(0.92 + i * 0.03), { stroke: 0.55 });
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 8; b.add(prim.box(), mat(Math.sin(a) * ww * 0.5, y + lh * 0.45, Math.cos(a) * ww * 0.5, 0, a, 0, 0.7, 1.1, 0.08), C('#ffb35c'), { emis: 0.9, stroke: 0, snow: 0 }); }
    roof(b, { w: ww * 1.42, d: ww * 1.42, h: lh * 0.52, y: y + lh * 0.82, curl: 0.85, n: 8, color: tile, ceil: 0.6 });
  }
  const top = 1.2 + levels * lh;
  stick(b, V3(0, top, 0), V3(0, top + w * 0.42, 0), 0.09, 0.03, C('#8a6f48'), { n: 6, stroke: 0.4 });
  b.add(prim.sphere(8, 6), mat(0, top + w * 0.2, 0, 0, 0, 0, 0.22, 0.3, 0.22), C('#c9a45c'), { stroke: 0.3, emis: 0.25 });
  return new THREE.Mesh(b.build(), solidMaterial());
}
/** 木殿一座（净慈寺、香积寺、武林门客运楼都借它，大小重檐不同） */
function templeHall(w, d, h, seed, two = true) {
  const b = new GeoBuilder();
  hall(b, 0, 0, w, d, h, { two, rh: 3.2, base: 1.1, r: rng(seed) });
  return new THREE.Mesh(b.build(), solidMaterial());
}
/** 三潭印月：水里三座小石塔，塔身圆洞透着灯火 */
function threePools() {
  const b = new GeoBuilder();
  for (const [dx, dz] of [[-7, -4], [6, -7], [0, 7]]) {
    b.add(prim.cyl(10), mat(dx, 0.25, dz, 0, 0, 0, 1.15, 0.9, 1.15), C('#7d7c74'), { stroke: 0.8 });
    b.add(prim.cyl(10), mat(dx, 1.15, dz, 0, 0, 0, 0.62, 1.5, 0.62), C('#8d8c82'), { stroke: 0.7 });
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.add(prim.sphere(6, 5), mat(dx + Math.sin(a) * 0.6, 1.25, dz + Math.cos(a) * 0.6, 0, 0, 0, 0.13), C('#ffc27a'), { emis: 2.2, stroke: 0, snow: 0 }); }
    roof(b, { w: 2.5, d: 2.5, h: 0.95, y: 1.95, curl: 0.35, n: 8, color: '#4a4e52', ceil: 0.55 });
    b.add(prim.sphere(8, 6), mat(dx, 3.05, dz, 0, 0, 0, 0.2, 0.34, 0.2), C('#6a6a62'), { stroke: 0.5 });
  }
  return new THREE.Mesh(b.build(), solidMaterial());
}
/** 堤岸桃柳：一株桃一株柳，间着来（白堤、苏堤、柳浪闻莺共用） */
function peachWillow(group, s0, s1, side, off, seed, peachEvery = 2) {
  const r = rng(seed), peach = [], green = [];
  for (let s = s0, i = 0; s < s1; s += 6.5, i++) {
    const { x, z } = at(s + r.range(-1.4, 1.4), side, off + r.range(-1.2, 2.4));
    const p = { x, y: bankY(x, z, 0.45) - 0.1, z, s: r.range(0.95, 1.35), rot: r() * TAU, sd: side, bloom: 0.9 };
    (peachEvery && i % peachEvery === 0 ? peach : green).push(p);
  }
  if (peach.length) group.add(plant('peach', peach));
  if (green.length) group.add(plant('green', green));
}
/** 运河岸灯：一排灯杆，夜里是运河的眼睛 */
function canalLamps(group, s0, s1, seed) {
  const b = new GeoBuilder(), r = rng(seed);
  for (let s = s0; s < s1; s += 17) for (const side of [1, -1]) {
    if (r() < 0.18) continue;
    const { x, z } = at(s + r.range(-2, 2), side, -1.1);
    stick(b, V3(x, 0.2, z), V3(x, 3.4, z), 0.07, 0.05, C('#3c3630'), { n: 5, stroke: 0.5 });
    b.add(prim.sphere(8, 6), mat(x, 3.55, z, 0, 0, 0, 0.24, 0.3, 0.24), C('#ffc27a'), { emis: 2.0, stroke: 0, snow: 0 });
  }
  group.add(new THREE.Mesh(b.build(), solidMaterial()));
}
/** 运河货船：长 hull、船舱、堆着的货箱，泊在岸边 */
function cargoBoat(seed) {
  const b = new GeoBuilder(), r = rng(seed);
  b.add(prim.box(), mat(0, 0.35, 0, 0, 0, 0, 3.1, 1.15, 13), C('#4c3a2c'), { stroke: 0.7 });
  b.add(prim.box(), mat(0, 0.72, 6.9, 0.42, 0, 0, 2.7, 0.9, 2.2), C('#54402e'), { stroke: 0.7 });
  b.add(prim.box(), mat(0, 1.55, -4.4, 0, 0, 0, 2.5, 1.7, 3.4), C('#6a5138'), { stroke: 0.6 });
  roof(b, { w: 3.6, d: 4.4, h: 0.9, y: 2.45, x: 0, z: -4.4, curl: 0.3, color: '#3e464c' });
  for (let i = 0; i < 7; i++) b.add(prim.box(), mat(r.range(-0.8, 0.8), 1.25 + (i > 4 ? 0.85 : 0), r.range(-1.4, 4.6), 0, r.range(-0.12, 0.12), 0, 1.35, 0.85, 1.35), C(['#9a7c52', '#8a6c46', '#a8895c'][i % 3]), { stroke: 0.65 });
  b.add(prim.sphere(8, 6), mat(0, 3.1, -6.2, 0, 0, 0, 0.2, 0.26, 0.2), C('#ffb35c'), { emis: 1.8, stroke: 0, snow: 0 });
  return new THREE.Mesh(b.build(), solidMaterial());
}

/**
 * 大运河杭州段：借水镇的窄河与街市。武林门码头 → 香积寺 → 富义仓 →
 * 大兜路 → 小河直街 → 拱宸桥 → 桥西历史街区（中国伞博物馆）。
 * 线路据「运河一日通」武林门—香积寺—小河公园—拱宸桥土特产码头实际游船线，
 * 沿岸地标顺序按真实河道排。
 */
function buildGrandCanal() {
  const group = new THREE.Group(); group.name = 'real-grand-canal';

  placeSign(group, 1328, 1, '武林门码头', 'WULINMEN PIER');
  placeObj(group, templeHall(15, 9, 4.6, 401), 1338, 1, 7, bankY(...Object.values(at(1338, 1, 7))), -Math.PI / 2);
  placeJetty(group, 1332, 1); placeBoat(group, 1344, 1, 31); placeBoat(group, 1322, -1, 32);

  placeSign(group, 1364, -1, '香积寺', 'XIANGJI TEMPLE');
  placeObj(group, templeHall(14, 10, 4.4, 402), 1374, -1, 7.5, bankY(...Object.values(at(1374, -1, 7.5))), Math.PI / 2);
  placeObj(group, pagoda({ levels: 5, w: 5.2, lh: 2.7, body: '#8a6a48', tile: '#5c4a34' }), 1386, -1, 9, bankY(...Object.values(at(1386, -1, 9))));

  placeSign(group, 1398, 1, '富义仓', 'FUYI GRANARY');
  placeHouse(group, 1408, 1, 'C', 411, 5.6, 0.1, 1.55); placeHouse(group, 1420, 1, 'B', 412, 6.2, 0.1, 1.3);
  placeObj(group, cargoBoat(413), 1404, 1, -4.6, 0, 0.06);

  placeSign(group, 1434, -1, '大兜路', 'DADOU ROAD');
  for (let i = 0; i < 4; i++) placeHouse(group, 1442 + i * 11, -1, i % 2 ? 'A' : 'B', 421 + i, 4.4 + (i % 2), 0.14);
  placeJetty(group, 1448, -1);

  placeSign(group, 1468, 1, '小河直街', 'XIAOHE STREET');
  for (let i = 0; i < 4; i++) placeHouse(group, 1476 + i * 11, 1, i % 2 ? 'B' : 'A', 431 + i, 4.4 + (i % 2) * 0.8, 0.14);
  for (let i = 0; i < 3; i++) placeHouse(group, 1480 + i * 13, -1, 'B', 441 + i, 5.0, 0.16);
  placeObj(group, cargoBoat(443), 1490, -1, -4.6, 0, Math.PI - 0.05);

  placeSign(group, 1502, -1, '拱宸桥', 'GONGCHEN BRIDGE');
  { const z = -1512, b = archBridge({ span: 38, rise: 8.6, width: 6 });
    b.position.set(cx(z), -0.3, z); b.rotation.y = Math.atan((cx(z - 3) - cx(z + 3)) / -6); group.add(b); }

  placeSign(group, 1528, 1, '桥西街区', 'QIAOXI BLOCK');
  for (let i = 0; i < 4; i++) placeHouse(group, 1536 + i * 11, 1, i % 2 ? 'A' : 'B', 451 + i, 4.6 + (i % 2), 0.14);
  placeSign(group, 1552, 1, '中国伞博物馆', 'UMBRELLA MUSEUM');
  placeJetty(group, 1542, 1); placeBoat(group, 1560, -1, 33);

  canalLamps(group, 1324, 1564, 460);
  return group;
}

/**
 * 入口不在右上角：真实场景的卡片就摆在「游 · 去别处」面板里，
 * 与原河十处并排（见 ui.js 的 openBook）。这里只管场景本身的
 * 叠加/隐藏与选择记忆，并把注册表交给界面去画卡。
 */
export function initRealScenes(game) {
  const built = new Map();
  let current = defaultSceneId();
  if (current && !REAL_SCENES.some(s => s.id === current && !s.soon)) current = 'xixi';

  const apply = (id, go) => {
    current = id;
    /* 西湖是独立的一座湖：关掉原河地形与远山，船改走环湖航线、用湖地形碰撞；
       切回其它场景时全部恢复，原河/西溪/运河不受影响 */
    const lake = id === 'west-lake';
    game.lake = lake ? { start: LAKE_START, route: LAKE_ROUTE, terrain: lakeTerrain } : null;
    game.lakeWp = 1;
    if (game.stream) { game.stream.off = lake; for (const q of game.stream.pk || []) q.m.visible = !lake; if (game.stream.tops) game.stream.tops.visible = !lake; }
    try { localStorage.setItem(KEY, id || 'original'); } catch { /* 忽略 */ }
    for (const [k, g] of built) g.visible = k === id;
    if (id) {
      if (!built.has(id)) {
        const scene = REAL_SCENES.find(s => s.id === id);
        const g = scene.build(game); built.set(id, g); game.scene.add(g);
      }
      built.get(id).visible = true;
    }
    if (go) {
      const scene = REAL_SCENES.find(s => s.id === id);
      game.go(scene ? scene.start : 0);
      game.ui?.hint?.(scene ? `${scene.name} · ${scene.from || '出发'}¦${scene.en}` : '回到游船清梦的河¦Back to the dream river', 5);
    }
  };

  apply(current, false);
  const scene = REAL_SCENES.find(s => s.id === current);
  const api = {
    get current() { return current; },
    start: scene ? scene.start : null,
    scenes: REAL_SCENES.filter(s => !s.soon),
    apply,
  };
  game.realScenes = api;
  return api;
}
