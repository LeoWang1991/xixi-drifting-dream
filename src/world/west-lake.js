import * as THREE from 'three';
import { GeoBuilder, prim, mat, stick, rng, V3, C, TAU, clamp, lerp, smooth, fbm } from '../core/util.js';
import { solidMaterial, groundMaterial } from '../core/glsl.js';
import { archBridge, pavilion, hall, roof, belfry } from './buildings.js';
import { plant, lotusPads, lotusFlowers } from './flora.js';
import { smallBoat } from './boat.js';
import { houseMesh, jetty } from './houses.js';

/**
 * 西湖（真实地形版）：不是把地标摆在原河两岸，而是按西湖真实地图建一座湖。
 *
 * 坐标：以经纬度投影。原点 120.140°E / 30.247°N，1 单位 ≈ 10.5 米
 * （东西 2.8km、南北 3.2km 的湖面压缩到约 300×330 单位，纵向适当夸张，
 * 否则塔山在船上看不见）。北为 -z，东为 +x，与地图一致。
 * 地标点位取自公开坐标：西湖十景碑坐标（断桥 30.2615/120.1474、
 * 平湖秋月 30.2547/120.1415、曲院风荷 30.2533/120.1307、
 * 苏堤春晓 30.2462/120.1332、三潭印月 30.2402/120.1399、
 * 花港观鱼 30.2344/120.1374、柳浪闻莺 30.2458/120.1531、
 * 南屏晚钟 30.2318/120.1444），雷峰塔 30.2339/120.1450、
 * 保俶塔 30.2633/120.1436；其余岸线/堤线按西湖「一山、二塔、三岛、
 * 三堤、五湖」格局（外湖、北里湖、岳湖、西里湖、小南湖）描摹。
 * 牌子只在岸边立小碑，地标本身才是景。
 */
const LON0 = 120.140, LAT0 = 30.247, KX = 9168, KZ = 10545; // 0.095 单位/米
export const OX = 0, OZ = -450; // 湖心锚在原河竹里白天段（整湖 s270~630 皆白昼）；切勿锚星湖段：那里是深夜，且雪山 Alp(s2050~2345) 会整座压在湖上
export const P = (lon, lat) => ({ x: OX + (lon - LON0) * KX, z: OZ - (lat - LAT0) * KZ });
const L = (lon, lat) => { const p = P(lon, lat); return [p.x - OX, p.z - OZ]; }; // 湖内局部坐标

/* —— 岸线（顺时针）：北山街→岳庙→曲院→茅家埠→乌龟潭→花港→太子湾→
      雷峰塔下→长桥→柳浪闻莺→湖滨→断桥东岸 —— */
const SHORE = [
  [120.1474, 30.2615], [120.1430, 30.2600], [120.1380, 30.2575], [120.1330, 30.2555],
  [120.1305, 30.2530], [120.1275, 30.2505], [120.1250, 30.2475], [120.1255, 30.2440],
  [120.1280, 30.2400], [120.1310, 30.2365], [120.1350, 30.2335], [120.1390, 30.2318],
  [120.1440, 30.2325], [120.1480, 30.2345], [120.1515, 30.2390], [120.1531, 30.2458],
  [120.1540, 30.2510], [120.1525, 30.2565], [120.1500, 30.2600],
].map(q => L(...q));

