# Aurora Christmas Tree

An open-source Three.js + Next.js Christmas tree experience inspired by a quiet winter night: luminous particles grow into a crystalline tree beneath animated aurora light, falling snow, and an icy reflective ground.

一个基于 Three.js 与 Next.js 的开源 3D 圣诞树作品：粒子构成树体，水晶星星沿螺旋轨迹引导生长，极光、降雪与冰面倒影共同组成沉浸式冬夜场景。

## Visual Preview

The interactive scene is the primary preview. A suitable browser capture can be added to `docs/screenshots/` after running the app locally; the existing local PNG was intentionally excluded because it contains terminal and local-environment details.

## Features

- **3D particle Christmas tree** — GPU-oriented particle and shader rendering forms the tree body.
- **Crystal five-point star** — a glowing top star acts as the visual focus of the opening sequence.
- **Star-led spiral growth** — the star guides a spiral ribbon and stardust path as the tree grows.
- **Animated Aurora Borealis** — layered shader-driven aurora bands move across the night sky.
- **Realtime ice reflection** — the ground uses a Three.js `Reflector` with a custom reflection shader.
- **Layered snowfall** — multiple particle layers create depth, with reduced counts for smaller devices.
- **Christmas ornaments** — baubles, bells, snowflakes, candy canes, stars, bows, and icicles can be enabled or disabled.
- **Custom colors and themes** — preset themes plus color controls for the aurora, tree, ribbon, star, ornaments, and reflection.
- **Persistent preferences** — theme and ornament settings are saved locally in the browser.

## Tech Stack

- Next.js 16.5 and React 19
- TypeScript
- Three.js 0.187
- GSAP for timeline animation
- Custom GLSL vertex and fragment shaders
- Tailwind CSS tooling and lightweight component styling

## Run Locally

Requirements:

- Node.js 20 or newer recommended
- npm 10 or newer recommended
- A WebGL-capable browser

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For a production build:

```bash
npm run build
npm run start
```

Useful checks:

```bash
npm run lint
```

## Project Structure

```text
src/
  app/                 Next.js app shell and global styles
  components/          Interactive experience and customization panel
  scene/               Three.js scene manager, shaders, particles, and ornaments
docs/screenshots/      Project preview image
```

## Common Questions

### Why is the scene slow on my device?

The scene uses real-time WebGL particles, shader effects, and reflections. Mobile and lower-capability devices automatically use reduced quality settings where supported. Closing other GPU-heavy tabs can also help.

### Why does the first load need network access?

The layout currently loads the Cormorant Garamond font through `next/font/google`. The interactive scene itself is implemented in the repository and does not depend on downloaded image, audio, model, or texture assets.

### Are the bundled assets all MIT-licensed?

The project source and original project materials are released under MIT. Third-party dependencies and the Google font remain subject to their own licenses; see their respective upstream license terms before redistributing them separately.

## Roadmap

- Improve mobile and low-power GPU tuning.
- Add more authored scene presets and ornament arrangements.
- Add accessibility refinements for the customization controls.
- Prepare Electron + electron-builder packaging for macOS DMG and Windows EXE.
- Add GitHub Actions workflows for tagged cross-platform builds and GitHub Releases.

The desktop installers and automated release workflow are planned, but are not part of this source-only release yet.

## License

Aurora Christmas Tree is released under the [MIT License](LICENSE), copyright 2026 `dingchenyu957-ui`.

Third-party dependencies, fonts, and any future externally sourced assets keep their own licenses and are not relicensed by this project.
