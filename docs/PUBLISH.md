# 维护者发布清单

从干净的源码目录构建。保留 .github、.npmrc、.gitattributes 和 .gitignore 等隐藏文件。发布前确认所有提交都使用 GitHub 的隐私邮箱。只上传经过核验的成品及其校验值，避开开发目录、个人作品、访问凭据和已用过的客户端。

## 授权范围

- 工作台自有代码与内置原创组件按[免费使用许可](../LICENSE)提供，发布权限由权利人保留。未经授权不要另行发布独立软件包、组件库或源码。第三方资源和导入内容各自保留原许可。
- 历史组件通过内容哈希绑定。要修改已有组件文件，应保留旧版本，注册新版本，生成缩略图，并重新检查历史项目及独立源码。

- 检查 [依赖和资源声明](LICENSES.md) 及第三方许可证。保留 Electron、Chromium、字体、Three.js、React 和其余依赖的许可。示例 Three Dots 已带原授权。工具下载由用户选择，公开源码包与 Mac 安装包不内置外部 FFmpeg、ffprobe 和 Chrome Headless Shell。单独再分发这些工具时另核对授权和源码提供条件。
- Mac 安装 ZIP 提供本机临时签名。若面向公开下载并希望减少系统拦截，需使用发布者自己的 Apple Developer ID、Hardened Runtime、合适的权限和公证票据，然后验证实际下载行为。当前脚本不请求证书、账号或付费服务。

## 分开存放

| 内容 | 位置 |
| --- | --- |
| 公开候选源码 | 源码 ZIP 内层目录，含组件源文件、应用、测试、锁文件和构建说明 |
| Mac 安装包 | GitHub Release 的独立附件，保留完整 ZIP 和对应的 .sha256，按 arm64、x64 标识 |
| 真实 Mac 构建的 DMG | 对应芯片的 Release 附件，只有完成实机测试后才标记支持 |
| Windows 安装版与免安装版 | 经过安装、卸载及运行时检查后分别作为 Release 附件。公开源码不包含 windows/runtime-pack.zip。没有这份私测资源仍可使用源码工作台和构建 Mac 版 |
| 个人资产 | 本机，不加入仓库。包括 local、.cache、.tools、浏览器缓存、个人项目、账号凭据、视频和日志 |

## 可复现检查

1. 在原始项目运行 `npm run pack:source -- --audit`。白名单检查包括常见凭据、私有路径、异常文件和样例 ZIP。仍需人工审核许可及最终提交。
2. 在全新的源码目录执行 `npm ci --ignore-scripts --include=dev --include=optional`、`npm run build`、`npm test`、`node scripts/notices.mjs`。检查启动、保存、导入和导出。
3. 若使用 GitHub Actions，先核对账号免费额度与托管策略。在默认分支的 Actions → VibeMotion macOS → Run workflow 手动发起。流程使用 macos-15 与 macos-15-intel，分别构建 ZIP 与 DMG、挂载只读 DMG、试运行窗口、测试 CLI、MCP、拾取及三种媒体导出。没有提交触发器、定时器、仓库写入或自动发布。产物保留七天。GitHub 返回的外层 artifact 压缩包需先解开，由发布者校验内层 ZIP、DMG 和摘要后上传官方发布页。请测试者分享官方链接，不要转发安装包。
4. 建议从真实下载环境复验 Gatekeeper、安装、退出与更新，见 [Mac 验收记录](MAC-TEST.md)。手动跑过工作流不代表完成了 Apple 公证。
5. 每次发布先核对授权及版本，再更新文档与版本号，重新构建，提供和最终文件一致的 SHA-256。若公开项目名或应用标识改变，先验证个人数据目录、旧版迁移和 Agent 路径。
