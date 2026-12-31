import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';

const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t; };
const memo = {}; const once = (k, f) => memo[k] ??= f();
const grey = v => `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`;

const lerpN = (a, b, t) => a + (b - a) * t;

export const tex = {
  /** 花簇：五瓣，瓣尖微缺，瓣根渐深，间有花苞 */
  blossom: () => once('blossom', () => mk(512, 512, (x, w) => {
    const r = rng(5); x.clearRect(0, 0, w, w); x.scale(2, 2); x.lineCap = 'round'; x.strokeStyle = 'rgb(120,92,80)'; x.lineWidth = 2.2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(128 + r.range(-90, 90), 128 + r.range(-90, 90)); x.quadraticCurveTo(128, 128, 128 + r.range(-90, 90), 128 + r.range(-90, 90)); x.stroke(); }
    for (let i = 0; i < 24; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 98, s = r.range(14, 23), sq = r.range(0.55, 1), l = r.range(0.84, 1); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * TAU); x.scale(1, sq);
      if (i % 5 === 4) { x.fillStyle = `rgb(${235 * l | 0},${150 * l | 0},${165 * l | 0})`; x.beginPath(); x.ellipse(0, 0, s * 0.3, s * 0.4, 0, 0, TAU); x.fill(); x.restore(); continue; }
      for (let k = 0; k < 5; k++) { x.rotate(TAU / 5); const g = x.createLinearGradient(0, 0, 0, -s * 1.2); g.addColorStop(0, `rgb(${240 * l | 0},${168 * l | 0},${178 * l | 0})`); g.addColorStop(0.45, grey(l * 0.95)); g.addColorStop(1, grey(l)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-s * 0.62, -s * 0.4, -s * 0.5, -s * 1.15, -s * 0.08, -s * 1.12); x.lineTo(0, -s * 1.02); x.lineTo(s * 0.08, -s * 1.12); x.bezierCurveTo(s * 0.5, -s * 1.15, s * 0.62, -s * 0.4, 0, 0); x.fill(); }
      for (let k = 0; k < 7; k++) { const q = k / 7 * TAU; x.fillStyle = 'rgb(236,196,96)'; x.beginPath(); x.arc(Math.cos(q) * s * 0.3, Math.sin(q) * s * 0.3, 1.1, 0, TAU); x.fill(); } x.restore(); }
  })),
  /** 竹叶：自细枝上三五成组地垂下 */
  bamboo: () => once('bamboo', () => mk(512, 512, (x, w) => {
    const r = rng(14); x.lineCap = 'round'; for (let k = 0; k < 7; k++) { const bx = 256 + r.range(-40, 40), tx = 60 + k * 64 + r.range(-20, 20), ty = r.range(200, 380); x.strokeStyle = grey(0.6); x.lineWidth = 3; x.beginPath(); x.moveTo(bx, 20); x.quadraticCurveTo(tx, 60, tx, ty); x.stroke();
      for (let i = 0; i < 9; i++) { const f = 0.25 + i / 9 * 0.78, px = (1 - f) * (1 - f) * bx + 2 * f * (1 - f) * tx + f * f * tx, py = (1 - f) * (1 - f) * 20 + 2 * f * (1 - f) * 60 + f * f * ty, L = r.range(62, 112), W = r.range(6, 10), v = r.range(0.62, 1); x.save(); x.translate(px, py); x.rotate((i % 2 ? 1 : -1) * r.range(0.15, 0.95)); x.fillStyle = grey(v); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(W, L * 0.3, 0, L); x.quadraticCurveTo(-W, L * 0.3, 0, 0); x.fill(); x.strokeStyle = grey(v * 0.75); x.lineWidth = 1; x.beginPath(); x.moveTo(0, 2); x.lineTo(0, L * 0.9); x.stroke(); x.restore(); } }
  })),
  /** 芦花：一侧垂下的绒穗 */
  plume: () => once('plume', () => mk(256, 512, (x, w, h) => {
    const r = rng(6); x.lineCap = 'round'; x.strokeStyle = grey(0.62); x.lineWidth = 4; x.beginPath(); x.moveTo(110, h); x.quadraticCurveTo(108, 220, 150, 30); x.stroke();
    for (let i = 0; i < 230; i++) { const f = r(), px = lerpN(110, 150, f * f), py = h * 0.93 - f * h * 0.86, L = r.range(26, 92) * Math.sin(0.35 + f * 2.5), s = r() < 0.72 ? 1 : -0.7; x.strokeStyle = `rgba(255,${r.range(238, 255) | 0},${r.range(222, 250) | 0},${r.range(0.55, 1)})`; x.globalAlpha = 1; x.lineWidth = r.range(1.6, 3.6); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + s * L * 0.6, py - 8, px + s * L * 0.85, py + L * 0.6); x.stroke(); }
  })),
  /** 枫叶簇 */
  maple: () => once('maple', () => mk(512, 512, (x, w) => {
    const r = rng(9); x.scale(2, 2);
    for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 98, s = r.range(15, 27); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * TAU); x.fillStyle = grey(r.range(0.62, 1)); x.beginPath();
      for (let k = 0; k <= 10; k++) { const an = -Math.PI / 2 + (k - 5) * 0.52, R = (k % 2 ? 1 - Math.abs(k - 5) * 0.09 : 0.42) * s; x.lineTo(Math.cos(an) * R, Math.sin(an) * R); }
      x.closePath(); x.fill(); x.restore(); }
  })),
  /** 普通阔叶簇 */
  leaves: () => once('leaves', () => mk(512, 512, (x, w) => {
    const r = rng(12); x.scale(2, 2);
    for (let i = 0; i < 46; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 102; x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * TAU); x.fillStyle = grey(r.range(0.5, 1)); x.beginPath(); x.ellipse(0, 0, r.range(5, 9), r.range(14, 22), 0, 0, TAU); x.fill(); x.restore(); }
  })),
  /** 松针团扇 */
  pine: () => once('pine', () => mk(256, 256, (x, w) => {
    const r = rng(3); x.lineCap = 'round';
    for (let k = 0; k < 9; k++) { const cx = 128 + r.range(-78, 78), cy = 150 + r.range(-44, 40); for (let i = 0; i < 44; i++) { const a = -Math.PI * r.range(0.02, 0.98), L = r.range(30, 56); x.strokeStyle = grey(r.range(0.45, 1)); x.lineWidth = r.range(1.6, 3.2); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L * 0.8); x.stroke(); } }
  })),
  /** 柳丝 */
  willow: () => once('willow', () => mk(128, 512, (x, w, h) => {
    const r = rng(8);
    for (let k = 0; k < 5; k++) { const cx = 14 + k * 25 + r.range(-4, 4), L = h * r.range(0.72, 0.99); x.strokeStyle = grey(0.6); x.lineWidth = 2.4; x.beginPath(); x.moveTo(cx, 0); x.quadraticCurveTo(cx + r.range(-8, 8), L / 2, cx + r.range(-5, 5), L); x.stroke();
      for (let y = 10; y < L; y += 9) { x.save(); x.translate(cx, y); x.rotate(r.sign() * r.range(0.35, 0.7)); x.fillStyle = grey(r.range(0.6, 1)); x.beginPath(); x.ellipse(0, 9, 2.8, 11, 0, 0, TAU); x.fill(); x.restore(); } }
  })),
  /** 芦苇 */
  reed: () => once('reed', () => mk(256, 512, (x, w, h) => {
    const r = rng(21); x.lineCap = 'round';
    for (let k = 0; k < 7; k++) { const bx = 128 + r.range(-34, 34), tx = 128 + (k - 3) * 32 + r.range(-14, 14), ty = 30 + Math.abs(k - 3) * 44 + r.range(0, 90); x.strokeStyle = grey(r.range(0.5, 0.8)); x.lineWidth = r.range(4, 6); x.beginPath(); x.moveTo(bx, h); x.quadraticCurveTo(bx, h * 0.5, tx, ty); x.stroke();
      if (k % 2 === 0) { const s = Math.sign(tx - bx) || 1; for (let i = 0; i < 34; i++) { const f = i / 34; x.strokeStyle = grey(r.range(0.8, 1)); x.lineWidth = 2.2; x.beginPath(); const px = tx - s * f * 9, py = ty + f * 76; x.moveTo(px, py); x.lineTo(px + s * r.range(6, 22) * (0.4 + f), py + r.range(6, 22)); x.stroke(); } }
      for (let i = 0; i < 1; i++) { const f = r.range(0.3, 0.7), px = bx + (tx - bx) * f * f, py = h - (h - ty) * f; x.fillStyle = grey(r.range(0.45, 0.8)); x.beginPath(); const s = r.sign(); x.moveTo(px, py); x.quadraticCurveTo(px + s * 26, py - 40, px + s * 58, py - 8); x.quadraticCurveTo(px + s * 26, py - 26, px, py + 8); x.fill(); } }
  })),
  grass: () => once('grass', () => mk(256, 256, (x, w, h) => { const r = rng(33); x.lineCap = 'round'; for (let k = 0; k < 34; k++) { const bx = 128 + r.range(-88, 88), tx = bx + r.range(-52, 52), ty = r.range(16, 150); x.fillStyle = grey(r.range(0.5, 1)); const wd = r.range(3, 6.5); x.beginPath(); x.moveTo(bx - wd, h); x.quadraticCurveTo(bx - wd * 0.6, h * 0.6, tx, ty); x.quadraticCurveTo(bx + wd * 0.9, h * 0.6, bx + wd, h); x.fill(); } for (let k = 0; k < 5; k++) { x.fillStyle = 'rgb(255,245,215)'; const cx = r.range(50, 206), cy = r.range(30, 90); for (let q = 0; q < 5; q++) { x.beginPath(); x.arc(cx + Math.cos(q * 1.257) * 4.4, cy + Math.sin(q * 1.257) * 4.4, 3.4, 0, TAU); x.fill(); } } })),
  /** 柔雾 */
  mist: () => once('mist', () => mk(256, 128, (x, w, h) => {
    const r = rng(4); for (let i = 0; i < 70; i++) { const px = r.range(50, 206), py = 64 + r.range(-18, 18) * (1 - Math.abs(px - 128) / 128), R = r.range(14, 46) * (1 - Math.abs(px - 128) / 150); const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, 'rgba(255,255,255,.11)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  })),
  glow: () => once('glow', () => mk(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.5)'); g.addColorStop(0.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); })),
  /** 匾额/酒旗上的字 */
  plaque: (text, o = {}) => once('plq' + text + (o.v ? 'v' : ''), () => { const n = text.length, v = o.v; return mk(v ? 128 : 128 * n, v ? 128 * n : 128, (x, w, h) => { x.fillStyle = o.bg || '#1a1512'; x.fillRect(0, 0, w, h); x.fillStyle = o.fg || '#e8c88a'; x.font = '108px "Ma Shan Zheng"'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...text].forEach((c, i) => x.fillText(c, v ? 64 : 64 + i * 128, v ? 68 + i * 128 : 68)); }); }),
};
