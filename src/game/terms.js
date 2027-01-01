import { NOW } from './weather.js';

/** 二十四节气，从春分数起：[名, 英文, 那半个月河上偏爱什么]。都不提示，留意了才觉得到 */
const TERMS = [
  ['春分', 'Spring Equinox', { rain: 1.2, kite: 1 }], ['清明', 'Pure Brightness', { rain: 2, light: 1, kite: 1 }], ['谷雨', 'Grain Rain', { rain: 1.8, light: 1 }],
  ['立夏', 'Start of Summer', {}], ['小满', 'Lesser Fullness', { rain: 1.2 }], ['芒种', 'Grain in Ear', { rain: 1.6, fly: 1.3 }],
  ['夏至', 'Summer Solstice', { storm: 1, fly: 1.6 }], ['小暑', 'Lesser Heat', { rain: 1.3, storm: 1, fly: 1.6 }], ['大暑', 'Greater Heat', { rain: 1.4, storm: 1, fly: 1.4 }],
  ['立秋', 'Start of Autumn', {}], ['处暑', 'End of Heat', {}], ['白露', 'White Dew', { mist: 2.6 }],
  ['秋分', 'Autumn Equinox', { mist: 1.5 }], ['寒露', 'Cold Dew', { mist: 2.2, fly: 0.5 }], ['霜降', 'First Frost', { frost: 0.4, mist: 1.4, fly: 0.2 }],
  ['立冬', 'Start of Winter', { snow: 1.2, fly: 0.2 }], ['小雪', 'Lesser Snow', { snow: 1.7, fly: 0 }], ['大雪', 'Greater Snow', { snow: 2.4, fly: 0 }],
  ['冬至', 'Winter Solstice', { snow: 1.8, fly: 0 }], ['小寒', 'Lesser Cold', { snow: 2, fly: 0 }], ['大寒', 'Greater Cold', { snow: 2.2, fly: 0 }],
  ['立春', 'Start of Spring', { mist: 1.3, fly: 0.3 }], ['雨水', 'Rain Water', { rain: 1.8, light: 1 }], ['惊蛰', 'Insects Awaken', { rain: 1.5, storm: 1 }],
];
/** 太阳走到黄道的第几格，就是哪个节气 */
export const term = d => { const n = d / 864e5 - 10957.5, r = Math.PI / 180, a = (357.528 + 0.9856003 * n) * r, l = 280.46 + 0.9856474 * n + 1.915 * Math.sin(a) + 0.02 * Math.sin(2 * a); return TERMS[Math.floor(((l % 360) + 360) % 360 / 15)]; };

const HRS = '子丑寅卯辰巳午未申酉戌亥';
const DAY = [[4.6, '深夜', 'late night'], [7, '清晨', 'daybreak'], [11, '上午', 'morning'], [13.5, '正午', 'noon'], [16.6, '午后', 'afternoon'], [19.6, '黄昏', 'dusk'], [22.6, '夜', 'night'], [25, '深夜', 'late night']];
/** 河上此刻是几时、什么天气：给明信片用 */
export const scene = (h, c) => {
  const a = Math.max(NOW.a, c.rain), f = NOW.k === 'snow' ? Math.max(NOW.a, c.flake) : c.flake, m = NOW.k === 'mist' ? NOW.a : 0.6;
  const D = DAY.find(q => h < q[0]), W = c.flake > 0.14 ? (f < 0.42 ? ['细雪', 'light snow'] : f < 0.8 ? ['落雪', 'snow'] : ['大雪', 'heavy snow']) : c.rain > 0.08 ? (a < 0.35 ? ['细雨', 'drizzle'] : a < 0.74 ? ['雨', 'rain'] : ['急雨', 'heavy rain']) : c.rainbow > 0.25 ? ['虹', 'rainbow'] : c.fogN > 3.5 ? (m < 0.5 ? ['薄雾', 'haze'] : m < 0.85 ? ['雾', 'mist'] : ['浓雾', 'thick fog']) : c.night > 0.8 && c.galaxy > 0.35 ? ['星河', 'stars'] : NOW.air > 0.78 ? ['风起', 'windy'] : c.cloud > 0.8 ? ['云', 'cloudy'] : ['晴', 'clear'];
  return { t: `${D[1]}${HRS[Math.floor((h + 1) % 24 / 2)]}时`, en: D[2], w: W };
};
