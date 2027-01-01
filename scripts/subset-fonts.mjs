// 从 fontsource / lxgw-wenkai-webfont 的分片字体中，只取游戏实际用到的字，内联为 woff2
import fs from 'node:fs'; import path from 'node:path'; import subset from 'subset-font';
const root = path.resolve(import.meta.dirname, '..'); const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]);
const src = [...walk(path.join(root, 'src')).filter(f => f.endsWith('.js')), path.join(root, 'index.html')].map(f => fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')).join('');
const cjk = [...new Set(src)].filter(c => c.codePointAt(0) > 0x2e00 || '—·…“”‘’'.includes(c)); const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
const common = [...'的一是了我不人在他有这个上们来到时大地为子中你说生国年着就那和要她出也得里后自以会家可下而过天去能对小多然于心学么之都好看起发当没成只如事把还用第样道想作种开美总从无情己面最女但现前些所同日手又行意动方期它头经长儿回位分爱老因很给名法间斯知世什两次使身者被高已亲其进此话常与活正感见明问力理尔点文几定本公特做外孩相西果走将月十实向声车全信重三机工物气每并别真打太新比才便夫再书部水像眼等体却加电主界门利海受听表德少克代员许稜先口由死安写性马光白或住难望教命花结乐色更拉东神记处让母父应直字场平报友关放至张认接告入笑内英军候民岁往何度山觉路带万男边风解叫任金快原吃妈变通师立象数四失满战远格士音轻目条呢病始达深完今提求清王化空业思切怎非找片罗钱语元喜曾离飞科言干流欢约各即指合反题必该论交终林请医晚制球决传画保读运及则房早院量苦火布品近坐产答星精视五连司巴奇管类未朋且婚台夜青北队久乎越观落尽形影红爸百令周吧识步希亚术留市半热送兴造谈容极随演收首根讲整式取照办强石古华拿计您装似足双妻尼转诉米称丽客南领节衣站黑刻统断福城故历惊脸选包紧争另建维绝树系伤示愿持千史谁准联妇纪基买志静阿诗独复痛消社算义竟确酒需单治卡幸兰念举仅钟怕共毛句息功官待究跟穿室易游程号居考突皮哪费倒价图具刚脑永歌响商礼细专黄块脚味灵改据般破引食仍存众注笔甚某沉血备习校默务土微娘须试怀料调广苏显赛查密议底列富梦错座参八除跑亮假印设线温虽掉京初养香停际致阳纸李纳验助激够严证帝饭忘趣支春集丈木研班普导顿睡展跳获艺六波察群皇段急庭创区奥器谢弟店否害草排背止组州朝封睛板角况曲馆育忙质河续哥呼若推境遇雨标姐充围案伦护冷警贝著雪索剧啊船险烟依斗值帮汉慢佛肯闻唱沙局伯族低玩资屋击速顾泪洲团圣旁堂兵七露园牛哭旅街劳型烈姑陈莫鱼异抱宝权鲁简态级票怪寻杀律胜份汽右洋范床舞秘午登楼贵吸责例追较职属渐左录丝牙党继托赶章智冲叶胡吉卖坚喝肉遗救修松临藏担戏善卫药悲敢靠伊村戴词森耳差短祖云规窗散迷油旧适乡架恩投弹铁博雷府压超负勒杂醒洗采毫嘴毕九冰既状乱景席珍童顶派素脱农疑练野按犯拍征坏骨余承置彩灯巨琴免环姆暗换技翻束增忍餐洛塞缺忆判欧层付阵玛批岛项狗休懂武革良恶恋委拥娜妙探呀营退摇弄桌熟诺宣银势奖宫忽套康供优课鸟喊降夏困刘罪亡鞋健模败伴守挥鲜财孤枪禁恐伙杰迹妹遍盖副坦牌江顺秋萨菜划授归浪凡预雄升编典袋莱含盛济蒙棋端腿招释介烧误愿喜福安康平幸'];
const faces = [
  { fam: 'Ma Shan Zheng', dir: 'node_modules/@fontsource/ma-shan-zheng', css: '400.css', chars: cjk.concat(ascii) },
  { fam: 'Zhi Mang Xing', dir: 'node_modules/@fontsource/zhi-mang-xing', css: '400.css', chars: [...'满船清梦游春江藕花枫桥雪星河夏秋冬壹贰叁肆伍诗卷静坐抚琴拓印晨醒平安长明愿'] },
  { fam: 'LXGW WenKai', dir: 'node_modules/lxgw-wenkai-webfont', css: 'lxgwwenkai-regular.css', chars: [...new Set(cjk.concat(ascii, common))] },
];
const FD = path.join(root, 'src/styles/fonts'); fs.rmSync(FD, { recursive: true, force: true }); fs.mkdirSync(FD); let no = 0;
let css = '/* 由 scripts/subset-fonts.mjs 生成。字体均为 SIL OFL 1.1 授权 */\n', total = 0;
const parse = u => u.split(',').map(s => { const m = s.trim().match(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/i); return m && [parseInt(m[1], 16), parseInt(m[2] || m[1], 16)]; }).filter(Boolean);
for (const f of faces) {
  const sheet = fs.readFileSync(path.join(root, f.dir, f.css), 'utf8'); const left = new Set(f.chars);
  for (const b of sheet.match(/@font-face\s*{[^}]+}/g)) {
    const url = b.match(/url\(['"]?([^'")]+\.woff2)/)?.[1], ur = b.match(/unicode-range:\s*([^;}]+)/i)?.[1]; if (!url || !ur) continue; const R = parse(ur); const take = [...left].filter(c => { const p = c.codePointAt(0); return R.some(([a, z]) => p >= a && p <= z); }); if (!take.length) continue; take.forEach(c => left.delete(c));
    const buf = fs.readFileSync(path.join(root, f.dir, url)); const out = await subset(buf, take.join(''), { targetFormat: 'woff2' }); total += out.length;
    const fn = `${f.fam.slice(0, 2).toLowerCase()}${++no}.woff2`; fs.writeFileSync(path.join(FD, fn), out);
    css += `@font-face{font-family:"${f.fam}";font-display:swap;src:url(./fonts/${fn}) format("woff2");unicode-range:${take.map(c => 'U+' + c.codePointAt(0).toString(16)).join(',')}}\n`;
  }
  console.log(f.fam, f.chars.length, '字；缺', [...left].filter(c => c > '~').join('') || '无');
}
fs.writeFileSync(path.join(root, 'src/styles/fonts.css'), css); console.log('合计', (total / 1024).toFixed(0), 'KB');

// 加载画面的三个字单独内嵌在 index.html 里，不等大字体文件
{ const sheet = fs.readFileSync(path.join(root, faces[0].dir, faces[0].css), 'utf8'); let out = ''; const left = new Set('研墨中'); for (const b of sheet.match(/@font-face\s*{[^}]+}/g)) { const url = b.match(/url\(['"]?([^'")]+\.woff2)/)?.[1], ur = b.match(/unicode-range:\s*([^;}]+)/i)?.[1]; if (!url || !ur) continue; const R = parse(ur), take = [...left].filter(c => R.some(([a, z]) => c.codePointAt(0) >= a && c.codePointAt(0) <= z)); if (!take.length) continue; take.forEach(c => left.delete(c)); const o = await subset(fs.readFileSync(path.join(root, faces[0].dir, url)), take.join(''), { targetFormat: 'woff2' }); out += `@font-face{font-family:"Boot Ink";src:url(data:font/woff2;base64,${o.toString('base64')}) format("woff2");unicode-range:${take.map(c => 'U+' + c.codePointAt(0).toString(16)).join(',')}}`; }
  const f = path.join(root, 'index.html'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\/\*boot-font\*\/[^<]*<\/style>/, `/*boot-font*/${out}</style>`)); console.log('加载画面字体', (out.length / 1024).toFixed(1), 'KB'); }