/* —— 三堤 —— */
const BAI = [[120.1474, 30.2615], [120.1450, 30.2588], [120.1432, 30.2568], [120.1415, 30.2547], [120.1402, 30.2543]].map(q => L(...q));
const SU = [[120.1332, 30.2528], [120.1334, 30.2500], [120.1330, 30.2470], [120.1326, 30.2440], [120.1330, 30.2410], [120.1340, 30.2380], [120.1354, 30.2352], [120.1366, 30.2332]].map(q => L(...q));
const YANG = [[120.1285, 30.2545], [120.1260, 30.2500], [120.1252, 30.2455], [120.1265, 30.2410], [120.1295, 30.2370], [120.1330, 30.2338]].map(q => L(...q));
const XILING = [[120.1368, 30.2558], [120.1345, 30.2568], [120.1328, 30.2558]].map(q => L(...q)); // 西泠桥一线
/* 桥洞：堤在这里断开，船从桥下过。苏堤六桥自北向南：跨虹、东浦、压堤、望山、锁澜、映波 */
const GAPS = [
  ...SU.slice(1, 7).map(q => ({ x: q[0], z: q[1], r: 5.2 })),
  { x: L(120.1450, 30.2588)[0], z: L(120.1450, 30.2588)[1], r: 4.6 }, // 锦带桥
  { x: L(120.1345, 30.2568)[0], z: L(120.1345, 30.2568)[1], r: 4.6 }, // 西泠桥
  ...[YANG[1], YANG[3], YANG[4]].map(q => ({ x: q[0], z: q[1], r: 4.8 })),
];
/* —— 岛与山 —— */
const ISLES = [
  { c: L(120.1378, 30.2546), rx: 24, rz: 15, h: 11, name: '孤山' },
  { c: L(120.1406, 30.2406), rx: 17, rz: 13, h: 2.6, name: '小瀛洲' },
  { c: L(120.1432, 30.2462), rx: 9, rz: 7, h: 2.2, name: '湖心亭' },
  { c: L(120.1402, 30.2492), rx: 8.5, rz: 6.5, h: 2.4, name: '阮公墩' },
];
const HILLS = [
  { c: L(120.1436, 30.2645), r: 46, h: 25 },  // 宝石山（保俶塔）
  { c: L(120.1340, 30.2595), r: 52, h: 20 },  // 栖霞岭
  { c: L(120.1210, 30.2470), r: 66, h: 30 },  // 西山/丁家山一带
  { c: L(120.1240, 30.2360), r: 56, h: 26 },
  { c: L(120.1390, 30.2285), r: 58, h: 24 },  // 南屏山
  { c: L(120.1448, 30.2322), r: 22, h: 9 },   // 夕照山（雷峰塔基）
  { c: L(120.1590, 30.2390), r: 44, h: 17 },  // 吴山（东南远景）
  { c: L(120.1520, 30.2640), r: 40, h: 13 },  // 北岸东段
];

const PADS = [ // [lon, lat, 半径, 台地高] 保俶塔顶、雷峰塔基、净慈寺、岳王庙
  [120.1436, 30.2633, 13, 22], [120.1450, 30.2339, 15, 4.6], [120.1444, 30.2316, 17, 3.0], [120.1308, 30.2538, 15, 2.2], [120.1474, 30.2615, 11, 1.7],
];
const segDist = (x, z, a, b) => {
  const vx = b[0] - a[0], vz = b[1] - a[1], t = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1));
  return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
};
const lineDist = (x, z, line) => { let d = 1e9; for (let i = 0; i < line.length - 1; i++) d = Math.min(d, segDist(x, z, line[i], line[i + 1])); return d; };
const inPoly = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

