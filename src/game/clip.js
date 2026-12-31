/** 录一小段：画面和声音一起录十五秒，存成视频 */
const SEC = 15, KINDS = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export class Clip {
  constructor(g) { this.g = g; this.rec = null; }
  get ok() { return typeof MediaRecorder !== 'undefined' && !!this.g.engine.canvas.captureStream; }
  async start(tick, done) {
    if (this.rec) { this.stop(); return true; } const g = this.g, a = g.audio, mime = KINDS.find(k => MediaRecorder.isTypeSupported(k)); if (!mime) return false;
    const v = g.engine.canvas.captureStream(30), tr = [...v.getVideoTracks()]; let dst = null; if (a.on) { dst = a.ctx.createMediaStreamDestination(); a.limiter.connect(dst); tr.push(...dst.stream.getAudioTracks()); }
    const parts = [], r = new MediaRecorder(new MediaStream(tr), { mimeType: mime, videoBitsPerSecond: g.engine.mobile ? 6e6 : 1e7 }); let n = SEC;
    const lim = a.limiter, clean = () => { clearInterval(this.iv); this.rec = null; for (const t of tr) t.stop(); try { if (dst) lim.disconnect(dst); } catch { /* 声音链重建过 */ } };
    r.ondataavailable = e => e.data.size && parts.push(e.data); r.onerror = () => { clean(); done(null); }; r.onstop = () => { clean(); done(parts.length ? new Blob(parts, { type: mime.split(';')[0] }) : null); };
    this.rec = r; r.start(1000); tick(n); this.iv = setInterval(() => { n--; tick(n); if (n <= 0) this.stop(); }, 1000); return true;
  }
  stop() { clearInterval(this.iv); if (this.rec?.state === 'recording') this.rec.stop(); }
}
