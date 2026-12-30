# 发布到 GitHub 前

建议在新的、空的目录内解压 `VibeMotion-3.0.0-preview.3-GitHub-Source.zip`，审核后把包含 package.json 的那一层作为仓库根目录。请保留 .github、.npmrc、.gitattributes 和 .gitignore 等隐藏文件。不要直接上传已经使用过的开发目录、客户端目录或整个 release 目录。

## 先决定授权范围

- 当前源码没有仓库级开源协议。原创组件仍标识为 LicenseRef-Project，现有文本只授权工程所有者。仅公开仓库不等于允许他人自由复用和修改。
- 项目所有者需要决定程序、原创组件、示例和图标的许可范围，核实来源后补齐根目录 LICENSE 和对应说明。如果改变已发布的预设文件内容，须保留旧版本并新建版本、更新清单与缩略图，再验证历史项目和独立源码输出。不要直接改写已有组件的版本指纹。
- 检查 [依赖和资源声明](LICENSES.md) 及第三方许可证。保留 Electron、Chromium、字体、Three.js、React 和其余依赖的许可。示例 Three Dots 已带原授权。工具下载由用户选择，公开源码包与 Mac 安装包不内置外部 FFmpeg、ffprobe 和 Chrome Headless Shell。单独再分发这些工具时另核对授权和源码提供条件。
- Mac 安装 ZIP 提供本机临时签名。若面向公开下载并希望减少系统拦截，需使用发布者自己的 Apple Developer ID、Hardened Runtime、合适的权限和公证票据，然后验证实际下载行为。当前脚本不请求证书、账号或付费服务。

## 分开存放

| 内容 | 位置 |
| --- | --- |
| 公开候选源码 | 源码 ZIP 内层目录，含组件源文件、应用、测试、锁文件和构建说明 |
| Mac 安装包 | GitHub Release 的独立附件，保留完整 ZIP 和对应的 .sha256，按 arm64、x64 标识 |
| 真实 Mac 构建的 DMG | 对应芯片的 Release 附件，只有完成实机测试后才标记支持 |
| Windows 私测包 | 单独审查后再分发，公开源码不包含 windows/runtime-pack.zip。没有这份私测资源仍可使用源码工作台和构建 Mac 版 |
| 个人资产 | 本机，不加入仓库。包括 local、.cache、.tools、浏览器缓存、个人项目、账号凭据、视频和日志 |

## 可复现检查

1. 在原始项目运行 `npm run pack:source -- --audit`。白名单检查包括常见凭据、私有路径、异常文件和样例 ZIP。仍需人工审核许可及最终提交。
2. 在全新的源码目录执行 `npm ci --ignore-scripts --include=dev --include=optional`、`npm run build`、`npm test`、`node scripts/notices.mjs`。检查启动、保存、导入和导出。
3. 若使用 GitHub Actions，先核对账号免费额度与托管策略。在默认分支的 Actions → VibeMotion macOS → Run workflow 手动发起。流程使用 macos-15 与 macos-15-intel，分别构建 ZIP 与 DMG、挂载只读 DMG、试运行窗口、测试 CLI、MCP、拾取及三种媒体导出。没有提交触发器、定时器、仓库写入或自动发布。产物保留七天。GitHub 返回的外层 artifact 压缩包需先解开，只把内层安装 ZIP、DMG 和校验文件交给测试者。
4. 建议从真实下载环境复验 Gatekeeper、安装、退出与更新，见 [Mac 验收记录](MAC-TEST.md)。手动跑过工作流不代表完成了 Apple 公证。
5. 确定授权及版本后更新文档与版本号，重新构建，提供和最终文件一致的 SHA-256。若公开项目名或应用标识改变，先验证个人数据目录、旧版迁移和 Agent 路径。
