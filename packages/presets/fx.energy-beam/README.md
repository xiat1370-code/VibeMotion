# 能量光束 · fx.energy-beam@1.0.0

沿曲线推进的高亮脉冲，叠加纤细光丝、渐隐辉光与飞溅火花。

光束由两段连续的曲线与不同宽度的发光层构成，脉冲沿着中心曲线行进。调低弯曲强度可将它作为标题下方扫光。

## 使用限制

- 透明输出保留亮度和柔边。后期软件的滤色或相加混合会根据底图改变最终亮度。

## 试用

在工作台搜索「能量光束」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export fx.energy-beam@1.0.0 --out local/exports/fx.energy-beam-demo --params '{"color":"#0ACEEE","angle":10}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| color | 光束颜色 | #8864FF | #RRGGBB |
| accent | 核心颜色 | #E8F9FF | #RRGGBB |
| width | 光束宽度 | 5px | 1 – 24，步长 0.5 |
| glow | 发光强度 | 90% | 0 – 160，步长 1 |
| angle | 倾角 | -12° | -90 – 90，步长 1 |
| strands | 光丝数量 | 12 | 1 – 32，步长 1 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| easing | 缓动 | smooth | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） |
| pulse | 脉冲数 | 2 | 1 – 6，步长 1 |
| curve | 弯曲强度 | 68px | 0 – 220，步长 1 |
| sparks | 飞溅火花 | true | true / false |

触发方式为 time，默认 3 秒，30 fps，随机种子 27183。示例配置见 example.json，离线定位用例见 test.json。

