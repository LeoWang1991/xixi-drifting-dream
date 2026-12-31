import { clamp, smooth } from '../core/util.js';
import { sOf } from '../world/river.js';
import { scene } from './terms.js';
import { now } from './almanac.js';
import { view } from '../core/view.js';

/** 缩小、压成图：交给后台线程做，河面不停顿。老浏览器就在这边做 */
const JOB = `onmessage=async e=>{const{b,W,H}=e.data;try{const c=new OffscreenCanvas(W,H),x=c.getContext('2d',{alpha:false,willReadFrequently:true});x.drawImage(b,0,0,W,H);b.close();postMessage(await c.convertToBlob({type:'image/jpeg',quality:.86}))}catch(q){postMessage(null)}}`;
async function press(cv, X, Y, w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.convertToBlob) { const b = await createImageBitmap(cv, X, Y, w, h), u = URL.createObjectURL(new Blob([JOB], { type: 'text/javascript' })), k = new Worker(u); return new Promise((ok, no) => { k.onmessage = e => ok(e.data); k.onerror = no; setTimeout(no, 9000); k.postMessage({ b, W: CW, H: CH }, [b]); }).finally(() => { k.terminate(); URL.revokeObjectURL(u); }); }
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; c.getContext('2d', { alpha: false }).drawImage(cv, X, Y, w, h, 0, 0, CW, CH); return new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
}

