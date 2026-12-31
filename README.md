# 游船清梦 · Drifting Dream

中文 | [English](README.en.md)

一叶乌篷船，顺水而下。碰到什么，什么就响。没有任务，没有失败，也没有人告诉你该做什么。

### ▶ [在线游玩](https://hk-l.7760442.xyz/boat/)

电脑、手机都能玩，建议戴上耳机。

[![星湖](docs/star-lake.jpg)](https://hk-l.7760442.xyz/boat/)

## 能做什么

| | |
|---|---|
| ![开场](docs/ui-title.jpg)<br>**顺水行船**<br>放手，船自己慢慢往前走；按住水面或用方向键，就由你来开。十处风景首尾相接，季节、天气、昼夜都在途中渐变，一圈约十四分钟。 | ![碰响水灯](docs/moonlit-reeds.jpg)<br>**万物有声**<br>水灯、荷叶、桃花、芦苇、星星，碰到就响，各有音色。连着碰出四个音以上，会折成一只纸船，到星湖时再唱给你听。 |
| ![静坐](docs/ui-sit.jpg)<br>**坐 · 静坐**<br>跟着圆环吸、住、呼，三分、五分或十分钟。 | ![抚琴](docs/ui-zither.jpg)<br>**琴 · 抚琴**<br>十根弦铺在水面前，点或划都行，同一根弦越往右音越高。夜里弹一句，远处偶尔有箫声应你。 |
| ![拓印](docs/ui-print.jpg)<br>**拓 · 拓印**<br>把眼前这一刻拓成一张带日期和红印的图，存下来。 | ![去别处](docs/ui-places.jpg)<br>**游 · 去别处**<br>十处风景随时去；声量和操作说明也在这里。 |

![手机横屏](docs/ui-phone.jpg)

**手机也能玩**：左下摇杆管前后左右，右上「倾斜」点一下、拿稳三秒校准，就能倾动手机来开船，「横屏」在锁了自动旋转时也能用。

一路上还有邻居：船篷上的狸花猫、会让船会扎猛子的鸭子、乌龟、青蛙、鹿、雪豹，竹林里睡着两只熊猫。

## 风景

| | |
|---|---|
| ![晨雾](docs/morning-mist.jpg)<br>晨雾 | ![柳岸落日](docs/sunset.jpg)<br>柳岸落日 |
| ![荷雨](docs/lotus-rain.jpg)<br>荷雨 | ![芦苇月夜](docs/moonlit-reeds.jpg)<br>芦苇月夜 |
| ![水镇](docs/water-town.jpg)<br>水镇 | ![枫山](docs/maple-hills.jpg)<br>枫山 |

![雪岭](docs/snow-ridge.jpg)

## 怎么打开

在线打开上面的网址即可。想离线玩，先 `npm install && npm run build`，再双击 `dist/index.html`，不用联网。

想在手机上玩：电脑和手机连同一个 Wi‑Fi，在这个目录运行 `npm run preview`，手机打开终端里 Network 那一行的地址。

## 怎么玩

| | 电脑 | 手机 |
|---|---|---|
| 碰响一样东西 | 点它 | 点它 |
| 一路拂过去 | 按下就划 | 按下就划 |
| 转舵 | 按住不动，或方向键 / WASD | 按住不动 |
| 前后左右 | 方向键 / WASD | 左下摇杆，或右上「倾斜」后倾动手机 |
| 环顾、远近 | 右键拖动、滚轮 | 双指拖动、捏合 |

放手，舟自己会走。空格停住。手机点右上「横屏」可横着玩，锁了自动旋转也行；倾斜要在 https 页面里、手机允许动作感应时才有。

左上角的菜单默认展开，点一下小船图标可以收起，下次打开会记得。「音」是底乐开关，关掉就只剩风声水声。

## 声音从哪来

- 乐器采样：[VCSL](https://github.com/sgossner/VCSL)（CC0）。古筝声其实是越南的弹筝。
- 自然录音：美国国家公园管理局（公有领域）；Wikimedia Commons（公有领域 / CC0）的湖浪、水花、林中鸟鸣、雨、雷、黄鹂、添水、夜虫、蝉、溪水、鸭子、远处的烟花。
- 只有猫的呼噜和星湖水下那一声低鸣由代码合成。

字体为马善政楷书、志莽行书、霞鹜文楷（SIL OFL）。

<details>
<summary><b>开发与部署</b></summary>

## 改动它

```
npm install
npm run dev      # 开发，端口 5178
npm run fonts    # 改过任何中文后要先跑，字体只内嵌了用到的字
npm run build    # 生成 dist/index.html
```

河的走向在 `src/world/river.js`，分段加载在 `src/world/stream.js`，沿途遇见的事在 `src/game/journey.js`，什么东西发什么声在 `src/game/touch.js`，鸭、龟、蛙、鱼群、雪豹、烟花在 `src/game/wild.js`，沿岸的路、人家、山亭和古寺在 `src/world/shore.js`，猫在 `src/world/cat.js`，天色与天气在 `src/game/env.js`，声音在 `src/audio/audio.js`。地址后加 `?s=1345` 可直接到河上某处（0–2400）。

测试用本机 Chrome；除 `real` 和 `long` 外都要先 `npm run dev`：

- `node tests/real.mjs desk|phone|frame`：打开成品，用真实鼠标或触摸玩一遍
- `node tests/lap.mjs 0 850`：从某处快进走一段，看有没有报错、撞岸、卡住、天色跳变
- `node tests/long.mjs 700 420`：真实时间里一直碰东西，找突然没声
- `node tests/perf.mjs d|m 300 1345`：各处帧率

## 上线

在项目根目录建一个 `.deploy`（不进仓库），写上 `HOST=用户@服务器`、`ROOT=网站目录`、`SITE=网址`，然后运行 `npm run deploy`，只会更新 `ROOT` 这个目录。

画面由 Three.js 与手写着色器实时生成，模型和贴图都由代码生成。README 里的功能截图用 `node tests/features.mjs` 重拍。

</details>
