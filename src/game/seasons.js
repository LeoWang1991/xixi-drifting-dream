import * as THREE from 'three';
import { V3, C, GeoBuilder, mat, stick, clamp, smooth, damp, noise2 } from '../core/util.js';
import { SEA } from './weather.js';
import { G, solidMaterial, variant } from '../core/glsl.js';
import { person } from '../world/critters.js';
import { cx, hw, height, sOf, L } from '../world/river.js';

/** 春天河岸上放的沙燕。线那头是个孩子；下雨、入夜就收了 */
const KITES = [[232, 1, 7, '#c8443a', '#5c86a8', 0], [700, -1, 8, '#3c6ea8', '#c88a4c', 2.4]];
const swallow = (c1) => { const b = new GeoBuilder(), S = (P, z, c, sway = 0) => { const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(p => new THREE.Vector2(...p)))); b.add(g, mat(0, 0, z), C(c), { emis: 0.12, stroke: 0, snow: 0, sway }); };
  for (const s of [-1, 1]) { S([[0, 0.34], [s * 0.5, 0.52], [s * 1.12, 0.4], [s * 1.2, 0.26], [s * 0.6, 0.12], [0, -0.06]], 0, c1); S([[s * 0.34, 0.4], [s * 0.72, 0.43], [s * 0.78, 0.29], [s * 0.36, 0.2]], 0.012, '#f2ead8'); S([[s * 0.9, 0.4], [s * 1.08, 0.37], [s * 1.1, 0.29], [s * 0.92, 0.3]], 0.012, '#e8b858'); S([[s * 0.02, -0.4], [s * 0.2, -0.42], [s * 0.5, -1.12], [s * 0.3, -1.06]], 0, c1, 0.02); S([[s * 0.2, -0.62], [s * 0.27, -0.63], [s * 0.38, -0.95], [s * 0.3, -0.92]], 0.012, '#f2ead8', 0.02); }
  S([[0, 0.74], [0.17, 0.6], [0.2, 0.2], [0.17, -0.3], [0.08, -0.52], [-0.08, -0.52], [-0.17, -0.3], [-0.2, 0.2], [-0.17, 0.6]], 0.02, '#2c2a30'); S([[0, 0.34], [0.12, 0.2], [0.11, -0.2], [0, -0.36], [-0.11, -0.2], [-0.12, 0.2]], 0.03, '#f4ecdc'); for (const s of [-1, 1]) S([[s * 0.04, 0.6], [s * 0.13, 0.57], [s * 0.12, 0.48], [s * 0.04, 0.5]], 0.032, '#f4ecdc'); return b.build(); };

export class Seasons {
  constructor(g) { this.g = g; this.K = null; }
  make() { const M = this.M = variant(solidMaterial(), 'DR'), one = new GeoBuilder(); stick(one, V3(0, 0, 0), V3(0, 0, -1), 0.007, 0.007, C('#f0ece0'), { n: 3, stroke: 0, snow: 0, emis: 0.1 }); const ln = one.build();
    return KITES.map(([s, sd, off, c1, robe, ph]) => { const add = geo => { const m = new THREE.Mesh(geo, M); m.visible = false; this.g.scene.add(m); return m; }, kid = add(person({ robe, hat: 'kid', hold: 'stick', tall: 0.7 })); kid.scale.setScalar(0.72); const k = add(swallow(c1)); k.scale.setScalar(1.5); return { s, sd, off, ph, kid, k, ln: add(ln), up: 0 }; }); }
  update(dt, t, s, c) {
    const g = this.g, on = (SEA.k < 0 ? g.alm.q.kite : SEA.k === 0) && c.rain < 0.12 && c.night < 0.45 && c.snow < 0.2; if (!on && !this.K) return; this.K ??= this.make(); const bz = g.boat.pos.z;
    for (const q of this.K) { const d = ((q.s - s + L * 1.5) % L) - L / 2, near = d > -40 && d < 118; if (!near) { q.up = on ? 1 : 0; q.kid.visible = q.k.visible = q.ln.visible = false; continue; }
      q.up = damp(q.up, on ? 1 : 0, 0.35, dt); const vis = q.up > 0.03; q.kid.visible = q.k.visible = q.ln.visible = vis; if (!vis) continue; const z = bz - d, x = cx(z) + q.sd * (hw(z) + q.off), y = height(x, z), w = 0.75 + 0.6 * G.uGust.value.y;
      q.kid.position.set(x, y, z); q.kid.rotation.set(0.05 * Math.sin(t * 0.7 + q.ph), q.sd * 1.9 + 0.12 * Math.sin(t * 0.4 + q.ph), 0);
      const a = t * 0.23 + q.ph, H = V3(x - q.sd * 0.1, y + 0.95, z), kx = x - q.sd * 2.5 + Math.sin(a) * 3.2 * w + (noise2(t * 0.5, q.ph) - 0.5) * 1.6, ky = y + 1.4 + q.up * (7.6 + Math.sin(a * 1.7) * 1.4 + (noise2(t * 0.6, q.ph + 5) - 0.5) * 1.2), kz = z - 11 * q.up - 1 + Math.cos(a * 0.8) * 1.6;
      q.k.position.set(kx, ky, kz); q.k.rotation.set(-0.42 + 0.08 * Math.sin(t * 1.3), 0.1 * Math.sin(a), -Math.cos(a) * 0.28 * w + 0.05 * Math.sin(t * 2.1)); q.ln.position.copy(H); q.ln.lookAt(H.x * 2 - kx, H.y * 2 - ky, H.z * 2 - kz); q.ln.scale.set(1, 1, H.distanceTo(q.k.position)); }
  }
}
void clamp; void smooth; void sOf;
