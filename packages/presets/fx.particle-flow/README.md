# 粒子流场 · fx.particle-flow@1.0.0

数千颗发光微粒沿起伏的噪声流线穿过画布，形成具有深度的丝带。

每条流带由独立的多频噪声与曲率控制。颗粒的速度和景深由种子确定。降低拖尾可以得到点状星河，高波幅更接近流动的纱。

## 试用

在工作台搜索「粒子流场」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export fx.particle-flow@1.0.0 --out local/exports/fx.particle-flow-demo --params '{"color":"#E7FF94","angle":18,"lines":3}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| color | 近端颜色 | #69FFE0 | #RRGGBB |
| accent | 远端颜色 | #2795FF | #RRGGBB |
| density | 粒子密度 | 10000 | 500 – 18000，步长 250 |
| radius | 颗粒大小 | 1.8px | 0.2 – 4，步长 0.05 |
| lines | 流带数量 | 5 | 1 – 12，步长 1 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| angle | 方向 | -18° | -180 – 180，步长 1 |
| amplitude | 波幅 | 142px | 0 – 320，步长 1 |
| noise | 扰动 | 46% | 0 – 150，步长 1 |
| trail | 拖尾 | 18px | 0 – 80，步长 1 |
| glitter | 闪烁高光 | true | true / false |

触发方式为 time，默认 5 秒，30 fps，随机种子 76035。示例配置见 example.json，离线定位用例见 test.json。

