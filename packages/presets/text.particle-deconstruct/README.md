# 粒子解构 · text.particle-deconstruct@1.0.0

从真实字形采样微粒，让文字沿流场散开，再聚合成形。

垂直于散射方向的波峰依次剥离字形。由固定种子选择采样点和速度，拖动时间轴可以在同一位置重新看到相同的轨迹。关闭重新聚合可用于片尾。

## 试用

在工作台搜索「粒子解构」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.particle-deconstruct@1.0.0 --out local/exports/text.particle-deconstruct-demo --params '{"text":"星尘","tint":"#8DBAFF"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| text | 文字 | MOTION | 最多 32 个字符 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） |
| size | 字号 | 242px | 48 – 350，步长 1 |
| color | 文字颜色 | #F2F0FF | #RRGGBB |
| tint | 粒子颜色 | #9460FF | #RRGGBB |
| count | 粒子数量 | 13500 | 1000 – 32000，步长 500 |
| radius | 粒子大小 | 1.55px | 0.4 – 4，步长 0.05 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| easing | 缓动 | sine | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） |
| spread | 散射强度 | 78% | 0 – 160，步长 1 |
| direction | 散射方向 | right | right（向右）、left（向左）、up（向上）、down（向下）、radial（放射） |
| regroup | 重新聚合 | true | true / false |

触发方式为 time，默认 3 秒，30 fps，随机种子 314159。示例配置见 example.json，离线定位用例见 test.json。