/** 湖内地形高度（局部坐标）：水下 -3，堤 1.6，岛山按真实相对高低夸张 */
export function lakeHeight(x, z) {
  const dShore = lineDist(x, z, [...SHORE, SHORE[0]]);
  const inside = inPoly(x, z, SHORE);
  let h;
  if (inside) h = -3.2 + 3.4 * smooth(7, 0.5, dShore); // 近岸浅滩
  else h = 0.85 + Math.min(3.2, dShore * 0.03) + (fbm(x * 0.02 + 9, z * 0.02, 3) - 0.45) * 1.5 * smooth(6, 30, dShore);
  for (const q of HILLS) { const d = Math.hypot(x - q.c[0], z - q.c[1]); const hh = q.h * Math.exp(-((d / q.r) ** 2)) * (0.82 + 0.36 * fbm(x * 0.03, z * 0.03 + 4, 3)); h = Math.max(h, inside ? Math.min(h, hh * 0.06) : hh); } // 山在岸外，尾巴不许渗进湖里抬高水面
  for (const [plon, plat, pr, ph] of PADS) { const [px, pz] = L(plon, plat), d = Math.hypot(x - px, z - pz); if (d < pr * 1.8) h = lerp(ph, h, smooth(pr * 0.55, pr * 1.8, d)); } // 寺塔台地压平
  for (const q of ISLES) {
    const d = Math.hypot((x - q.c[0]) / q.rx, (z - q.c[1]) / q.rz);
    if (d < 1.7) { let ih = -3.2 + (q.h + 3.2) * smooth(1.45, 0.55, d); if (q.name === '小瀛洲') ih -= 2.6 * smooth(0.62, 0.2, d); /* 岛中有湖 */ h = Math.max(h, ih); }
  }
  // 三堤：桥洞处让开水道
  const gapK = Math.min(...GAPS.map(g => smooth(g.r * 0.45, g.r, Math.hypot(x - g.x, z - g.z))));
  for (const [line, w] of [[BAI, 3.4], [SU, 3.6], [YANG, 3.2], [XILING, 2.6]]) {
    const d = lineDist(x, z, line);
    if (d < w + 5) h = Math.max(h, lerp(-3.2, 1.65, smooth(w + 2.2, w - 1.4, d) * gapK));
  }
  return h;
}
export const lakeTerrain = {
  height: (x, z) => lakeHeight(x - OX, z - OZ),
  normal: (x, z, e = 1.6) => V3(lakeHeight(x - OX - e, z - OZ) - lakeHeight(x - OX + e, z - OZ), 2 * e, lakeHeight(x - OX, z - OZ - e) - lakeHeight(x - OX, z - OZ + e)).normalize(),
};

/* —— 环湖航线（顺时针）：断桥外湖面 → 白堤南侧 → 孤山南 → 苏堤东侧南下 →
      花港 → 三潭印月南 → 雷峰塔下 → 柳浪闻莺 → 湖滨 → 回断桥 —— */
const ROUTE_LL = [
  [120.1488, 30.2582], [120.1455, 30.2558], [120.1425, 30.2532], [120.1395, 30.2512],
  [120.1362, 30.2498], [120.1358, 30.2455], [120.1362, 30.2415], [120.1378, 30.2378],
  [120.1400, 30.2362], [120.1438, 30.2368], [120.1472, 30.2388], [120.1498, 30.2430],
  [120.1508, 30.2490], [120.1502, 30.2545], [120.1492, 30.2578],
];
export const LAKE_ROUTE = ROUTE_LL.map(q => P(...q));
export const LAKE_START = { ...P(120.1488, 30.2582), yaw: Math.atan2(-(LAKE_ROUTE[1].x - LAKE_ROUTE[0].x), -(LAKE_ROUTE[1].z - LAKE_ROUTE[0].z)) };

/* ————— 建模 ————— */
function terrainMesh() {
  const X0 = -245, X1 = 225, Z0 = -245, Z1 = 255, ST = 3.6;
  const nx = Math.round((X1 - X0) / ST), nz = Math.round((Z1 - Z0) / ST);
  const pos = [], nor = [], col = [], fx = [], idx = [];
  const cMud = C('#5c584a'), cGrass = C('#6d8a48'), cDeep = C('#46663e'), cRock = C('#5d5d56'), cPath = C('#a79d88');
  const t = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + i * ST, z = Z0 + j * ST, h = lakeHeight(x, z);
    const e = 2.2, hx = lakeHeight(x + e, z) - lakeHeight(x - e, z), hz = lakeHeight(x, z + e) - lakeHeight(x, z - e);
    const n = V3(-hx, 2 * e, -hz).normalize();
    pos.push(x, h, z); nor.push(n.x, n.y, n.z);
    t.copy(cMud).lerp(cGrass, smooth(0.1, 1.7, h + (fbm(x * 0.08, z * 0.08, 3) - 0.5) * 1.4));
    t.lerp(cDeep, smooth(3.5, 16, h)); t.lerp(cRock, smooth(0.86, 0.62, n.y));
    const dCause = Math.min(lineDist(x, z, BAI), lineDist(x, z, SU), lineDist(x, z, YANG));
    if (h > 0.6 && dCause < 2.1) t.lerp(cPath, 0.75 * smooth(2.1, 1.1, dCause)); // 堤面石板路
    const v = 0.8 + 0.4 * fbm(x * 0.07 + 3, z * 0.07, 3);
    col.push(t.r * v, t.g * v, t.b * v); fx.push(0, 0, clamp(0.3 + (1 - n.y) * 1.2), 3);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -1.5) continue; // 深水底不画
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4));
  g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, groundMaterial()); m.layers.set(1); m.frustumCulled = false;
  return m;
}

