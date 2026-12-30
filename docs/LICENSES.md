# 运行依赖、许可与参考资料

## 免费使用范围

任何人都可以查看源码、修改组件，并在个人作品、公司项目和客户项目中免费使用。可以出售作品，也可以随网页、应用和客户成品交付已集成的必要代码。作品无需展示 VibeMotion 署名。

未经另行授权，不得单独转售或再分发软件、组件库、组件和源码，包括修改版。不得通过打包模板、素材合集或改名发布来提供独立复用的资源。要推荐给朋友，请分享[官方下载页](https://github.com/xiat1370-code/VibeMotion/releases)。详见[免费使用许可](../LICENSE)。

| 场景 | 本版允许的做法 |
| --- | --- |
| 商业短片、广告、客户交付 | 可以免费使用和修改组件，作品可以收费 |
| 网页或应用 | 可以交付已集成的组件和运行所需的代码，包括客户项目源码 |
| 分享软件或单独的组件包 | 请分享官方链接。未经另行授权，不可另发安装包、提供组件库镜像或转售源码 |
| 外部素材、字体、依赖及用户导入的作品 | 另看各自许可，本许可不给予这些内容新的使用权 |

本版提供源码供查看和项目使用。本许可不限制托管平台条款和法律允许的行为，也不撤销此前版本已经有效授予的权利。历史版本按当时随附或另行授予的条款处理。

## 旧工程和第三方内容

本版 42 个原创组件的最新清单标记为 `LicenseRef-VibeMotion-Free-Use-1.0`。为了能按原指纹打开旧工程，本版还保留了 54 份旧组件文件，其中的 `LicenseRef-Project` 是历史标记。本版随附的这些内置原创组件也可以按本版免费许可用于个人和商业作品。由用户导入且使用同一标记的内容仍须核对原作者授权。

本版为公开源码的免费使用版，不按 MIT 授权。此前有效取得的旧版 MIT 许可仍按原条款适用于相应内容。下表中的第三方许可只覆盖对应的依赖和资产。

## 版本与来源

以 [package.json](../package.json) 与 [package-lock.json](../package-lock.json) 为安装依据。运行时直依赖和 UI 所用 scheduler 的许可原文收录在 [third-party](third-party)，可通过 `node scripts/notices.mjs` 与本地安装副本比对。构建工具、传递依赖的完整声明可在安装后的各包目录查看。

| 用途 | 依赖与锁定版本 | 许可 |
|---|---|---|
| 工作台 | React / React DOM 19.3.1，scheduler 0.28.0 | MIT |
| 图标 | lucide-react 1.96.0 | ISC，部分 Feather 图标 MIT |
| 可变字体 | @fontsource-variable/space-grotesk 6.0.1 | SIL OFL 1.1 |
| GPU 绘制 | three 0.188.0 | MIT |
| 浏览器驱动 | playwright-core 1.66.1 | Apache-2.0，含 NOTICE |
| 接口与验证 | @modelcontextprotocol/sdk 1.32.3，zod 4.6.7 | MIT |
| 构建、压缩与 PNG 检查 | esbuild 0.28.2，fflate 0.8.4，pngjs 7.0.0 | MIT |
| 网页地址检查、脚本语法分析 | ipaddr.js 1.9.1、rolldown 1.6.0 | MIT |
| 开发工具 | vite 8.4.6，typescript 7.1.2 | MIT，Apache-2.0 |
| 类型声明 | @types/node 26.6.12，@types/react 19.3.4，@types/react-dom 19.3.0 | MIT |

- 工作台与独立源码内嵌授权的 Space Grotesk。渲染器使用拉丁字符可变字重版本。中文按系统可用字体回退，例如微软雅黑、苹方、Noto Sans SC。没有复制 Windows 字体。中文字体、字形度量和跨系统的边缘抗锯齿可能不同。要复现已交付素材，请使用随附 RGBA 序列或在相同字体环境渲染。
- 核对 [GSAP Standard License](https://gsap.com/standard-license/) 后，考虑到其对部分可视化动画编辑工具的用途条款，以及离线逐帧寻址的要求，本工程选择独立实现时间、缓动和触发映射。未引入 GSAP，也未对特定产品作法律适用性判断。
- 独立源码包的 licenses/VibeMotion.txt 附有免费使用许可全文。交付的独立源码还包含选用的预设文件、渲染器、构建脚本、锁文件、Space Grotesk 与 esbuild 许可，使用 Three.js 时另含其 MIT 文本。包内不带 Studio、React 或 FFmpeg。

## 本机外部运行时

公开源码包排除 .tools、node_modules、已安装应用、开发者缓存和 Windows 私测运行时。FFmpeg 和 ffprobe 以独立命令行程序运行。Windows x64 预览版的 Node.js、FFmpeg、ffprobe、WebView2 SDK 组件与第三方声明随桌面包提供。FFmpeg 和 ffprobe 通过文件与管道独立运行。对应的 FFmpeg 8.1.4、x264、zlib 源码、编译脚本与许可在 app/licenses/media 下。构建用运行时归档不在源码仓库。

### macOS 预览版 3 和 5

- 桌面程序使用 [Electron 45.8.3](https://github.com/electron/electron/releases/tag/v45.8.3) 及随附的 Node.js 24.24.0 和 Chromium。构建器按官方发布摘要校验两种架构，保留 Electron 的 MIT 许可及 LICENSES.chromium.html，位置为 VibeMotion.app/Contents/Resources/app/licenses/electron。其余已打包依赖的声明在相邻目录和各自软件包中。
- Mac 安装包不含独立视频编码程序或额外的自动化浏览器。选择安装缺失工具后会直接从原供应方获取 [Chrome for Testing](https://googlechromelabs.github.io/chrome-for-testing/) 的 chrome-headless-shell 161.0.8219.4 和 [ffmpeg-static b6.1.1](https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.1.1) 的独立 FFmpeg、ffprobe 及许可说明。浏览器版本对应锁定的 Playwright。校验值见 [下载清单](../macos/downloads.mjs)。运行时可改用系统已有安装。
- 这些额外工具的许可独立于 VibeMotion 源码。不要将已经装好工具或保存过个人项目的用户目录加入仓库。再分发视频工具时需核查具体编译选项、GPL/LGPL、对应源码和目标地区的要求。

### 早期 Windows 工具记录

| 组件 | 本机实际版本 | SHA-256 |
|---|---|---|
| .tools/ffmpeg.exe | 9.0.2 essentials_build，Gyan | `3256173F3F8BFFD7DF12227C68ADF68025EDB1832273A9530688A7BB1ED8EDEC` |
| @ffprobe-installer/win32-x64 5.1.0 | 2023-02-13 git-2296078397 essentials_build | `F28C4751E7367205267025AAF0FCFC921E34D9B7EDAA46BD9C8ABAF367FC9051` |

本机 FFmpeg 构建声明 GNU GPL，Windows ffprobe 安装包标注 GPL-3.0。分发这些可执行文件或另行封装产品前，请核对实际构建、源码提供要求、编码格式及目标地区的权利义务。参考 [FFmpeg 许可说明](https://ffmpeg.org/legal.html) 与实际 `ffmpeg -L` 输出。

## 网页和仓库素材

拾取前请核对来源。页面可访问、代码可查看、仓库被标记为开源，均不能单独证明所有图片、文字、字体及动效都可以商业使用。当前转换器使用自有绘制模板重放经筛选的数值和文字。来源许可和声明会进入组件的 LICENSE.txt。公开站点和 GitHub 联通性验收只检查候选、转换和许可，交付示例来自本项目的原创练习页。提供 GSAP 常量调用的静态读取，没有嵌入或执行 GSAP 库。

## API 参考

- [Vite 生产构建](https://vite.dev/guide/build) · [React createRoot](https://react.dev/reference/react-dom/client/createRoot) · [esbuild API](https://esbuild.github.io/api/) · [Zod](https://zod.dev/api)
- [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) · [Playwright BrowserType](https://playwright.dev/docs/api/class-browsertype)
- [FFmpeg 编码器](https://ffmpeg.org/ffmpeg-codecs.html) · [过滤器](https://ffmpeg.org/ffmpeg-filters.html) · [ffprobe](https://ffmpeg.org/ffprobe.html)
- [MCP TypeScript v1 服务端](https://github.com/modelcontextprotocol/typescript-sdk/blob/v1.x/docs/server.md) · [客户端](https://github.com/modelcontextprotocol/typescript-sdk/blob/v1.x/docs/client.md) · [Codex app-server](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md)

安装版本和设备能力以 `npm.cmd run doctor` 在本机实际编码解码的结果为准。API 参考链接仅供开发维护，程序播放无需访问这些网站。
