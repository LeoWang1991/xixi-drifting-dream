/** 画面的长宽与方向。手机竖着、又点了「横屏」时，把整个画面转九十度，
 *  锁了自动旋转的手机也能横着玩；所有坐标都经过这里换算。 */
export const view = {
  w: innerWidth, h: innerHeight, rot: false, want: false,
  touch: matchMedia('(pointer: coarse)').matches,
  xy(e) { return this.rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }; },
  fit() {
    const W = innerWidth, H = innerHeight; this.rot = this.want && H > W; this.w = this.rot ? H : W; this.h = this.rot ? W : H;
    const r = document.documentElement, c = r.classList; r.style.setProperty('--vw', this.w / 100 + 'px'); r.style.setProperty('--vh', this.h / 100 + 'px'); r.style.setProperty('--W', W + 'px');
    c.toggle('rot', this.rot); c.toggle('narrow', this.w <= 700); c.toggle('short', this.h <= 480); c.toggle('touch', this.touch); c.toggle('upright', H > W);
  },
  turn(on) { this.want = on; dispatchEvent(new Event('resize')); },
};
view.fit(); addEventListener('resize', () => view.fit());