/** 楼阁式塔（雷峰壮、保俶瘦） */
function pagoda({ levels = 5, w = 9, lh = 3.2, body = '#8a5a44', tile = '#3a4148' } = {}) {
  const b = new GeoBuilder();
  b.add(prim.cyl(8), mat(0, 0.6, 0, 0, Math.PI / 8, 0, w * 0.82, 2.2, w * 0.82), C('#8d8a80'), { stroke: 0.8 });
  for (let i = 0; i < levels; i++) {
    const ww = w * (1 - i * 0.1), y = 1.6 + i * lh;
    b.add(prim.cyl(8), mat(0, y + lh * 0.42, 0, 0, Math.PI / 8, 0, ww * 0.52, lh * 0.84, ww * 0.52), C(body).multiplyScalar(0.92 + i * 0.03), { stroke: 0.55 });
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + Math.PI / 8; b.add(prim.box(), mat(Math.sin(a) * ww * 0.5, y + lh * 0.45, Math.cos(a) * ww * 0.5, 0, a, 0, 0.8, 1.3, 0.08), C('#ffb35c'), { emis: 0.9, stroke: 0, snow: 0 }); }
    roof(b, { w: ww * 1.45, d: ww * 1.45, h: lh * 0.55, y: y + lh * 0.82, curl: 0.9, n: 8, color: tile, ceil: 0.6 });
  }
  const top = 1.6 + levels * lh;
  stick(b, V3(0, top, 0), V3(0, top + w * 0.45, 0), 0.1, 0.03, C('#8a6f48'), { n: 6, stroke: 0.4 });
  b.add(prim.sphere(8, 6), mat(0, top + w * 0.22, 0, 0, 0, 0, 0.26, 0.36, 0.26), C('#c9a45c'), { stroke: 0.3, emis: 0.25 });
  return new THREE.Mesh(b.build(), solidMaterial());
}
function hallMesh(w, d, h, seed, two = true) {
  const b = new GeoBuilder(); hall(b, 0, 0, w, d, h, { two, rh: 3.4, base: 1.2, r: rng(seed) });
  return new THREE.Mesh(b.build(), solidMaterial());
}
/** 岸边小碑：小、矮、只在岸上，不进水里抢景 */
function stele(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 320;
  const x = c.getContext('2d'); x.fillStyle = '#3a3a36'; x.fillRect(0, 0, 256, 320);
  x.strokeStyle = '#8a8474'; x.lineWidth = 4; x.strokeRect(14, 14, 228, 292);
  x.fillStyle = '#e8dfc8'; x.textAlign = 'center'; x.font = '64px "Ma Shan Zheng","Kaiti SC",serif';
  [...text].forEach((ch, i) => x.fillText(ch, 128, 84 + i * 72));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(), b = new GeoBuilder();
  b.add(prim.box(), mat(0, 0.25, 0, 0, 0, 0, 1.7, 0.5, 0.8), C('#6a6a62'), { stroke: 0.8 });
  b.add(prim.box(), mat(0, 1.55, 0, 0, 0, 0, 1.15, 2.2, 0.28), C('#4a4a44'), { stroke: 0.7 });
  g.add(new THREE.Mesh(b.build(), solidMaterial()));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.05), new THREE.MeshBasicMaterial({ map: tex, fog: true }));
  face.position.set(0, 1.55, 0.16); g.add(face);
  return g;
}

