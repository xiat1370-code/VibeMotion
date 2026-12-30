# 液态玻璃 · ui.liquid-glass-card@1.0.0

实时采样下方已知图层，透过弧形边缘折射画面，指针驱动光泽与色散。

在画布背景菜单中导入 PNG、JPG 或 WebP 图片，或在玻璃下放置其他图层。着色器从已绘制的画布取样，通过圆角距离场生成折射、色散与反光。使用界面提供的程序化底图可直接检查折射。

## 使用限制

- 需要 WebGL 2。独立透明素材只包含高光、边缘、文字和纹理，无法折射后期新加的视频。
- 要保留用户底图的真实折射，请选择带底图的 H.264 完整合成。透明输出可在合成内折射已有下层，忽略编辑用底图。

## 试用

在工作台搜索「液态玻璃」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export ui.liquid-glass-card@1.0.0 --out local/exports/ui.liquid-glass-card-demo --params '{"text":"流光","refract":65}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| text | 卡片标题 | Prism | 最多 24 个字符 |
| subtitle | 副标题 | LIQUID EDITION | 最多 32 个字符 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） |
| size | 字号 | 92px | 44 – 138，步长 1 |
| color | 玻璃色调 | #B8D4FF | #RRGGBB |
| accent | 文字颜色 | #F6FBFF | #RRGGBB |
| width | 卡片宽度 | 690px | 440 – 890，步长 2 |
| radius | 圆角 | 64px | 18 – 156，步长 1 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| refract | 折射位移 | 43px | 0 – 130，步长 1 |
| light | 高光强度 | 94% | 0 – 160，步长 1 |
| dispersion | 色散 | 44% | 0 – 120，步长 1 |
| frost | 磨砂程度 | 22% | 0 – 100，步长 1 |
| tilt | 跟随强度 | 62% | 0 – 110，步长 1 |

触发方式为 time / hover，默认 4 秒，30 fps，随机种子 27183。示例配置见 example.json，离线定位用例见 test.json。

