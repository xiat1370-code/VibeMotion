# 在 Mac 上安装 VibeMotion

适用 macOS 13 及以上。当前版本为 3.0.0-preview.5.1，采用本地签名，尚未获得 Apple Developer ID 签名和公证。Windows 的 EXE 和 Portable.zip 不能在 Mac 上安装。

## 如何选文件

在屏幕左上角点  → 关于本机。

| 关于本机显示 | 对应安装文件 |
| --- | --- |
| 芯片为 Apple M 系列 | [arm64 DMG](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-arm64.dmg) 或 [arm64 ZIP](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-arm64.zip) |
| 处理器为 Intel | [x64 DMG](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-x64.dmg) 或 [x64 ZIP](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/VibeMotion-3.0.0-preview.5.1-macOS-x64.zip) |

从[官方下载页](https://github.com/xiat1370-code/VibeMotion/releases/tag/v3.0.0-preview.5.1)按芯片选择一个文件。核对 [完整 SHA-256 校验表](https://github.com/xiat1370-code/VibeMotion/releases/download/v3.0.0-preview.5.1/SHA256SUMS-ALL.txt)。GitHub 的 Code → Download ZIP 提供开发用源码。

### 安装 ZIP

1. 在终端进入下载目录，运行 `shasum -a 256 VibeMotion-3.0.0-preview.5.1-macOS-arm64.zip`。Intel 将 arm64 改为 x64。将输出的摘要与上方官方校验表中同名文件逐位核对，校验不符请停止安装。
2. 双击外层 ZIP。进入解压目录，保留 `Install.command`、`payload.zip` 和 README.txt 在一起。不要再解开内部压缩包。
3. 双击 **Install.command**。终端会显示芯片检查、文件校验、组装应用、本地签名和启动自检的进度。自检通过后安装到 `~/Applications/VibeMotion.app` 并尝试打开。没有管理员权限也可以使用。预留约 2 GB 可用空间，导出素材所需空间另计。
4. 工作台会显示 42 个组件。可先选择「稍后再说」，点「手绘划重点」修改文字，按空格播放，按 ⌘S 保存。关闭前会尝试保存草稿。

### DMG

如果发布页提供对应芯片的 DMG，核对 SHA-256 后打开，将 VibeMotion 拖入「应用程序」。推出磁盘映像，再从「应用程序」打开。DMG 和 ZIP 对应的客户端共用同一份用户数据。建议只保留一个活动安装位置。

### macOS 的安全提示

先确认来源和校验值。此版本由本机或构建机进行临时签名，Windows 上无法直接完成 Apple 的身份签名和公证。遇到「无法验证开发者」时，如果设备策略允许且确定来源可信，可按 [Apple 关于打开 Mac App 的说明](https://support.apple.com/zh-cn/102445)，在「系统设置 → 隐私与安全性」中单独确认该文件。若提示文件损坏、检测到恶意软件或校验失败，请停止安装。受管理的 Mac 请联系管理员。

保持 Gatekeeper、隔离标记和系统完整性保护开启。安装器不需要管理员密码。签名检查未通过时不替换旧应用。若安装脚本执行权限丢失，请在本机 APFS 卷用系统归档工具重新解压原始 ZIP。

## 导入和视频导出

工作台、保存、内置预设、CLI、MCP 和独立源码导出可离线使用。点菜单栏的 **VibeMotion → 检查导入与导出工具**。也可点工作台问号里的同名按钮。

| 功能 | 所需工具 |
| --- | --- |
| 网页拾取、组件注册和逐帧渲染 | Chrome、Edge、Chromium、Brave 或专用无界面渲染浏览器 |
| MOV、MP4 和 PNG 序列导出与回读 | 上述浏览器和 FFmpeg、ffprobe |

检查优先复用本机工具。Finder 启动时也会查找系统和个人「应用程序」目录、Apple 芯片的 /opt/homebrew/bin 及 Intel 的 /usr/local/bin。若工具缺失，可选择「下载缺失项」。浏览器来自 Chrome for Testing，视频工具来自 GitHub 上的 ffmpeg-static。确认后按芯片下载并校验，首次最多约 170 MB，安装到个人数据目录下的 .tools。不会上传项目。

网络受限时可使用已有 Chrome 和本机 FFmpeg。已经使用 Homebrew 的用户可自行运行 `brew install ffmpeg`。编码需支持 prores_ks、yuva444p10le、alpha_bits、prores_metadata、libx264 和 png。源码开发时可给 VM_BROWSER、VM_FFMPEG 和 VM_FFPROBE 指定可执行文件绝对路径。浏览器应指向 .app 内的实际可执行文件。打开“终端”并按自己的安装位置运行以下自检。

~~~sh
"$HOME/Applications/VibeMotion.app/Contents/Resources/app/macos/vibemotion" doctor
~~~

DMG 安装到系统「应用程序」后将 `$HOME/Applications` 换为 `/Applications`。自检会运行浏览器、编码三帧带 Alpha 的 ProRes 并读回。报告包含本机路径，请在对外分享前检查。若渲染器提示 WebGL 2 不可用，先试 Canvas 2D 组件，部分 3D 组件仍需要 WebGL 2。

## 数据、升级和卸载

- 菜单栏选择「VibeMotion → 打开数据目录」，或在 Finder 按 ⌘⇧G 前往 `~/Library/Application Support/VibeMotion/local`。其中 exports 是导出结果，projects 是方案，注册组件、草稿和个人库也保存在 local 下。
- 升级前等待渲染完成，退出工作台和 Agent，先备份整个 local。重复安装到个人应用目录时，安装器会要求确认，自动以时间戳备份同位置的旧版应用。新旧版本不要同时运行。需要回退时只替换应用，避免覆盖数据。
- 从 Windows 搬迁时使用「个人库 → 备份」和「我的项目 → 分享项目包」。在 Mac 恢复个人库，再拖入 .vibemotion。Windows 的路径、渲染队列、浏览器缓存和命令文件不适合跨系统复制。
- 移动应用后，在 VibeMotion 菜单重新复制 MCP 配置。CLI 和实时授权说明见 [Agent 指南](../docs/AGENT.md)。
- 卸载时只将 VibeMotion.app 移至废纸篓。若确认不再使用，可在备份后自行清理用户资料库中的 VibeMotion 目录。删除它会一并删除作品和导出。

## 从代码运行和构建

开发版与已安装客户端的数据库互相独立。源码开发需要 Node.js 22.13 或更新版本和 npm，推荐 24 LTS。在完整源码目录执行。若从其他芯片的 Mac 迁移，不要复制 node_modules。

~~~sh
node -p "process.platform + ' ' + process.arch"
npm ci --ignore-scripts --include=dev --include=optional
npm run build
npm start -- --open
~~~

本机编辑器仅监听 127.0.0.1。终端保持打开，按 Control+C 停止。端口冲突可用 `VM_PORT=0 npm start -- --open`。开发版需要网页拾取或视频编码时，在项目内运行 `npm run setup` 和 `npm run doctor`，此时工具只写入源码目录的 .tools。遇到 `@rolldown/binding-darwin`、`esbuild` 或 TypeScript 平台依赖缺失，请核对上方输出是 darwin arm64 或 darwin x64，再在该架构重新执行 npm ci 命令。

生成客户端还需 Python 3.11 以上。运行时已锁定 Electron 45.8.3，依赖按 package-lock.json 和 SHA-256 / SHA-512 校验。图标已随源码收录。维护者更新原始 SVG 后可运行 `node macos/icon.mjs` 重新生成 ICNS。

| 命令 | 结果 |
| --- | --- |
| `npm run desktop` | 在 Mac 上组装同架构 .app 和安装 ZIP，使用临时资料目录打开窗口自检 |
| `npm run release:mac` | 在 Mac 上构建同架构 ZIP 和 DMG，验证镜像 |
| `npm run pack:mac -- --arch all` | 在 Windows 或 Mac 上生成两份安装 ZIP，不调用 macOS 工具 |
| `npm run qa:mac -- --arch all` | 重读两份 ZIP，校验外包、内包、CPU、执行权限、链接、应用信息和组件指纹 |
| `npm run qa:mac -- --media --dmg 路径.dmg` | 在对应的 Mac 上只读挂载、启动、验证 CLI、MCP、拾取器及三种导出。先运行 setup 和 doctor |
| `npm run pack:source` | 导出供审核的 GitHub 源码包，不含已使用的客户端或本机运行时 |

产物默认写到 `release/3.0.0-preview.5.1/`。脚本拒绝覆盖内容不同的同名成品，可用 `--out` 指定工程内新的输出目录。只有本机签名，不会请求 Apple 账号、创建发布或上传到 GitHub。实测边界见 [测试记录](../docs/MAC-TEST.md)。