export function buildWestLakeGeo() {
  const group = new THREE.Group(); group.name = 'real-west-lake-geo';
  group.position.set(OX, 0, OZ);
  const r = rng(20270101);
  group.add(terrainMesh());
  const put = (obj, lon, lat, y = null, rotY = 0, s = 1) => {
    const [x, z] = L(lon, lat); obj.position.set(x, y ?? Math.max(0.4, lakeHeight(x, z) - 0.25), z);
    obj.rotation.y = rotY; obj.scale.setScalar(s); group.add(obj); return obj;
  };
  const bridgeAt = (lon, lat, dirLon, dirLat, span = 13, rise = 3.4, width = 4.6) => {
    const [x, z] = L(lon, lat), [dx, dz] = L(dirLon, dirLat);
    const b = archBridge({ span, rise, width });
    b.position.set(x, -0.5, z); b.rotation.y = Math.atan2(-(dx - x), -(dz - z)) + Math.PI / 2;
    group.add(b); return b;
  };

  /* 断桥：白堤东端单孔石拱，桥畔云水光中水榭 */
  bridgeAt(120.1474, 30.2615, 120.1450, 30.2588, 15, 3.8, 5.2);
  put(pavilion(), 120.1486, 30.2606, 0.7, 0.6, 0.85);
  put(stele('断桥'), 120.1482, 30.2618, null, 2.6);
  bridgeAt(120.1450, 30.2588, 120.1432, 30.2568, 11, 3.0, 4.2); // 锦带桥
  bridgeAt(120.1345, 30.2568, 120.1328, 30.2558, 11, 3.0, 4.2); // 西泠桥
  /* 苏堤六桥（北→南） */
  const SU_BRIDGES = [[120.1334, 30.2500], [120.1330, 30.2470], [120.1326, 30.2440], [120.1330, 30.2410], [120.1340, 30.2380], [120.1354, 30.2352]];
  SU_BRIDGES.forEach((q, i) => bridgeAt(q[0], q[1], SU[i + 2][0] / KX + LON0, LAT0 - SU[i + 2][1] / KZ, 12, 3.2, 4.4));
  [YANG[1], YANG[3], YANG[4]].forEach(q => {
    const b = archBridge({ span: 11, rise: 3.0, width: 4.4 });
    b.position.set(q[0], -0.5, q[1]); b.rotation.y = 0.25; group.add(b);
  });

  /* 二塔隔湖相望 */
  put(pagoda({ levels: 7, w: 4.6, lh: 2.6, body: '#7a6a58' }), 120.1436, 30.2633); // 保俶塔·宝石山
  put(pagoda({ levels: 5, w: 11, lh: 3.7, body: '#8a5a44' }), 120.1450, 30.2339); // 雷峰塔·夕照山
  /* 净慈寺：雷峰塔对面南屏山下，殿宇+钟楼（南屏晚钟） */
  put(hallMesh(16, 11, 5, 701), 120.1444, 30.2316, null, 0);
  put(belfry(), 120.1428, 30.2312, null, 0.3, 0.9);
  /* 岳王庙：苏堤北端西侧 */
  put(hallMesh(14, 10, 4.6, 702), 120.1308, 30.2538, null, Math.PI / 2);
  /* 孤山：放鹤亭、文澜阁一带小建筑群、平湖秋月水榭 */
  put(pavilion(), 120.1372, 30.2552, null, 0.4, 0.8);
  put(hallMesh(10, 7, 3.6, 703, false), 120.1392, 30.2556, null, 0.2);
  put(houseMesh('B', 704, false), 120.1362, 30.2540, null, -0.5);
  put(pavilion(), 120.1415, 30.2542, 0.8, 2.8, 0.9); // 平湖秋月
  put(stele('平湖'), 120.1419, 30.2549, null, 2.9);
  /* 湖心亭 / 阮公墩 / 小瀛洲亭 */
  put(pavilion(), 120.1432, 30.2462, 1.4, 0.3, 0.75);
  put(pavilion(), 120.1406, 30.2418, 1.2, 0.1, 0.7);
  /* 花港观鱼亭、曲院风荷亭 */
  put(pavilion(), 120.1374, 30.2348, 0.8, 2.4, 0.85);
  put(pavilion(), 120.1307, 30.2528, 0.8, 1.4, 0.85);
  put(stele('曲院'), 120.1312, 30.2534, null, 1.5);

  /* 三潭印月：小瀛洲南侧水里三座石塔，呈等边三角形，圆洞透灯 */
  {
    const [cx0, cz0] = L(120.1399, 30.2386), b = new GeoBuilder();
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * TAU + 0.5, dx = Math.cos(a) * 7.5, dz = Math.sin(a) * 7.5;
      b.add(prim.cyl(10), mat(cx0 + dx, 0.3, cz0 + dz, 0, 0, 0, 1.5, 1.1, 1.5), C('#7d7c74'), { stroke: 0.8 });
      b.add(prim.cyl(10), mat(cx0 + dx, 1.5, cz0 + dz, 0, 0, 0, 0.85, 1.9, 0.85), C('#8d8c82'), { stroke: 0.7 });
      for (let k = 0; k < 5; k++) { const q = k / 5 * TAU; b.add(prim.sphere(6, 5), mat(cx0 + dx + Math.sin(q) * 0.82, 1.65, cz0 + dz + Math.cos(q) * 0.82, 0, 0, 0, 0.17), C('#ffc27a'), { emis: 2.4, stroke: 0, snow: 0 }); }
      roof(b, { w: 3.4, d: 3.4, h: 1.3, y: 2.55, x: cx0 + dx, z: cz0 + dz, curl: 0.4, n: 8, color: '#4a4e52', ceil: 0.55 });
      b.add(prim.sphere(8, 6), mat(cx0 + dx, 4.15, cz0 + dz, 0, 0, 0, 0.28, 0.46, 0.28), C('#6a6a62'), { stroke: 0.5 });
    }
    group.add(new THREE.Mesh(b.build(), solidMaterial()));
  }

  /* —— 植被：堤上桃柳间植，山上松绿，柳浪闻莺密柳，孤山梅松 —— */
  const spots = { peach: [], willow: [], green: [], pine: [], plum: [], reed: [] };
  const addTree = (kind, x, z, s = 1) => { const h = lakeHeight(x, z); if (h < 0.25) return; spots[kind].push({ x, y: h - 0.15, z, s: s * r.range(0.85, 1.3), rot: r() * TAU, sd: 1, bloom: 0.9 }); };
  const alongLine = (line, step, fn) => {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / step));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; fn(ax + (bx - ax) * t, az + (bz - az) * t, -(bz - az) / len, (bx - ax) / len); }
    }
  };
  let ti = 0;
  for (const line of [BAI, SU]) alongLine(line, 6.2, (x, z, px, pz) => { // 一株桃一株柳
    for (const sd of [-1, 1]) { if (r() < 0.16) continue; addTree((ti + (sd > 0 ? 0 : 1)) % 2 ? 'peach' : 'willow', x + px * sd * r.range(2.6, 3.4), z + pz * sd * r.range(2.6, 3.4), 1.05); }
    ti++;
  });
  alongLine(YANG, 8, (x, z, px, pz) => { for (const sd of [-1, 1]) if (r() > 0.3) addTree(r() < 0.5 ? 'green' : 'willow', x + px * sd * 3, z + pz * sd * 3); });
  // 柳浪闻莺 + 湖滨：东岸密柳
  for (let lat = 30.240; lat < 30.257; lat += 0.00055) { const [x, z] = L(120.1535 + r.range(-0.0006, 0.0012), lat + r.range(-0.0002, 0.0002)); addTree('willow', x, z, 1.15); if (r() < 0.4) addTree('peach', x + r.range(2, 6), z + r.range(-3, 3)); }
  // 北岸/南岸岸线绿化
  alongLine(SHORE, 7.5, (x, z, px, pz) => { if (r() < 0.25) return; const ox = x - px * r.range(2, 7), oz = z - pz * r.range(2, 7); if (lakeHeight(ox, oz) > 0.3) addTree(r() < 0.55 ? 'green' : r() < 0.5 ? 'willow' : 'peach', ox, oz); });
  // 山上松绿（宝石山、栖霞岭、西山、南屏、孤山）
  for (const q of [...HILLS, { c: ISLES[0].c, r: 30, h: 11 }]) {
    const n = Math.round(q.r * 1.15);
    for (let i = 0; i < n; i++) { const a = r() * TAU, d = q.r * Math.sqrt(r()) * 0.92, x = q.c[0] + Math.cos(a) * d, z = q.c[1] + Math.sin(a) * d; if (lakeHeight(x, z) > 1.2) addTree(r() < 0.45 ? 'pine' : 'green', x, z, r.range(0.9, 1.5)); }
  }
  // 孤山梅、阮公墩/湖心亭/小瀛洲环岛树
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r.range(8, 24), x = ISLES[0].c[0] + Math.cos(a) * d, z = ISLES[0].c[1] + Math.sin(a) * d * 0.6; addTree(r() < 0.5 ? 'plum' : 'pine', x, z); }
  for (const q of ISLES.slice(1)) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + r.range(-0.15, 0.15), x = q.c[0] + Math.cos(a) * q.rx * 0.82, z = q.c[1] + Math.sin(a) * q.rz * 0.82; addTree(r() < 0.4 ? 'willow' : 'green', x, z, 0.9); }
  // 西岸芦苇（茅家埠/乌龟潭浅水）
  for (let i = 0; i < 260; i++) { const lat = r.range(30.236, 30.252), [x, z] = L(r.range(120.1255, 120.1295), lat); if (lakeHeight(x, z) > -1.3 && lakeHeight(x, z) < 0.7) spots.reed.push({ x, y: -0.25, z, s: r.range(0.85, 1.35), rot: r() * TAU }); }
  for (const k in spots) if (spots[k].length) { const g = plant(k, spots[k]); g.userData.lod?.(0); group.add(g); }

  /* 荷：曲院风荷（岳湖）、北里湖、小南湖 */
  const pads = [], flowers = [];
  const lotusAt = (lon, lat, spread, n) => {
    for (let i = 0; i < n; i++) { const [x, z] = L(lon + r.range(-spread, spread), lat + r.range(-spread * 0.7, spread * 0.7)); if (lakeHeight(x, z) > -0.8) continue; pads.push({ x, z, s: r.range(0.5, 1.25), h: r() < 0.45 ? r.range(0.5, 1.3) : 0.045 }); if (r() < 0.16) flowers.push({ x: x + 0.5, z: z + 0.4, s: r.range(0.55, 0.9), h: r.range(0.7, 1.4), bloom: r() < 0.4 ? 0.9 : 0.15, tint: '#ffffff' }); }
  };
  lotusAt(120.1300, 30.2518, 0.0022, 150); lotusAt(120.1445, 30.2562, 0.0026, 110); lotusAt(120.1385, 30.2368, 0.0020, 80);
  if (pads.length) { const g = lotusPads(pads); g.userData.lod?.(0); group.add(g); }
  if (flowers.length) { const g = lotusFlowers(flowers); g.userData.lod?.(0); group.add(g); }

  /* 码头与他舟：湖滨、断桥、三潭、花港 */
  const jettyAt = (lon, lat, rot) => { const [x, z] = L(lon, lat), m = new THREE.Mesh(jetty(8), solidMaterial()); m.position.set(x, 0, z); m.rotation.y = rot; group.add(m); };
  jettyAt(120.1518, 30.2520, Math.PI / 2); jettyAt(120.1478, 30.2592, 0.7); jettyAt(120.1378, 30.2358, -0.8);
  [[120.1495, 30.2535, 21], [120.1465, 30.2415, 22], [120.1418, 30.2505, 23], [120.1368, 30.2430, 24]].forEach(([lon, lat, seed]) => {
    const [x, z] = L(lon, lat), m = smallBoat(seed, { canopy: true, man: seed % 2 === 0 });
    m.position.set(x, 0.08, z); group.add(m);
  });
  return group;
}
