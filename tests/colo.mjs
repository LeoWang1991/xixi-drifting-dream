// 大佛每一块有多少面、凿多久：node tests/colo.mjs
import { colossus } from '../src/world/colossus.js'; const it = colossus(t => t.setRGB(.5, .4, .3)); let r, t = performance.now(); const T = []; while (!(r = it.next()).done) { T.push(Math.round(performance.now() - t)); t = performance.now(); } console.log('每步毫秒', T.join(' '), '面', r.value.index.count / 3 | 0);
