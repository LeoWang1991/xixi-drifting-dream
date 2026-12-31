import { V3, clamp } from '../core/util.js';
import { G } from '../core/glsl.js';
import { cx, hw, sOf, height, L } from '../world/river.js';

const R = Math.random, cell = z => Math.floor(sOf(z) / 6);
/** 河的记性：点过的灯一直亮着，折过的纸船停在某处岸边，常摸的猫认得你。从不提示 */
export class Memory {
  constructor(g) { this.g = g; const s = g.save; s.lit ??= []; s.afloat ??= []; s.moor ??= []; this.lit = new Set(s.lit); this.last = -1; }
  clear() { const s = this.g.save; s.lit = []; s.afloat = []; s.moor = []; this.lit.clear(); for (const c of this.g.stream.near()) for (const l of c.lamps) l.lit = 0; for (const p of this.g.life.papers.b) if (p.moor) p.dead = true; for (const p of this.g.life.lotusL.b) p.keep = 0; }
  /** 河段一出现，把记得的灯点上 */
  adopt(c) { for (const l of c.lamps) { if (l.boat || !l.x && !l.z) continue; l.key = `${Math.round(sOf(l.z))},${Math.round(l.x - cx(l.z))}`; if (this.lit.has(l.key)) l.lit = 1; } }
  lamp(l) { if (!l.key || l.lit) return; l.lit = 1; this.lit.add(l.key); const s = this.g.save; s.lit.push(l.key); if (s.lit.length > 240) this.lit.delete(s.lit.shift()); this.save(); }
  float(p) { if (p.keep) return; p.keep = 1; const s = this.g.save, k = cell(p.z); if (!s.afloat.includes(k)) { s.afloat.push(k); if (s.afloat.length > 60) s.afloat.shift(); this.save(); } }
  /** 一句折成的纸船漂远以后，会停在下游某处的岸边等你 */
  paper(ph) { const s = this.g.save, at = Math.round(sOf(this.g.boat.pos.z) + 260 + R() * 1500) % L; s.moor.push({ s: at, sd: R() < 0.5 ? -1 : 1, p: ph }); if (s.moor.length > 14) s.moor.shift(); }
  save() { clearTimeout(this.t); this.t = setTimeout(() => this.g.persist(), 800); }
  /** 船往前走，前面的水面一格一格铺开时来问：这里有没有旧东西 */
  spawn(z, dz) {
    const g = this.g, s = g.save, k = cell(z); if (k !== this.last) { this.last = k; if (s.afloat.includes(k) && G.uNight.value > 0.1) { const x = cx(z) + (R() - 0.5) * hw(z) * 0.9; if (height(x, z) < -0.8) { const b = g.life.lotusL.add(x, z, { s: 1.12, c: '#fff4e0', keep: 1, g: 1.5 }); if (b) b.it = g.touch.add({ kind: 'float', o: b, x, y: 0.3, z, r: 0.85, pri: 3, deg: 7 }); } } }
    const a = sOf(z); for (const m of s.moor) { let d = a - m.s; if (d < -L / 2) d += L; if (d < 0 || d >= dz) continue; let x = cx(z) + m.sd * hw(z), n = 0; while (height(x, z) > -0.45 && n++ < 60) x -= m.sd * 0.25; const b = g.life.papers.add(x, z, { s: 0.72, c: '#fffaf0', phrase: m.p, cand: true, moor: [x, z], g: 1.1, yaw: R() * 6.28 }); if (b) b.it = g.touch.add({ kind: 'paper', o: b, x, y: 0.3, z, r: 0.75, pri: 5 }); }
  }
  /** 猫：摸得多了，你闲下来它就自己走过来 */
  get love() { return clamp(((this.g.save.cnt.pet || 0) - 4) / 4); }
}
void V3;
