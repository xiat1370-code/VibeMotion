# 发光轨道 · 1.1.0

用轨道间距控制半径差，用扇形展开控制角度差。每轮旋转按整圈计算，光点尺寸需要先启用光点。


倾斜轨道在空间中互相穿越，沿每条轨道移动的弧光牵引一串光点。

每条轨道使用独立的变换和弧段相位。选择圆形获得平行环阵，波纹产生周期性径向起伏。可在图层页移动整个环组。

## 使用限制

- 需要 WebGL 2。亮部以 straight Alpha 保存，后期的滤色与相加结果取决于底层。

## 试用

在工作台搜索「发光轨道」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export fx.luminous-rings@1.1.0 --out local/exports/fx.luminous-rings-demo --params '{"shape":"wave","color":"#EFA671"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| color | 近轨颜色 | #FF7664 | #RRGGBB | 是 |
| accent | 远轨颜色 | #FFAACE | #RRGGBB | 是 |
| count | 轨道数量 | 6 | 1 – 12，步长 1 | 是 |
| radius | 半径 | 262px | 90 – 320，步长 1 | 是 |
| width | 线宽 | 2.4px | 0.5 – 10，步长 0.1 | 是 |
| shape | 轨道形状 | ellipse | ellipse（椭圆）、round（圆形）、wave（波纹） | 否 |
| tilt | 倾角 | -22° | -90 – 90，步长 1 | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| glow | 发光强度 | 90% | 0 – 180，步长 1 | 是 |
| sweep | 弧光长度 | 62% | 6 – 100，步长 1 | 是 |
| points | 引导光点 | true | true / false | 否 |
| distance | 轨道间距 | 100% | 0 – 165，步长 1 | 是 |
| fan | 扇形展开 | 100% | 0 – 230，步长 1 | 是 |
| turns | 每轮旋转 | 1圈 | 1 – 6，步长 1 | 是 |
| reverse | 反向旋转 | false | true / false | 否 |
| bead | 光点尺寸 | 100% | 12 – 320，步长 1 | 是 |

默认 5 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。
