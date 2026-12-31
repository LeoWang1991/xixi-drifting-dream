// 洞里的水滴。水珠砸下去先“叮”地一点，带进水里的气泡再“咚”地一响，音调微微往上翘；
// 落得高，气泡大、声音沉而响；水浅，声音尖而短；水深，余音长。每一滴都不一样。
const R = Math.random, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
/** h 落差（米），d 水深（米），返回这一滴的样子 */
export const dropOf = (h, d) => {
  const H = cl((h - 1.5) / 13), D = cl((d - 0.3) / 2.6), sz = 0.72 + 0.6 * R(), f = mix(1380, 560, 0.55 * D + 0.45 * H) / sz * (0.92 + 0.16 * R());
  return { f, tick: f * mix(2.5, 1.9, D) * (0.94 + 0.12 * R()), tau: mix(0.035, 0.085, D) * sz, rise: mix(0.5, 0.22, D) * (0.7 + 0.6 * R()), gap: mix(0.035, 0.085, H) * (0.8 + 0.5 * R()), v: mix(0.55, 1, H) * mix(0.85, 1.1, sz - 0.7), more: R() < 0.25 + 0.4 * H ? 1 : 0 };
};
/** 一个气泡：衰减的正弦，音高往上滑一点 */
const bubble = (c, out, t, f, tau, rise, v) => { const o = c.createOscillator(), g = c.createGain(), T = tau * 6; o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1 + rise), t + T); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.0025); g.gain.setTargetAtTime(0, t + 0.003, tau); o.connect(g).connect(out); o.start(t); o.stop(t + T + 0.02); return o; };
export const plink = (c, out, t, q, v = 1) => { bubble(c, out, t, q.tick, 0.014, 0.05, v * 0.34 * q.v); /* 叮 */ const l = bubble(c, out, t + q.gap, q.f, q.tau, q.rise, v * q.v); /* 咚 */ if (!q.more) return l; return bubble(c, out, t + q.gap + 0.07 + 0.09 * R(), q.f * (1.25 + 0.5 * R()), q.tau * 0.6, q.rise, v * q.v * 0.3); /* 溅起来的小珠子 */ };
/** 石洞的余响：先是对面石壁的几下回声，再慢慢散开，越往后越闷 */
export const caveIR = c => { const len = 2.6, sr = c.sampleRate, n = len * sr | 0, b = c.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 0.05 + 0.4 * Math.exp(-t * 2.4); lp += ((R() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 2.5) * Math.min(1, t / 0.05) * 0.5; } for (const [T, a] of [[0.071, 0.5], [0.118, 0.4], [0.193, 0.32], [0.287, 0.22], [0.41, 0.14]]) { const s = (T + ch * 0.007) * sr | 0; for (let i = 0; i < 90; i++) d[s + i] += (R() * 2 - 1) * a * Math.exp(-i / 18); } } return b; };
