# VibeMotion 3.0 · Windows / macOS 本地动效工作台

用 42 个可编辑组件做片头、字幕、交互卡片和网页动效。改文字、调参数、叠加图层，再导出独立网页源码或带透明通道的视频。工作台在本机运行，打开内置组件无需联网或注册。

**源码公开，个人和商业作品均可免费使用。** 可以修改组件并随作品交付必要代码。请分享官方链接，未经授权不可单独转售或再分发软件、组件库、组件及源码。[查看使用范围](#免费使用范围)

## 下载桌面版

**[VibeMotion 3.0 预览版 5.1 · 全部下载](https://github.com/xiat1370-code/VibeMotion/releases/tag/v3.0.0-preview.5.1)**　无需登录或申请邀请。Mac 需要 macOS 13 或更新系统。请按电脑系统和芯片任选一份。手机可以查看介绍和转发链接，客户端需在电脑上打开。

| 电脑 | 下载 | 打开方法 |
| --- | --- | --- |
| Windows 10 / 11 x64 | [安装版 EXE](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-Windows-x64-Setup.exe) | 双击安装，选择新的可写目录 |
| Windows 10 / 11 x64 | [免安装 ZIP](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-Windows-x64-Portable.zip) | 完整解压后打开 `VibeMotion.exe` |
| Mac · Apple M 系列 | [DMG](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-arm64.dmg) | 打开后把 VibeMotion 拖到「应用程序」 |
| Mac · Apple M 系列 | [安装 ZIP](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-arm64.zip) | 完整解压后双击 `Install.command` |
| Mac · Intel 处理器 | [DMG](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-x64.dmg) | 打开后把 VibeMotion 拖到「应用程序」 |
| Mac · Intel 处理器 | [安装 ZIP](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-x64.zip) | 完整解压后双击 `Install.command` |

[核对全部安装包的 SHA-256](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/SHA256SUMS-ALL.txt) · [使用许可](./LICENSE) · [第三方声明](./docs/LICENSES.md)

Windows 版未签名。Mac 版未获 Apple Developer ID 签名或公证。请先备份作品，遵循设备安全提示。GitHub 的 **Code → Download ZIP** 和 **Source code** 提供开发用源码。

已在使用预览版 5 的用户无需重装。5.1 更正了桌面帮助中的分享说明，使用许可、42 个组件、编辑及导出功能保持不变。请把官方链接发给朋友，让每个人直接获取对应版本。

## 浏览组件与源码

**内置 [42 个可编辑组件](docs/CATALOG.md)**，分为文字 12 个、交互 10 个、光效 11 个、场景 9 个。左侧点「上新」可单独查看新加的 30 个。试试改写「手绘划重点」的文字、在「浮动图标栏」上移动指针，或调整「镜面扭结」的造型。点「全部组件」返回。

可以直接查看 [工作台](apps/studio)、[组件目录](packages/presets) 和 [Agent 接口](docs/AGENT.md)。开发者可克隆仓库，或下载 [预览版 5.1 的源码快照](https://github.com/xiat1370-code/VibeMotion/blob/main/VibeMotion-3.0.0-preview.5.1-GitHub-Source.zip) 及[配套校验值](https://github.com/xiat1370-code/VibeMotion/blob/main/VibeMotion-3.0.0-preview.5.1-GitHub-Source.zip.sha256)。解压到含有 `package.json` 的目录，按[源码工程](#源码工程)章节运行。

## 免费使用范围

- **可以**用在商业短片、接单项目、企业网站或应用里，也可以出售做好的作品。成品中可以包含集成的组件及交付所需的源代码。
- **未经另行授权不得**把软件、组件库、单独的组件或源码拿去转售、做镜像或重新打包分发。修改后或免费赠送也适用。
- 以上范围适用于本版自有内容。第三方依赖、字体和导入素材遵循各自许可。此前已合法取得的许可继续有效。

[完整许可](./LICENSE) · [使用示例、历史授权与第三方声明](./docs/LICENSES.md)

## 安装与更新

### macOS 13 及以上

在苹果菜单 → 关于本机查看「芯片」或「处理器」。M 系列选 Apple 芯片版，Intel 选 Intel 版。

选择 **DMG** 时，打开磁盘映像，把 VibeMotion 拖到「应用程序」后推出磁盘，再从「应用程序」启动。DMG 和安装 ZIP 任选其一。

选择 **安装 ZIP** 时，请完整解压，保留目录内的 `payload.zip` 原样。双击 `Install.command`，自检通过后会装到 `~/Applications/VibeMotion.app`。首次打开可以先选「稍后再说」试用。选择适合自己芯片的文件即可。

「VibeMotion → 检查导入与导出工具」会检测 Chrome、Edge、FFmpeg 和 ffprobe，可选择为缺失功能下载本机专用工具。菜单「打开数据目录」可访问作品，默认存放在 `~/Library/Application Support/VibeMotion/local`。

Mac 预览包未获 Apple 开发者签名或公证。核对来源及 SHA-256 后遵循设备安全提示。详见 [Mac 安装、升级与排错](macos/README.md) 和 [验证范围](docs/MAC-TEST.md)。GitHub 的 Code → Download ZIP 下载的是源码，安装器应从发布者提供的 Releases 附件中选择。

### Windows

1. 选一个版本。安装版双击以 Setup.exe 结尾的文件，免安装版把 Portable.zip 完整解压到一个新的、可写入的本地文件夹。
2. 打开 **VibeMotion.exe**。系统需要 Windows 10 或 11 x64、.NET Framework 4.8 和 Microsoft Edge WebView2。导入、注册验证及帧渲染还需 Edge 或 Chrome。无需登录，内置 Node 和视频工具。
3. 顶部问号中有「使用指南与内测清单」。应用目录的「使用说明.html」可单独打开。请先按下面的练习做一张玻璃卡。
4. 本次为未签名预览版。核实提供者和 SHA-256，遵循设备安全策略。若启动异常，运行「工具 / 内测自检.cmd」。如需反馈，先遮住私人信息，然后[提交问题](https://github.com/xiat1370-code/VibeMotion/issues)。

### 试一套四层落日片头

如果手头有旧版练习项目，可将 `Sunset.vibemotion` 拖进工作台，点「另存并打开」。拖到第 3 秒，选「图层 → 手绘划重点」，回到「参数」修改标题。第 6 秒换成「人物字幕条」修改地点。山景、跟随太阳的耀斑和两组文字都是可编辑的独立图层。源码版可运行 `npm run qa:catalog` 在 reports 目录生成这套练习工程。

### 先试液态玻璃

- 搜索「液态玻璃」，点卡片，加载折射试片。按空格暂停，改标题，再拖动折射位移。按住「按住对比」会在同一时刻显示参数原值，松开回到修改结果。
- 拉动画布和播放栏之间的横线，加高时间线。点右上角时长设置，4 秒改到 12 秒，保留原速循环会播放三遍。只在想改变节奏时选「等比变速」。
- 用组件旁的加号叠加图层。在不同时间点改带菱形的参数，可以做关键帧。在 Mac 上按 ⌘S，在 Windows 上按 Ctrl+S 保存。在个人库中复用请同时勾选「同时存入个人库」。
- 选择「导出」。PNG 序列与 ProRes 4444 MOV 可以保留透明区域。透明玻璃只保留高光、边缘和表面色，无法实时折射后期软件里换上的任意底片。要让折射跟随指定画面，请先加载底图再导出合成结果，或在网页运行时提供背景。MP4 有底色。

收到 Aurora.vibemotion 练习文件后，直接拖进工作台并选择「另存并打开」。在 1.25、5.25 和 9.25 秒会看到同一动作。修改文字、折射与圆角，或把原速循环改成其它时间模式，就能比较差异。

### 分享项目和迁移

- 「我的项目」里的项目分享只打包当前方案及其依赖。可以把 .vibemotion 文件拖到另一份工作台审核、另存和修改。第三方内容请先检查再分发许可。
- 从旧版迁移个人库，在旧工作台管理个人库并导出备份，在新工作台按提示恢复。仅保存在「我的项目」中的方案请另导出 JSON 并导入。依赖的自定义组件需先迁移。各个目录的数据互不混用。
- Windows 安装版和免安装版将用户数据保存在本份应用的 app/local 中，Mac 客户端使用上方的用户资料库。关闭前等导出完成。备份时退出并完整复制该目录，尤其是个人库、注册包和项目。请勿把工作台目录、安装包或免安装 ZIP 转发给别人。请把官方下载链接发给朋友，大家都可以从[官方发布页](https://github.com/xiat1370-code/VibeMotion/releases)免费获取。

## 录入更多动效

先试「练习素材 / 三点弹跳」或公开仓库 https://github.com/n3r4zzurr0/svg-spinners 。使用「导入组件」，选择想要的效果，确认映射、来源和许可后加入个人库。同款黑白尺寸会合并，仍可回到文件列表。网页链接可以试 https://tobiasahlin.com/spinkit/ 。复杂第三方脚本、依赖站点运行时或没有可转换参数的效果可能只适合保存参考。导入网页需要联网，站点调整、限流和网络策略都会影响结果。

## 源码工程

### 从 GitHub 在 Mac 上运行

使用 Node.js 22.13 以上及 npm，推荐 Node.js 24 LTS。使用与芯片匹配的版本，在仓库根目录执行以下命令。只运行编辑器无需 Python 和 Apple 开发者工具。

~~~sh
npm ci --include=dev --include=optional --ignore-scripts
npm run build
npm start -- --open
~~~

网页编辑器在本机运行。需要导入和视频功能时，执行 `npm run setup` 和 `npm run doctor`。开发数据位于工程的 `local/`，独立于安装版。不要复制另一台电脑上的 node_modules。

构建独立 Mac 客户端需 Python 3.11 以上。执行 `npm run desktop` 在 release 下生成当前芯片的 .app 与安装 ZIP，执行 `npm run release:mac` 生成 DMG。其他系统可执行 `npm run pack:mac -- --arch all` 构建两套 ZIP。[构建说明](macos/README.md) 包含实际测试命令。

### 从源码在 Windows 上运行

使用桌面版请直接下载上表中的 EXE 或免安装 ZIP。以下命令启动源码工作台。Windows 安装包的运行时归档单独管理，源码包中不含这份归档。

在本机新的可写目录解压源码。构建用 Windows x64、Python 3.11 或以上、Node.js 22.13 或以上及 npm、.NET Framework 4.8 的 x64 C# 编译器。首次安装依赖及准备 WebView2 SDK 使用网络，固定版本与校验值见 lockfile 和 windows/sdk.py。

~~~powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
~~~

Windows 视频工具可使用本机 PATH 或 VM_FFMPEG、VM_FFPROBE 指定的可执行文件。运行 `npm.cmd run setup` 时，私测包会从校验过的 Windows 归档提取工具，公开源码版会检测本机环境。运行 `npm.cmd run doctor` 自检。

开发服务默认仅监听 127.0.0.1，默认端口 4186。桌面版自动选择可用端口。来源不明的网页或组件先走导入审查流程，不要直接粘贴到运行目录。端口只绑定回环地址也不能替代本机账号的权限隔离。

### 开发与验收

~~~powershell
python -X utf8 tests/v3-run.py v3-time.mjs
python -X utf8 tests/v3-matrix.py editor import
~~~

独立测试会在 .cache 下建立隔离副本，使用项目内的视频工具。完整验收命令 npm.cmd run qa:v3 包含真实网络和多项逐帧导出，建议预留充足时间和磁盘空间。测试单份成品的方法见 [Windows 构建与验收](windows/README.md)。维护者在本机准备已核对摘要的 windows/runtime-pack.zip 后可运行 npm.cmd run desktop 或 npm.cmd run release。

- [Agent 操作、CLI 与 MCP](docs/AGENT.md)
- [组件协议与新增教程](docs/PROTOCOL.md)
- [透明素材说明](docs/ALPHA.md)
- [当前范围](PROJECT_STATE.md)
- [验收报告](TEST_REPORT.md)
