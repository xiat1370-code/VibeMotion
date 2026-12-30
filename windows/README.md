# Windows 成品构建与演练

在源码目录使用 64 位 Windows、Python 3.11 以上、npm、符合 package.json 要求的 Node 和 .NET Framework 4.8 版 C# 编译器。需装系统 WebView2，验证机同时需要 Edge 和 Chrome。先在项目根目录执行以下命令。

~~~powershell
npm.cmd ci
python -X utf8 windows/tools.py
npm.cmd run build
npm.cmd test
python -X utf8 windows/release.py
~~~

第一次构建从微软 NuGet 获取指定版本 WebView2 SDK，核对 SHA-256 后保存在项目 .cache 目录内。windows/runtime-pack.zip 为桌面版预先审核的运行依赖及示例数据，windows/stage.py 只从中选取白名单条目，使用文件前先核对固定摘要。windows/tools.py 可以从同一归档准备开发时用的 FFmpeg 和 ffprobe，遇到不同版本的本地工具会停止。

## 只在隔离目录测试

维护者更新内置库后运行 `node scripts/catalog.mjs --check` 和 `npm.cmd run qa:catalog`。运行 `node scripts/arrivals-preview.mjs --stills` 可核对本期的 5 页效果图，去掉 `--stills` 会在 reports/catalog-42 下输出静音 MP4。默认拒绝覆盖已有视频。若工程根目录已有 VibeMotion 文件夹，验证后整理的免安装副本放在对应版本的 release 目录下，现有目录保持原样。

release.py 默认产生一个新目录 .cache/installer-qa-随机标识。将下面的变量换成上一步最后输出路径的末级目录名，不要包含 .cache。不要拿自己的安装目录尝试演练。

~~~powershell
$q = 'installer-qa-随机标识'
python -X utf8 windows/rehearse.py $q install installed-native warm-native single-instance
node windows/verify.mjs $q installed
python -X utf8 windows/rehearse.py $q remove portable portable-native
node windows/verify.mjs $q portable
python -X utf8 tests/v3-run.py v3-starter.mjs
~~~

- install 读取同一份安装程序的内嵌 ZIP，模拟安装到中文和空格路径。桌面、开始菜单使用测试目录。程序检查已安装文件和原 ZIP 的每个字节、验证重复安装被拒。
- installed-native、warm-native 与 portable-native 使用实际 WinForms 窗口和 WebView2。检查桌面画布、可见缩略图、WebGL2、最小化挂起和恢复。短窗口采样进程组的私有内存与累计 CPU 时间。采样结果仅供本机参考。
- verify.mjs 切换到仅有系统命令的 PATH，使用安装包中的 Node、CLI 和 MCP。安装版用 Edge 测，免安装版用 Chrome 测。验证项目、实时 Agent、离线源码、队列、三种输出、取消重试、重启和自检，自动阻断工作台对外部站点的访问。三方样品不在此处代为授权。
- remove 仅能在安装演练的目录内执行。先确认应用测试通过，再增加一个用户文件、修改一份测试说明并运行模拟卸载。核对快捷方式消失、既有测试项目与导出报告保留。
- 测试会在隔离应用内生成配置、数据和渲染结果。分享只能使用构建后的原始 Setup.exe 和 Portable.zip。不要重新压缩验收目录。
- 完整测试后执行 python -X utf8 windows/publish.py $q 整理发行物，已有路径会拒绝覆盖。这个步骤只在本机生成文件，不会上传。无签名、注册表写入或自动更新。

## 依赖与许可

ZIP 中的 app/licenses 和 app/docs/third-party 保存桌面运行库、开源代码和字体的许可证。内置媒体工具的对应源代码、许可证和构建说明在 app/licenses/media 中。运行时打包与业务源码相互独立，更新依赖时需要单独审查许可证、固定摘要和重新验证。使用 SDK 和 WebView2 运行时须遵循微软相关条款。
