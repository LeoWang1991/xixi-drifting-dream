/** 从旧网址搬来的记忆：灯火、纸船、猫的礼物。只在这里还没有记忆时收下，只收寻常的字和数 */
const KEY = 'manchuan-3';
if (location.hash.startsWith('#m=')) {
  try {
    const raw = location.hash.slice(3); if (raw.length < 4e5 && !localStorage.getItem(KEY)) { const d = JSON.parse(decodeURIComponent(escape(atob(raw)))); const fine = (v, n = 0) => v === null || typeof v === 'boolean' || typeof v === 'number' && Number.isFinite(v) || typeof v === 'string' && /^[\w\-:.,#| \u00b7\u4e00-\u9fff]{0,80}$/.test(v) || n < 6 && typeof v === 'object' && Object.entries(v).every(([k, q]) => /^[\w\-:.,| \u4e00-\u9fff]{1,60}$/.test(k) && k !== '__proto__' && fine(q, n + 1)); if (d && !Array.isArray(d) && typeof d === 'object' && fine(d)) localStorage.setItem(KEY, JSON.stringify(d)); }
  } catch { /* 搬不来就从头开始 */ }
  history.replaceState(null, '', location.pathname + location.search);
}
