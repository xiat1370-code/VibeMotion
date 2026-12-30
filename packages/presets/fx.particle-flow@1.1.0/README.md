# 粒子流场 · 1.1.0

用正负重力弧度控制轨迹的弯曲方向。流速分层采用整倍速，让粒子在循环边界重新衔接。可隐藏流线，仅导出单独的粒子和拖尾。


数千颗发光微粒沿起伏的噪声流线穿过画布，形成具有深度的丝带。

每条流带由独立的多频噪声与曲率控制。颗粒的速度和景深由种子确定。降低拖尾可以得到点状星河，高波幅更接近流动的纱。

## 试用

在工作台搜索「粒子流场」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export fx.particle-flow@1.1.0 --out local/exports/fx.particle-flow-demo --params '{"color":"#E7FF94","angle":18,"lines":3}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| color | 近端颜色 | #69FFE0 | #RRGGBB | 是 |
| accent | 远端颜色 | #2795FF | #RRGGBB | 是 |
| density | 粒子密度 | 10000 | 500 – 18000，步长 250 | 是 |
| radius | 颗粒大小 | 1.8px | 0.2 – 4，步长 0.05 | 是 |
| lines | 流带数量 | 5 | 1 – 12，步长 1 | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| angle | 方向 | -18° | -180 – 180，步长 1 | 是 |
| amplitude | 波幅 | 142px | 0 – 320，步长 1 | 是 |
| noise | 扰动 | 46% | 0 – 150，步长 1 | 是 |
| trail | 拖尾 | 18px | 0 – 80，步长 1 | 是 |
| glitter | 闪烁高光 | true | true / false | 否 |
| gravity | 重力弧度 | 0px | -340 – 340，步长 1 | 是 |
| spread | 粒子扩散 | 100% | 5 – 240，步长 1 | 是 |
| frequency | 流场频率 | 100% | 15 – 285，步长 1 | 是 |
| drift | 流速分层 | 2层 | 1 – 5，步长 1 | 是 |
| bands | 流线 | true | true / false | 否 |
| round | 圆形粒子 | false | true / false | 否 |

默认 5 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。
