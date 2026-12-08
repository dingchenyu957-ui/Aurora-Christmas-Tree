# Aurora Christmas Tree

An open-source Three.js + Next.js Christmas tree experience inspired by a quiet winter night: luminous particles grow into a crystalline tree beneath animated aurora light, falling snow, and an icy reflective ground.

一个基于 Three.js 与 Next.js 的开源 3D 圣诞树作品：粒子构成树体，水晶星星沿螺旋轨迹引导生长，极光、降雪与冰面倒影共同组成沉浸式冬夜场景。

## Visual Preview

The interactive scene is the primary preview. A suitable browser capture can be added to `docs/screenshots/` after running the app locally; the existing local PNG was intentionally excluded because it contains terminal and local-environment details.

交互式场景本身就是主要预览。运行项目后，可以将适合公开发布的浏览器截图添加到 `docs/screenshots/`；原有本地 PNG 因包含终端和本地环境信息，已主动排除。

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

中文功能概览：3D 粒子圣诞树、水晶五角星、星星引导的螺旋生长动画、动态极光、冰面实时倒影、多层降雪、可开关的圣诞装饰物，以及自定义颜色和主题。主题与挂件设置会保存在浏览器本地。

## Tech Stack

- Next.js 16.5 and React 19
- TypeScript
- Three.js 0.187
- GSAP for timeline animation
- Custom GLSL vertex and fragment shaders
- Tailwind CSS tooling and lightweight component styling

技术栈：Next.js、React、TypeScript、Three.js、GSAP、自定义 GLSL Shader，以及 Tailwind CSS 工具链。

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

## 本地运行

环境要求：建议使用 Node.js 20+、npm 10+，并使用支持 WebGL 的浏览器。首次加载可能需要网络连接，因为页面通过 `next/font/google` 加载 Cormorant Garamond 字体。

## Project Structure

```text
src/
  app/                 Next.js app shell and global styles
  components/          Interactive experience and customization panel
  scene/               Three.js scene manager, shaders, particles, and ornaments
docs/screenshots/      Project preview image
```

目录说明：`src/app/` 是 Next.js 页面与全局样式，`src/components/` 是交互面板，`src/scene/` 是 Three.js 场景管理器、粒子、装饰物和 Shader，`docs/` 保存发布文档资源。

## Common Questions

### Why is the scene slow on my device?

The scene uses real-time WebGL particles, shader effects, and reflections. Mobile and lower-capability devices automatically use reduced quality settings where supported. Closing other GPU-heavy tabs can also help.

### 为什么我的设备运行场景较慢？

项目使用实时 WebGL 粒子、Shader 效果和倒影。移动设备及性能较低的设备会在支持的情况下自动使用较低质量设置；关闭其他高 GPU 占用的页面也可能有所帮助。

### Why does the first load need network access?

The layout currently loads the Cormorant Garamond font through `next/font/google`. The interactive scene itself is implemented in the repository and does not depend on downloaded image, audio, model, or texture assets.

### 为什么首次加载可能需要网络？

页面布局目前通过 `next/font/google` 加载 Cormorant Garamond 字体。交互式场景本身包含在仓库源码中，不依赖运行时下载的图片、音频、模型或纹理素材。

### Are the bundled assets all MIT-licensed?

The project source and original project materials are released under MIT. Third-party dependencies and the Google font remain subject to their own licenses; see their respective upstream license terms before redistributing them separately.

### 仓库中的所有素材都是 MIT 授权吗？

项目源码和原创项目素材采用 MIT License。第三方依赖和 Google 字体仍遵循各自的授权条款，单独再分发时请查看其上游许可证。

## Roadmap

- Improve mobile and low-power GPU tuning.
- Add more authored scene presets and ornament arrangements.
- Add accessibility refinements for the customization controls.
- Prepare Electron + electron-builder packaging for macOS DMG and Windows EXE.
- Add GitHub Actions workflows for tagged cross-platform builds and GitHub Releases.

The desktop installers and automated release workflow are planned, but are not part of this source-only release yet.

桌面安装包和自动化发布流程仍在规划中，本次发布仅包含源码，不包含未经测试的安装包。

## License

Aurora Christmas Tree is released under the [MIT License](LICENSE), copyright 2026 `dingchenyu957-ui`.

Third-party dependencies, fonts, and any future externally sourced assets keep their own licenses and are not relicensed by this project.

第三方依赖、字体以及未来可能加入的外部素材继续保留各自许可证，不会因本项目采用 MIT 而被重新授权。
