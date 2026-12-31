# Drifting Dream · 游船清梦

[中文](README.md) | English

A small canopied boat drifts downstream. Whatever you touch answers with a sound. No goals, no way to fail, and nobody telling you what to do.

### ▶ [Play online](https://hk-l.7760442.xyz/boat/)

Works on desktop and mobile. Headphones recommended.

[![Star Lake](docs/star-lake.jpg)](https://hk-l.7760442.xyz/boat/)

## What you can do

| | |
|---|---|
| ![Title screen](docs/ui-title.jpg)<br>**Drift**<br>Let go and the boat moves on by itself; hold on the water or use the arrow keys to steer. Ten landscapes form a loop of about fourteen minutes, with season, weather and time of day changing as you go. | ![Water lanterns](docs/moonlit-reeds.jpg)<br>**Touch things to hear them**<br>Lanterns, lotus leaves, blossom, reeds and stars each have their own voice. Four or more notes in a row fold into a paper boat that sings your phrase back at Star Lake. |
| ![Sitting](docs/ui-sit.jpg)<br>**坐 · Sit**<br>Breathe in, hold and breathe out with the circle for 3, 5 or 10 minutes. | ![Zither](docs/ui-zither.jpg)<br>**琴 · Zither**<br>Ten strings across the water. Tap or sweep them; further right along a string sounds higher. At night, a distant flute sometimes answers. |
| ![Print](docs/ui-print.jpg)<br>**拓 · Print**<br>Keep the view as a picture, with the date and a red seal. | ![Places](docs/ui-places.jpg)<br>**游 · Places**<br>Go to any of the ten landscapes, set the volume, or read the controls. |

![Phone in landscape](docs/ui-phone.jpg)

**On a phone**, use the joystick at the lower left, tap Tilt and hold steady for three seconds to steer by leaning the phone, or switch to landscape even with rotation locked.

You have company on the way: a tabby cat on the canopy, ducks that paddle out of your way and dive, turtles, frogs, deer, a snow leopard, and two pandas asleep in the bamboo.

## Places

| | |
|---|---|
| ![Morning mist](docs/morning-mist.jpg)<br>Morning mist | ![Sunset by the willows](docs/sunset.jpg)<br>Sunset by the willows |
| ![Rain on the lotus](docs/lotus-rain.jpg)<br>Rain on the lotus | ![Moonlit reeds](docs/moonlit-reeds.jpg)<br>Moonlit reeds |
| ![Water town](docs/water-town.jpg)<br>Water town | ![Maple hills](docs/maple-hills.jpg)<br>Maple hills |

![Snow ridge](docs/snow-ridge.jpg)

## Controls

| | Desktop | Mobile |
|---|---|---|
| Sound something | Click it | Tap it |
| Brush along things | Press and drag | Press and drag |
| Steer | Hold on the water, or arrow keys / WASD | Hold on the water, use the joystick, or turn on tilt |
| Look around, zoom | Right-drag, wheel | Two-finger drag, pinch |

Let go and the boat finds its own way down the river. Space stops it. The menu at the upper left starts open; click the little boat to fold it away. 音 (Music) turns the music off and leaves only wind and water.

Graphics are generated in real time with Three.js and hand-written shaders; models and textures are built in code.

## Run it yourself

```
npm install
npm run dev      # development server, port 5178
npm run fonts    # run after changing any Chinese text; fonts are subset to the characters used
npm run build    # one offline file: dist/index.html
```

`npm run build:web` makes a version for hosting, with the audio in separate files. The [Chinese README](README.md) has notes on the source layout, tests and deployment.

## Credits

- Instruments: [VCSL](https://github.com/sgossner/VCSL) (CC0)
- Nature recordings: US National Park Service (public domain) and Wikimedia Commons (public domain / CC0)
- Fonts: Ma Shan Zheng, Zhi Mang Xing, LXGW WenKai (SIL OFL)
