# 组件协议与新增教程

协议版本 `1`。一个目录对应一个 `id@version`。工作台展示每个 ID 当前的最高版本，方案和变体按精确版本读取。不要直接改 `packages/presets` 中已锁定的六文件，内置版本由 `packages/registry/builtin.json` 校验。

## 先试一个新组件

[环行光点示例](../examples/fx.orbit-dot/README.md) 是一套完整的教学包，未计入 [内置组件图鉴](CATALOG.md)。先在根目录执行下列命令。首次执行 `list` 会建立缺少的本地子目录。

```powershell
node packages/cli/index.mjs list
$target = 'local/inbox/fx.orbit-dot'
if (Test-Path -LiteralPath $target) { throw '请选择新的待审目录名' }
Copy-Item -LiteralPath 'examples/fx.orbit-dot' -Destination $target -Recurse
$check = node packages/cli/index.mjs validate $target | ConvertFrom-Json
$check | Select-Object key, status, executed, sha256
Get-ChildItem -LiteralPath $target -File
Get-Content -Encoding utf8 -LiteralPath "$target/index.mjs", "$target/manifest.json", "$target/example.json", "$target/test.json", "$target/README.md", "$target/LICENSE.txt"
```

确认来源、许可、代码与 SHA-256 后，在同一个 PowerShell 窗口手动执行下段。注册这个演示包后，未添加过其他组件的库会从 42 项增至 43 项。若只想研究格式，停在校验阶段即可。

```powershell
if ($check.status -ne 'validated') { throw '静态校验未通过' }
node packages/cli/index.mjs register $target --approve-sha256 $check.sha256
node packages/cli/index.mjs info fx.orbit-dot@1.0.0
node packages/cli/index.mjs export fx.orbit-dot@1.0.0 --out orbit-dot-demo
```

工作台在重新聚焦或定时检查后提示组件更新。点「同步新组件」加载新版本，当前画布仍然保留。用「环行光点」检索，打开 `local/exports/orbit-dot-demo/index.html` 检查独立样例。注册无需改首页或渲染器。演示注册只写入当前副本的本地注册表。

维护者可在核验原创来源、独立示例和所有输出后，用 `scripts/pin.mjs` 显式登记内置版本。封面路径为 `packages/thumbnails/<组件摘要>.png`。本期推荐清单在 `packages/registry/arrivals.mjs` 中按确切版本列出，只控制「上新」与检索，不能授权或注册组件。修改内置库后运行 `node scripts/catalog.mjs`、`npm run build` 和 `npm run qa:catalog`。旧版本的六个文件保持原样。

本版内置组件及开发示例在清单中标为 LicenseRef-VibeMotion-Free-Use-1.0。请阅读[免费使用许可](../LICENSE)。历史版 LicenseRef-Project 标记用于兼容旧项目。导入组件请保留原权利信息。

## 目录约定

| 文件 | 用途 |
|---|---|
| `manifest.json` | 机器可读元数据，见[示例](../examples/fx.orbit-dot/manifest.json) |
| `index.mjs` | 浏览器 ES 模块，默认导出组件工厂 |
| `README.md` | 动作、调参、示例、输入和降级说明 |
| `example.json` | 与 `exampleParams` 完全相同的参数增量，键的顺序也保持相同 |
| `test.json` | 固定采样时间和能改变画面的参数增量 |
| `LICENSE.txt` | 使用条件与来源 |

协议 1 只接收这六个非空普通文件，UTF-8 无 BOM，每个不超过 512 KiB，不接受子目录、额外脚本和链接。采用稳定换行，内容发生变化时需增加版本。缩略图由审核后的组件生成。模型和图片由方案内嵌。协议扩展前请勿把第三方文件放入组件目录。

### 清单

以 [schema.mjs](../packages/registry/schema.mjs) 的严格校验为准。最直接的建包办法是复制教学包到一个新待审目录，保持字段结构并逐项更新内容。

