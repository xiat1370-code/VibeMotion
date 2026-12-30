# 滚动叙事 · 1.1.1

用竖线分隔三段标题和注记。章节前缀、字重、转场占比、日月大小、地平线和山体起伏可调整。转场占比表示每段末尾留给下一画面的时长比例。


滚动穿过三个程序化景观章节，远山、太阳、波纹和标题按景深错开。

半角竖线依次分隔三个章节。用滚轮、触控滑动或聚焦画布后按上下方向键切换。离线取时间进度的平滑曲线映射到 0–1，章节边界位于三分之一和三分之二。可以在方案文件中传入指定的触发关键点。

## 试用

在工作台搜索「滚动叙事」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export scene.scroll-reveal@1.1.1 --out local/exports/scene.scroll-reveal-demo --params '{"text":"晨光|潮汐|暮色","parallax":96}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| text | 章节标题 | Dawn\|Tide\|Dusk | 最多 80 个字符 | 否 |
| font | 字体 | serif | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 126px | 42 – 175，步长 1 | 是 |
| color | 日出 | #FF935E | #RRGGBB | 是 |
| accent | 海潮 | #50D4CC | #RRGGBB | 是 |
| evening | 暮色 | #A68DFA | #RRGGBB | 是 |
| parallax | 视差 | 70% | 0 – 150，步长 1 | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| easing | 缓动 | smooth | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） | 否 |
| stars | 暮色星点 | true | true / false | 否 |
| chapter | 章节前缀 | CHAPTER | 最多 28 个字符 | 否 |
| labels | 三段注记 | 35° N\|09° E\|62° S | 最多 90 个字符 | 否 |
| weight | 字重 | 700 | 300 – 700，步长 10 | 是 |
| transition | 转场占比 | 40% | 10 – 85，步长 1 | 是 |
| horizon | 地平线偏移 | 0px | -54 – 96，步长 1 | 是 |
| sun | 日月大小 | 100% | 35 – 175，步长 1 | 是 |
| relief | 山体起伏 | 100% | 0 – 185，步长 1 | 是 |
| rounded | 圆角 | 34px | 0 – 134，步长 1 | 是 |

默认 6 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。

## 许可

本原创组件采用 [MIT 许可](./LICENSE.txt)。商用、修改和再分发时请保留版权及许可声明。第三方依赖和素材使用各自的许可。
