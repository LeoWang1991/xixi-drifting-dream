# Drifting Dream · 游船清梦

[中文](README.md) | English

A small canopied boat drifts downstream. Whatever you touch answers with a sound. No goals, no way to fail, and nobody telling you what to do.

### ▶ [Play online](https://hk-l.7760442.xyz/boat/)

Works on desktop and mobile. Headphones recommended.

[![Star Lake](docs/star-lake.jpg)](https://hk-l.7760442.xyz/boat/)

- **One endless river.** Ten landscapes joined into a loop of about fourteen minutes. Season, weather and time of day change as you travel, with no scene cuts.
- **Everything is an instrument.** Lotus leaves, peach blossom, reeds, water lanterns and stars each have their own voice. Nearly all instruments and nature sounds are real recordings.
- **You have company.** A long-haired white cat on the canopy, ducks that paddle out of your way and dive, turtles, frogs, deer, a snow leopard, and pandas asleep in the bamboo.
- **Stop whenever you like.** Breathe along with a circle, play the zither, or keep the view as a picture.
- **Generated in real time.** Three.js with hand-written shaders; models and textures are built in code. Phones get landscape mode, a joystick and tilt steering.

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

Let go and the boat finds its own way down the river. Space stops it. Four or more notes in a row fold into a paper boat; when you reach Star Lake, those boats sing your phrases back to you.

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