- `protocol` 为 1。`id` 以 `text.`、`ui.`、`fx.` 或 `scene.` 开头，后段为小写英文开头的短横线分词，长度上限 72。`category` 与前缀一致。`version` 使用无前导零的三段正式版本，如 `1.1.0`，每段最多五位。提供 `name`、`description`。
- `tags` 必填 `usage/style/trigger/stack/keywords` 五组非空标签，关键词建议中英文同列。`tags.trigger` 与 `supportedTriggers` 顺序相同，可选 `time/hover/click/scroll`。样式与用途来自清单，检索不调用模型。
- `renderer` 可选 `canvas2d/webgl2/three`，`entry` 和 `preview.entry` 为 `index.mjs`。无依赖时使用空对象。GPU 包须声明 `"three": "0.188.0"`。允许的静态导入仅 `three` 与 `three/addons/geometries/RoundedBoxGeometry.js`。禁止自带安装脚本、任意路径导入与动态执行。
- `license` 从 MIT、Apache-2.0、ISC、BSD-3-Clause、LicenseRef-Project、LicenseRef-VibeMotion-Free-Use-1.0 中选择与权利相符的一项。列出 `assets/fonts/compatibility/limitations`。需要用户图像或模型时声明 `inputs`，使用 `backdrop` 或 `model`。`requiresBackdrop` 为真时必须声明底图输入并说明透明限制。
- `seed` 为 0 至 4294967295。`defaultDuration` 为 0.1 至 300 秒，`fps` 可选 24、25、30、50、60。`preview.time` 从 0 开始且小于默认时长，`background` 为六位十六进制颜色，`zoom` 为 0.4 至 2。`supportsAlpha` 和 `supportsOfflineRender` 根据真实能力填写。
- `sourceExportFiles` 列出所有六文件，`tests` 为 `["test.json"]`。`test.json` 给出 2–10 个帧时间且至少两个不同。`change` 至少有一项不同于默认值，回放时必须产生可见变化。
- `parameterSchema` 允许 1–40 项。每个字段声明 `type/label/group/default/unit/animatable`。可用 `number`、`color`、`text`、`select`、`boolean`。数值声明 `min/max/step`，颜色为 `#RRGGBB`，文本声明 `maxLength` 与可选 `allowEmpty`，选择项是 `{value,label}` 数组。公共 `speed` 必须为正值。`animatable` 为真的数值和颜色可用菱形添加关键帧。

## 编写确定性的动效

工厂每个可见图层实例调用一次。每次 `draw` 时从绝对时间和种子重建画面，可缓存不会随时间变化的数据。不要依赖前一帧、全局 DOM、外部 URL、用户登录态、系统时间、`Math.random()` 或自行调度帧循环。

```js
export default function orbit({tau}) {
  return {
    draw({ctx, p, u}) {
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(Math.cos(tau*u)*p.radius, Math.sin(tau*u)*p.radius*.64, p.size, 0, tau)
      ctx.fill()
    }
  }
}
```

- 绘制以居中的 1280×720 区域为设计坐标，按短边适配。合成器先设置层位置、缩放、不透明度，层内如需多次变换请配对 `save/restore`。不要清空共用画布。离屏缓存可通过 `services.canvas` 建立。
- 帧对象含 `ctx,p,t,u,duration,pointer,seed,width,height,unit,layer,scene`。`t` 为播放器传入的局部秒数，`u` 为归一化相位。存在裁切、循环、往返、速度关键帧或延迟时，二者由统一的源时间映射计算。`pointer` 见下一节。`seeded(seed)` 返回稳定随机序列，字体使用 `face/fit/fonts`，可参考 [math.mjs](../packages/renderer/math.mjs)。
- 可选 `prepare(layer, assets)` 可返回 Promise，加载完成后才提交场景。`dispose()` 释放缓存、纹理、几何体、材质和自己绑定的事件。GPU 使用 `acquireGPU(T, shared)` 或 `shaderPass` 共用当前播放器的一个 WebGL 2 上下文，并在卸载时归还。切换失败时新实例会被回收。无 mipmap 且缩小、放大过滤一致的单级画布纹理使用经典 `texture2D` 采样入口时，在公共 ShaderPass 中显式取第 0 级，避免折射边界的隐式导数问题。
- 对外入口为 `await VibeMotion.mount(canvas, project, options)`。播放器提供 `setProject` 和 `setParams(params, uid)` 两个异步操作，以及 `play/pause/setTime/renderFrame/resize/dispose`。`setTime` 与 `renderFrame` 均按秒定位，后者用于离线执行。`bindInteractions` 返回解绑函数。卸载先解绑，再调用 `dispose`。
- 交互按钮成功触发时，监听画布的 `vibemotion:activate` 事件，从 `event.detail.uid` 取得图层。网页端的具体业务由调用方接入。

## 方案与触发脚本