/** 每一处最入画的一段：[从, 到]。走进这段、镜头又正着时，把眼前那一帧收下来 */
const SPAN = [[8, 60], [100, 330], [500, 600], [665, 760], [820, 1010], [1110, 1260], [1350, 1480], [1560, 1680], [1770, 1930], [2130, 2330]];
/** 画框的尺寸；收下来的那一帧稍大一些 */
const CW = 1080, CH = 720, BOAT = new Set([0, 4, 6, 9]), SIDE = [0, 1, 0, 1, 0, 0, 0, 1, 1, 0];
const TW = 900, TH = 600, DB = 'drifting-dream', ST = 'scroll';
const db = () => new Promise((ok, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const tx = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction(ST, mode), r = f(t.objectStore(ST)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };

/**
 * 一圈成一卷：一路上经过每一处时，留下当时真正看见的那一帧（不另外渲染），
 * 连同那时的节气、时辰、天气。走完一圈，接成一幅从右往左展开的横卷。
 */
export class Scroll {
  constructor(g) { this.g = g; this.f = new Map(); this.t = 0; this.busy = false; this.pick = -1; if ('indexedDB' in window) tx('readonly', s => s.get('now')).then(v => { if (Array.isArray(v)) for (const q of v) if (q?.b instanceof Blob && q.i >= 0 && q.i < 10 && !this.f.has(q.i)) this.f.set(q.i, q); this.lit(); }).catch(() => {}); }
  get n() { return this.f.size; }
  lit() { this.g.ui.eBar.querySelector('.juan')?.classList.toggle('no', this.n < 3); }
  save() { tx('readwrite', s => s.put([...this.f.values()], 'now')).catch(() => {}); }
  /** 每帧画完之后来看一眼，合适就收 */
  after(dt) {
    const g = this.g; if (this.busy || g.mode !== 'play' || (this.t += dt) < 0.5) return; this.t = 0; const s = sOf(g.boat.pos.z), i = SPAN.findIndex(([a, b]) => s >= a && s <= b); if (i < 0) { this.pick = -1; return; }
    if (this.pick === i) return; const [a, b] = SPAN[i], late = (s - a) / (b - a), S = g.camS; /* 先等好时候：正着看、没停着面板、没沉在水下；快过去了就将就 */
    if (g.ui.modal || g.mo.under > 0.05 || g.mo.sl || g.cave.on || g.yr.k > 0.5 || G0(g) || Math.abs(S.oy) > 0.35 || Math.abs(S.ox) > (late > 0.7 ? 1.4 : 0.6) || late < 0.12 && this.f.has(i)) return; this.pick = i; this.take(i);
  }
  /** 四处带着船，其余只取一侧的岸，免得十幅里都是同一只船。眼前这一帧原样交给后台，这边不等 */
  take(i) {
    const g = this.g, W = g.engine.canvas.width, H = g.engine.canvas.height, tr = CW / CH, tall = W / H < 1.1; let w, h, X, Y;
    if (BOAT.has(i)) { if (W / H > tr) { h = H; w = h * tr; } else { w = W; h = w / tr; } X = (W - w) / 2; Y = (H - h) * (tall ? 0.6 : 0.52); } else if (tall) { w = W; h = w / tr; X = 0; Y = Math.max(0, H * 0.53 - h); } else { w = Math.min(W * 0.43, H * 0.62 * tr); h = w / tr; X = SIDE[i] ? W - w : 0; Y = clamp(H * 0.36 - h * 0.5, 0, H - h); }
    const q = scene(g.env.hour, g.env.cur), d = now(), m = { i, t: q.t, w: q.w[0], n: g.alm.name[0], d: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, at: Date.now() }; this.busy = true;
    press(g.engine.canvas, X | 0, Y | 0, w | 0, h | 0).then(b => { this.busy = false; if (!b) return; m.b = b; this.f.set(i, m); this.save(); this.lit(); }).catch(() => { this.busy = false; });
  }
  /** 走完一圈 */
  lap() { if (this.n >= 7) { this.g.ui.hint('这一圈，收成了一幅长卷\n左上角的“卷”，随时可以展开¦This lap is now a scroll. Open it any time from the menu', 8); this.g.ui.eBar.querySelector('.juan')?.classList.add('lit'); } }
  /** 裱成一幅：右起第一处，向左依次接过去，处与处之间隔着淡淡的雾 */
  async mount(names) {
    const all = [...this.f.values()].sort((a, b) => a.i - b.i), N = all.length, big = !view.touch || Math.min(screen.width, screen.height) > 700, H0 = big ? 640 : 520, k = H0 / TH, w = TW * k, ov = w * 0.24, step = w - ov, padY = 84 * k * 1.1, head = 250 * k, tail = 210 * k, W = Math.round(head + tail + step * N + ov), H = Math.round(H0 + padY * 2), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    try { const T = '长卷' + names.map(p => p[1]).join('') + all.map(q => q.n + q.t + q.w).join('') + '游船清梦一圈'; await Promise.race([Promise.all([document.fonts.load('60px "Ma Shan Zheng"', T), document.fonts.load('20px "LXGW WenKai"', T)]), new Promise(r => setTimeout(r, 1500))]); } catch { /* 用系统字体 */ }
    x.fillStyle = '#ece3d0'; x.fillRect(0, 0, W, H); for (let i = 0; i < W * 1.6; i++) { x.fillStyle = `rgba(${120 + Math.random() * 80 | 0},${100 + Math.random() * 60 | 0},70,${(Math.random() * 0.055).toFixed(3)})`; x.fillRect(Math.random() * W, Math.random() * H, Math.random() * 26, 1); }
    const p = document.createElement('canvas'); p.width = Math.ceil(w); p.height = H0; const y = p.getContext('2d'), right = W - head;
    for (let i = 0; i < N; i++) { const q = all[i], im = await createImageBitmap(q.b); y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, w, H0); y.drawImage(im, 0, 0, w, H0); im.close?.();
      /* 四边都化进纸里：两侧和邻处相融，上下是淡墨退去 */ y.globalCompositeOperation = 'destination-in'; let G = y.createLinearGradient(0, 0, w, 0); for (let j = 0; j <= 8; j++) { const e = smooth(0, 1, j / 8); G.addColorStop(ov / w * j / 8, `rgba(0,0,0,${e})`); G.addColorStop(1 - ov / w * j / 8, `rgba(0,0,0,${e})`); } y.fillStyle = G; y.fillRect(0, 0, w, H0); G = y.createLinearGradient(0, 0, 0, H0); G.addColorStop(0, 'rgba(0,0,0,0)'); G.addColorStop(0.1, 'rgba(0,0,0,.72)'); G.addColorStop(0.2, '#000'); G.addColorStop(0.86, '#000'); G.addColorStop(0.95, 'rgba(0,0,0,.6)'); G.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = G; y.fillRect(0, 0, w, H0);
      const X = right - ov * 0.5 - w - i * step + ov * 0.5; x.drawImage(p, X, padY); await new Promise(r => setTimeout(r)); }
    /* 题字：写在每处上方的留白里，一处一行小字 */ x.textBaseline = 'alphabetic'; for (let i = 0; i < N; i++) { const q = all[i], nm = names[q.i], X = right - i * step - ov * 0.55; x.textAlign = 'right'; x.fillStyle = 'rgba(40,32,26,.84)'; x.font = `${40 * k}px "Ma Shan Zheng"`; x.fillText(nm[1], X, padY * 0.86); const a = x.measureText(nm[1]).width; x.font = `${17 * k}px "LXGW WenKai"`; x.fillStyle = 'rgba(40,32,26,.6)'; x.fillText(`${q.n} · ${q.t} · ${q.w}`, X - a - 16 * k, padY * 0.82); x.font = `italic ${14 * k}px Georgia, serif`; x.fillStyle = 'rgba(40,32,26,.42)'; x.fillText(nm[2], X, H - padY * 0.42); }
    /* 卷首竖题，卷尾钤印 */ { const X = W - head * 0.5, z = 66 * k; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(34,28,24,.9)'; x.font = `${z}px "Ma Shan Zheng"`; const T = [...'游船清梦'], y0 = H / 2 - z * 1.75; T.forEach((q, i) => x.fillText(q, X, y0 + i * z * 1.12)); x.font = `italic ${15 * k}px Georgia, serif`; x.fillStyle = 'rgba(34,28,24,.5)'; x.fillText('Drifting Dream', X, y0 + z * 4.35); const s = 58 * k, q = tail * 0.55 - s / 2, r = H / 2 - s; x.fillStyle = '#b8352a'; x.fillRect(q, r, s, s); x.fillStyle = '#fbeee0'; x.font = `${s * 0.42}px "Ma Shan Zheng"`; [['游', 0.73, 0.28], ['船', 0.73, 0.74], ['清', 0.28, 0.28], ['梦', 0.28, 0.74]].forEach(([t, a, b]) => x.fillText(t, q + s * a, r + s * b)); x.fillStyle = 'rgba(34,28,24,.5)'; x.font = `${14 * k}px Georgia, serif`; const D = [...new Set([all[0].d, all.at(-1).d])]; D.forEach((t, i) => x.fillText(t, q + s / 2, r + s + (26 + i * 19) * k)); x.fillText('boat.7760442.xyz', q + s / 2, r + s + (30 + D.length * 19) * k); }
    return new Promise((ok, no) => c.toBlob(b => { c.width = p.width = 1; if (b) ok(b); else no(new Error('blob')); }, 'image/jpeg', 0.9));
  }
}
const G0 = g => g.engine.post.uVeil.value > 0.05;
