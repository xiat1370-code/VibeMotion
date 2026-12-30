# 逐字揭示 · text.glyph-reveal@1.0.0

逐个字符穿过裁切窗，伴随一层错开的双色字影。

每个字素各有裁切区域。首段依次进入，中间保持可读，末段沿同一方向退出。长文本会整体缩放，避免超出安全区。

## 试用

在工作台搜索「逐字揭示」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.glyph-reveal@1.0.0 --out local/exports/text.glyph-reveal-demo --params '{"text":"潮汐","direction":"left"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| text | 文字 | Reveal. | 最多 32 个字符 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） |
| size | 字号 | 258px | 48 – 350，步长 1 |
| color | 文字颜色 | #F8FAF7 | #RRGGBB |
| accent | 字影颜色 | #ACF5C5 | #RRGGBB |
| weight | 字重 | 700 | 300 – 700，步长 50 |
| tracking | 字间距 | -6px | -12 – 48，步长 1 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| easing | 缓动 | out | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） |
| direction | 揭示方向 | up | up（向上）、down（向下）、left（向左）、right（向右） |
| stagger | 字符间隔 | 85ms | 0 – 250，步长 5 |
| echo | 双色叠影 | true | true / false |

触发方式为 time，默认 3 秒，30 fps，随机种子 27183。示例配置见 example.json，离线定位用例见 test.json。