[Prism 组合](../samples/V2/Prism/Prism.json) 引用内置和网页导入的组件，可从 [配套备份](../samples/V2/Prism/VibeMotion-Prism-library.json) 恢复。`schemaVersion: 1` 使用 `canvasSize`、`timeline`、`backgroundMode`、`backgroundColor`、`assets` 和 1–16 个 `layers`。数组从底至顶。每层保存 `uid/id/version/params/seed/position/scale/opacity/start/end/visible/triggerCurve`。位置是相对画布中心的宽高百分数，范围 ±150，缩放 0.05–5，透明度 0–1。起止时间单位是秒，按左闭右开判定，结束预览可停在整段末端。`schemaVersion: 0` 的扁平尺寸和时间会迁入 v1，缺少的显隐与曲线采用默认值。未知版本报错，原文件保持不变。

`triggerCurve` 可取 `sweep`、`click`、`scroll`、`still` 或 2–200 个关键点。示例为一次从左到右带点击的动作。

```json
[
  {"t":0,"x":-0.8,"y":0,"press":0,"scroll":0},
  {"t":0.5,"x":0,"y":-0.2,"press":1,"scroll":0.5},
  {"t":1,"x":0.8,"y":0,"press":0,"scroll":1}
]
```

时间相位从 0 严格增加至 1。位置 `x/y` 在 -1 至 1 之间，`press/scroll` 在 0 至 1 之间，关键点线性插值。实时指针、触摸或键盘影响当前预览。离线渲染只用固定曲线。可在右侧「交互模拟 → 自定义路径」中直接编辑。

## 编辑、裁切与工作区

- 文本参数支持 `multiline`。新版内置多行文字使用本机字体字形边界测量，每条最多 160 字符、10 行。单行字段继续按各自的上限校验。
- `timeline.workArea` 是可选的秒数区间，可用来循环预览和指定导出范围。每层的 `sourceIn` 和 `sourceOut` 表示素材裁切的标准化区间。轨道关键帧保留在完整源片段上，恢复裁切范围后仍然存在。
- `tracks` 以属性路径为键，如 `opacity`、`rotation`、`params.refract` 或 `params.color`。每帧由 `at`、`value` 和可选的 `ease` 组成。时间从 0 到 1 递增，出点缓动可用预设或四个贝塞尔控制值。只有公开可动画的数字和颜色可以写入参数轨。
- `motion` 控制延迟、循环、曲线、方向、进退场与触发。可变速度按时间积分。画布、独立网页和离线导出统一调用 [motion.mjs](../packages/renderer/motion.mjs)。新增组件无需自行重复实现轨道插值。
- 网页导入从隔离预览取得布局、颜色和所选属性样本，生成受限绘制器及六文件包。预览验证与入库检查使用同一份模型。未授权的内容只能保留参考。CLI 注册通道适合已人工审查的自有开发包。

## 3.0 的时间映射

- `sourceDuration` 是完整源动作的时长。裁切后的周期为 `sourceDuration × (sourceOut - sourceIn)`。`sourceOffset` 是从源周期起点前进的秒数，用于保持裁切与工作区起点的相位。
- `playback` 支持 loop、hold 和 pingpong，对应原速循环、播放后定格和往返。无显式源时长的旧项目仍由片段长度和裁切区间推导源时长。
- 延长方案时，默认延长原先到达末尾的未锁定片段。早结束的图层保持原样。缩短方案默认只移动合成终点，恢复长度可以找回后面的内容。显式选择 stretch 才同步改变源周期与起止时间。
- 工作区导出从区间左端取样，以零为新起点。独立网页、CLI 与渲染队列使用相同的片段时间映射。项目包 .vibemotion 固定所需组件指纹，导入会另存为新项目。

## 发布新版本

1. 在 `local/inbox` 建一个新子目录，使用旧 ID 和更高版本号。修改源码与测试，保留旧组件。不能靠重写内置索引更新旧版。
2. `validate` 只解析清单、参数、源码依赖和测试数据。逐文件核对来源、导入和许可。SHA-256 用来确认审核的是同一份内容，不能代替审核。
3. 显式执行 `register` 后构建受限模块，在隔离的断网浏览器中检查画面可见性、运动、透明、时间回跳和参数变化。通过后才写入 `local/registry` 的按内容寻址副本、缩略图和描述符。注册失败时旧索引继续可用。静态检查无法把任意不可信 JavaScript 变成安全代码。
4. 新建时默认取最高版本。旧方案继续使用已有 `id@version`。在「图层 → 锁定版本」切换版本时，同名且类型、范围和步长兼容的值与关键帧会迁移。其余采用目标版本的默认值并提示。原方案仍保留旧版参数。迁移时保留 `local/projects`、`local/registry` 及 `local/collection`。
