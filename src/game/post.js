/** 河上的来往都从这里走。认人只靠一张随机的“船票”，存在这个浏览器里，不问是谁 */
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ok = t => typeof t === 'string' && /^[0-9A-HJKMNP-TV-Z]{20}$/.test(t);
export const online = /^https?:$/.test(location.protocol);
export class Post {
  constructor(g) { this.g = g; this.afloat = null; this.went = false; const S = g.save; if (!ok(S.me)) S.me = [...crypto.getRandomValues(new Uint8Array(20))].map(b => ABC[b & 31]).join(''); }
  /** 每天来了多少人：打开记一次，开船记一次，不带别的 */
  came(k) { if (!online || k === 'play' && this.went) return; if (k === 'play') this.went = true; this.ask('visit', { k }); }
  /** 写出来四个一组，好抄 */
  get ticket() { return this.g.save.me.match(/.{4}/g).join('-'); }
  /** 换成从前的那张 */
  use(t) { t = t.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); if (!ok(t)) return false; this.g.save.me = t; this.g.persist(); this.afloat = null; return true; }
  async ask(path, body) { const o = { headers: { authorization: 'Boat ' + this.g.save.me }, signal: AbortSignal.timeout(9000) }; if (body) { o.method = 'POST'; o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(body); } try { const r = await fetch('./api/' + path, o), d = await r.json().catch(() => ({})); if (r.ok && typeof d.f === 'number') this.afloat = d.f; return { s: r.status, ok: r.ok, d }; } catch { return { s: 0, ok: false, d: {} }; } }
}
