# macOS 预览版 5.1 验收记录

2026-12-31 · [本次构建源码](https://github.com/xiat1370-code/VibeMotion/commit/f5f9e014b7900470d0cd94180678a185bcc9f865) · [下载](https://github.com/xiat1370-code/VibeMotion/releases/tag/v3.0.0-preview.5.1) · [安装说明](../macos/README.md)

| 芯片 | 安装 ZIP | Mac 原生检查 |
| --- | --- | --- |
| Apple 芯片 | 已校验 | [原生验证](https://github.com/xiat1370-code/VibeMotion/actions/runs/52786339560/job/163399089400)通过，提供可拖放安装的 DMG |
| Intel | 已校验 | [原生验证](https://github.com/xiat1370-code/VibeMotion/actions/runs/52786339560/job/163387959172)通过，提供可拖放安装的 DMG |

Apple 芯片和 Intel 两种架构都已在 GitHub 托管的 macOS 15 上通过原生验证。校验本地签名，启动窗口并检查画布和 42 个组件，在只读挂载的 DMG 上实测独立网页源码、CLI、13 个 MCP 工具、离线动效拾取和三种格式的导出。320 × 180 的 MOV、MP4、PNG 分别回读 12 帧，像素格式为 `yuva444p12le`、`yuv420p`、`rgba`。对比同一架构在 macOS 和 Windows 构建的安装 ZIP，内部 1,524 项的路径、内容与文件模式全部一致。

Apple 芯片任务首次因机器不足未启动，单独重试后通过。两份 DMG 均已发布。可用[完整 SHA-256 校验表](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/SHA256SUMS-ALL.txt)核对。

两份安装 ZIP 都校验了摘要、内置许可、共享帮助、依赖架构和目录结构。按架构各模拟 5 项拒绝条件，包括系统不兼容、文件缺失和校验失败。未在个人 Mac 上测试从浏览器下载后的 Gatekeeper 提示、不同的企业策略和硬件加速表现。应用未获 Apple Developer ID 签名或公证。

[上版 Intel 复测](https://github.com/xiat1370-code/VibeMotion/actions/runs/52784430767/job/163381383745)再次遇到只读磁盘暂时占用，等待 1 秒后成功弹出。脚本不会强制弹出磁盘，非占用错误及持续失败仍会返回报错。

---

## 历史记录 · macOS 预览版 5

2026-12-30 · [本次构建源码](https://github.com/xiat1370-code/VibeMotion/commit/090471e04d27e6e5f921d1f87e49bd6cd1c70222) · [下载](https://github.com/xiat1370-code/VibeMotion/releases/tag/v3.0.0-preview.5) · [安装与升级](../macos/README.md)

| 架构 | ZIP 结构和校验 | 原生客户端 |
| --- | --- | --- |
| Apple 芯片 | 通过 | 本次记录生成时尚未在对应架构完成原生验证。仅提供安装 ZIP |
| Intel | 通过 | 首轮客户端和媒体测试通过，弹出只读磁盘时遇到占用，完整复测结果以当前验收页为准 |

[第一轮 Intel 验证](https://github.com/xiat1370-code/VibeMotion/actions/runs/52782857458/job/163375976830)通过 41 项单元测试，启动窗口并确认 42 个组件、13 个 MCP 工具，以及 MOV、MP4、PNG 各 12 帧。首次验证在结束时遇到系统报告磁盘占用，整项任务失败。验证脚本现在只在系统报告占用时作有限重试，不强制弹出磁盘。已模拟验证 8 条退出路径。后续结果见[当前验收记录](https://github.com/xiat1370-code/VibeMotion/blob/main/docs/MAC-TEST.md)。

两个 ZIP 均核对了组件清单、授权、架构、依赖和链接。另用模拟环境各验证 5 个拒绝条件，包括非 Mac、芯片不符、系统过旧、缺少完整文件和校验失败。

**范围限制**　未使用 Apple Developer ID 签名或公证。自动化检查未覆盖个人 Mac 从浏览器下载后首次打开时的 Gatekeeper 交互、企业策略、所有系统版本、硬件加速表现或长期使用。请保持系统防护开启，核对来源和摘要。

---

## 历史记录 · macOS 预览版 3

记录日期 2026-12-30。构建主机为 Windows x64，Node.js 26.13.1、npm 11.20.0、Python 3.12、Electron 45.8.3。此处仅记录预览版 3 当时的跨平台打包情况，当前版本的结果见上表。

## 本机已验证

| 检查 | 结果 |
| --- | --- |
| 原生依赖 | 使用 npm 分别按 darwin-arm64、darwin-x64 安装生产依赖，两次各 112 个包。运行时的 esbuild 和 Rolldown 原生文件另按锁文件的 SHA-512 验证 |
| 桌面窗口 | 用 Windows 对应版本的 Electron 运行同一桌面主程序。独立窗口加载 42 个组件、挂载画布和预加载桥，网页端无 Node.js 全局权限。中文和空格目录可用。有一次测试子进程返回 1，未留下有效错误日志。再次联测和随后 9 次独立启动均通过，原因未确定 |
| 两份 ZIP | 两层压缩、启动脚本格式与执行位、文件清单、最低系统、原生架构、图标与可执行路径均检查。每包 16 个 Mach-O、14 个框架链接、42 个组件、54 个版本指纹和缩略图 |
| 安装中断保护 | 用 Git Bash 读取成品内的脚本，模拟系统版本和处理器应答。每种架构均验证非 Mac、芯片不符、系统低于 13、缺少内包和摘要不符这 5 种情况，全部在写入目标目录前停止。未模拟成功签名或系统放行 |
| 源码复建 | 在独立的源码目录按锁文件安装依赖，复用经过摘要校验的 Electron 和原生依赖归档，重新构建两个安装包。使用同一台 Windows 构建机，两包 SHA-256 分别与交付件一致 |
| 数据隔离 | 读写独立个人目录，保存、重开项目、拒绝越界、禁止覆盖。应用目录没有 local、reports、.cache 或 .tools |
| 接口和素材 | 取出实际安装包的工作台代码，用 Windows 版 Electron、esbuild 和 Rolldown 两个本机模块运行。CLI 与 13 个 MCP 工具的列表一致，可导出独立 3D 网页。离线练习页拾取出 4 个候选项 |
| 视频实测 | 同一份打包代码调用 Windows Chrome、FFmpeg 和 ffprobe。手绘划重点，320×180、24 fps、0.5 秒，三种格式各回读 12 帧。ProRes 4444 为 yuva444p12le，H.264 为 yuv420p，PNG 为 rgba。三档透明度校验读回 0、129、255 |
| 工具来源 | 下载核对两种芯片的 Chrome Headless Shell、FFmpeg 和 ffprobe。核查 Mach-O 头和最低系统，未在 Windows 上执行 Mac 二进制 |
| 异常 | 下载摘要不匹配、非 HTTPS、错误响应、已有目标、错误架构选择、重复写入与路径越界均有保护。首次三格式联测因测试客户端阻塞导致本地连接重置，改为异步后全部通过 |
| 工作台回归 | 参数、更改对比、草稿、项目包、导入和 Agent 实时授权通过。Finder 元数据不会改变预设指纹，未知文件仍被拒绝 |
| 自动测试 | npm test 36 项通过，0 项失败。硬链接和目录联接 2 项在本机 exFAT 卷不支持而跳过，模拟链接校验已通过 |

## 需要在 Mac 上完成

手动运行仓库 Actions 的 VibeMotion macOS，或使用 [本地构建命令](../macos/README.md)。工作流只有手动入口，尚未在本机运行。这些检查无法代替真实用户从浏览器下载后的 Gatekeeper、Finder 和 GPU 测试。

- [ ] 分别在 Apple 芯片和 Intel Mac 下载、核对校验值。系统解压后确认可双击 Install.command，错误架构和损坏包会停止，原有应用不动。
- [ ] 在干净的个人账户安装，确认不会要求管理员密码。核查签名、终端消息和桌面图标，验证未安装开发工具的情况。
- [ ] 从只读 DMG 拖到「应用程序」，推出映像再启动。测试 Dock、重复打开、最小化、恢复、退出、草稿恢复及 Retina 缩放。
- [ ] 无网启动和保存，按 ⌘S、⌘Z、⌘⇧Z 与空格。检查中文输入和字体回退。升级后个人库、项目和旧版本指纹保持可读。
- [ ] 在没有 Homebrew、已有 Homebrew、有 Chrome 及没有 Chrome 的环境各做一次工具检查。验证断网后可重试，无需变更安全策略。
- [ ] 核查导出、Finder 打开位置、网页拾取、3D 加速与带透明通道素材，分别在黑白背景上确认边缘。验证退出后 Agent 实时授权失效。
- [ ] 公开分发前决定工程许可，按需要完成 Apple Developer ID 签名、公证及真实下载测试。
