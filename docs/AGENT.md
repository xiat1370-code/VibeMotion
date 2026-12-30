# VibeMotion 3.0 · 本地 CLI 与 MCP

普通使用只需双击 VibeMotion.exe。Agent 是可选功能。无需填写云端密钥。所有工具都使用本机这份应用里的组件和导出队列。外部 Agent 自己的联网方式、权限和费用由对应软件管理。

## 先找到正确的目录

- Windows 成品在 VibeMotion.exe 旁边的 app 目录中打开 PowerShell。内置了 Node 和命令行，不需要安装 npm。各份应用的数据彼此独立。
- 开发版在装好依赖的源码根目录执行命令。运行时的 app 目录与开发版根目录不要混用。
- 生成设置文件请双击「工具 / 生成 Agent 配置.cmd」。在新建的 Agent 文件夹中查看 mcp.json 和 codex.toml，按你使用的客户端配置文档，将 vibemotion 一项合并到自己的设置。脚本只生成本地示例，不改客户端设置。移动应用后重新生成。
- Windows 包的 MCP 启动程序是 app/runtime/node.exe，参数为 app/boot.mjs 的完整路径和 mcp，工作目录为 app。开发版在源码目录用 node packages/mcp-server/index.mjs 启动。传输方式是 stdio。

## Mac 客户端

在应用左上角的 VibeMotion 菜单选择「复制 MCP 配置」。这会生成当前应用位置的 JSON，可将对应项目合并进支持标准输入输出的客户端。没有写入任何外部软件的设置。若移动应用或从备份切回，请重新复制。

~~~sh
VM="$HOME/Applications/VibeMotion.app/Contents/Resources/app/macos/vibemotion"
"$VM" list
"$VM" search "上新"
"$VM" info text.marker-swipe
"$VM" export text.marker-swipe --out my-marker
"$VM" doctor
~~~

从 DMG 拖到系统应用目录后请把路径前缀改为 `/Applications`。MCP 使用同一条绝对路径作为 command，参数为 `["mcp"]`。CLI、Agent 与桌面版共用 `~/Library/Application Support/VibeMotion/local`。在源码开发目录运行 `node packages/cli/index.mjs list` 和 `node packages/mcp-server/index.mjs` 使用开发目录的独立数据。

## 试用 Windows CLI

在上面的目录运行。每条命令输出 JSON。以下导出命令会在 local/exports 新建目录，换一个未使用的名称可以再次执行。

~~~powershell
.\vibemotion.cmd list
.\vibemotion.cmd search "上新" --limit 100
.\vibemotion.cmd info scene.chrome-knot@1.0.2
.\vibemotion.cmd search "玻璃"
.\vibemotion.cmd info ui.liquid-glass-card@1.1.2
.\vibemotion.cmd export text.glyph-reveal@1.1.2 --out my-reveal
.\vibemotion.cmd render fx.energy-beam@1.1.2 --format prores4444 --width 1280 --height 720 --fps 30 --duration 6 --loops 1 --out beam-six
.\vibemotion.cmd jobs
~~~

可以把「上新」作为搜索词。MCP 调用 `search_presets` 时传 `{"query":"上新","limit":100}`，可查看本期的 30 个新内置组件。上新属于版本推荐清单，引用具体效果时请保存 ID 与版本。

所有人均可免费使用，包括个人作品、客户项目和商业作品。可以修改组件并随作品交付必要代码。未经另行授权，不得单独转售或再分发软件、组件库、组件或源码，修改版也适用。第三方依赖和导入素材遵循各自的许可。导出源码包的使用条款位于 licenses/VibeMotion.txt。查看清单时请核对 license。内置新版的标记为 LicenseRef-VibeMotion-Free-Use-1.0。

render 也可传 local/projects 中的方案文件名。用 --range 1,2.5 导出指定秒数区间，用 --layer 加图层 uid 只导出单层。--async 提交后立即返回任务编号，可再用 status、cancel 和 retry。默认按原速延展，时长策略见使用说明。透明 MOV 和 PNG 需要本机能启动 Edge 或 Chrome 进行离线取帧。

## 让 Agent 操作已打开的工作台

1. 在桌面顶部点击插头图标「Agent 实时控制」，读完说明后选择「开启本次会话」。只给自己信任的本机程序开启。
2. 关闭弹窗，离开输入框，保持窗口可见。下例读取选中层、改字、定位和预览。先手动选中液态玻璃。
3. 返回同一面板查看最近的操作，点击「停止本次控制」即可断开。关掉窗口或刷新后需要重新开启。该开关只控制实时画布，不会禁用独立的 CLI、MCP 工具。

~~~powershell
$s = .\vibemotion.cmd studio | ConvertFrom-Json
$s.selected
$s.params
$s = .\vibemotion.cmd apply seek --revision $s.revision --time 1.25 | ConvertFrom-Json
.\vibemotion.cmd apply play --revision $s.revision
~~~

改字示例在命令提示符 cmd.exe 中运行。先用 studio 获取最新 revision，再替换 REVISION。不同 PowerShell 版本处理嵌套引号的方式不同，建议通过 MCP 传对象参数。

~~~cmd
vibemotion.cmd studio
vibemotion.cmd apply set --revision REVISION --params "{\"text\":\"Prism\",\"refract\":80}"
~~~

MCP 先调用 get_studio_state，再以刚返回的 revision 调用 update_studio。每次成功都会返回新状态。遇到版本过期、超时或冲突时先读取状态并确认用户意图，不要自动覆盖本地编辑。带关键帧的字段应先使用 seek 暂停并定位到图层内。已锁定的图层不能直接改参。

| action | 其他字段 | 操作 |
|---|---|---|
| set | params | 修改选中层的公开参数，已有轨道时在当前位置写关键帧 |
| add | id、version、可选 params | 添加已注册的指定版本，最多 16 层 |
| select | layer_uid | 选中现有图层 |
| seek | time | 按秒定位并暂停 |
| play、pause | 无 | 开始或暂停 |
| undo、redo | 无 | 撤销或重做 |

实时读取包含项目名称、当前时间、选中层参数和图层摘要，文字也会被读取。不包含原图、模型二进制、文件目录或编辑历史。此功能不接受任意脚本和路径，也不会自动保存到现有项目文件。正常草稿保护仍生效。

## 共 13 个 MCP 工具

| 用途 | 工具 |
|---|---|
| 组件检索和说明 | list_presets、search_presets、get_preset |
| 单独源码 | export_preset |
| 组件审核与注册 | validate_preset、register_preset |
| 离线渲染与队列 | render_preset、get_render_status、cancel_render、retry_render、list_renders |
| 已授权的画布 | get_studio_state、update_studio |

网页拾取或批量导入后，使用实际登记的 id 与 version。仅存参考的来源无法渲染。手工协议包需要放在 local/inbox 的独立目录中，先静态检查并审查全部源码，再明确提交返回的 SHA-256。不要用未经审阅的包或安装脚本测试。工作台生成的分享包仅支持可复核的组件模板。

## 常见问题

- 未授权时只影响实时控制，检索组件、独立源码与离线队列仍可使用。
- 如果找不到组件或读到空库，检查 Agent 配置中的路径是不是正在运行的那一份。
- 需要调试时先运行「工具 / 内测自检.cmd」。报告留在本机，发给别人之前请检查文件内容。
