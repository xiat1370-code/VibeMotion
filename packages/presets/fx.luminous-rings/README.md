# 发光轨道 · fx.luminous-rings@1.0.0

倾斜轨道在空间中互相穿越，沿每条轨道移动的弧光牵引一串光点。

每条轨道使用独立的变换和弧段相位。选择圆形获得平行环阵，波纹产生周期性径向起伏。可在图层页移动整个环组。

## 使用限制

- 需要 WebGL 2。亮部以 straight Alpha 保存，后期的滤色与相加结果取决于底层。

## 试用

在工作台搜索「发光轨道」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export fx.luminous-rings@1.0.0 --out local/exports/fx.luminous-rings-demo --params '{"shape":"wave","color":"#EFA671"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| color | 近轨颜色 | #FF7664 | #RRGGBB |
| accent | 远轨颜色 | #FFAACE | #RRGGBB |
| count | 轨道数量 | 6 | 1 – 12，步长 1 |
| radius | 半径 | 262px | 90 – 320，步长 1 |
| width | 线宽 | 2.4px | 0.5 – 10，步长 0.1 |
| shape | 轨道形状 | ellipse | ellipse（椭圆）、round（圆形）、wave（波纹） |
| tilt | 倾角 | -22° | -90 – 90，步长 1 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| glow | 发光强度 | 90% | 0 – 180，步长 1 |
| sweep | 弧光长度 | 62% | 6 – 100，步长 1 |
| points | 引导光点 | true | true / false |

触发方式为 time，默认 5 秒，30 fps，随机种子 20991。示例配置见 example.json，离线定位用例见 test.json。

