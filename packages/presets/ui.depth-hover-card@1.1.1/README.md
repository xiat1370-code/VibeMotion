# 空间悬浮卡 · 1.1.1

可改主光颜色、层间距、球体与卫星的比例、角标文字及投影柔度。旋转图层时，阴影半径仍按真实画布缩放计算。


一张带浮雕与分层天体插画的立体卡片，随指针改变透视和投影。

移动指针，观察卡片正面、悬浮的行星与标题之间的视差。用最大倾角限制旋转，层间距控制几何体间的真实空间距离。

## 使用限制

- 需要 WebGL 2。透视按中心相机计算，触控时在卡片范围内拖动。

## 试用

在工作台搜索「空间悬浮卡」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export ui.depth-hover-card@1.1.1 --out local/exports/ui.depth-hover-card-demo --params '{"text":"极昼","color":"#056987"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| text | 标题 | Eclipse | 最多 20 个字符 | 否 |
| subtitle | 副标题 | FIELD NOTES | 最多 24 个字符 | 否 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 94px | 40 – 132，步长 1 | 是 |
| color | 卡片颜色 | #3348AA | #RRGGBB | 是 |
| accent | 天体颜色 | #F1B6F0 | #RRGGBB | 是 |
| letters | 文字颜色 | #FFF9EA | #RRGGBB | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| tilt | 最大倾角 | 19° | 0 – 38，步长 1 | 是 |
| depth | 层间距 | 74% | 0 – 150，步长 1 | 是 |
| shadow | 投影强度 | 52% | 0 – 100，步长 1 | 是 |
| shine | 表面反光 | true | true / false | 否 |
| weight | 字重 | 630 | 300 – 700，步长 10 | 是 |
| serial | 角标文字 | N°  01 | 最多 25 个字符 | 否 |
| planet | 球体大小 | 100% | 35 – 138，步长 1 | 是 |
| orbitSize | 卫星轨道半径 | 132px | 92 – 185，步长 1 | 是 |
| rotation | 卫星每轮旋转 | 1圈 | 1 – 5，步长 1 | 是 |
| keyColor | 主光颜色 | #FFEDF7 | #RRGGBB | 是 |
| shadowSize | 投影柔度 | 42px | 0 – 105，步长 1 | 是 |

默认 5 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。

## 许可

本原创组件采用 [MIT 许可](./LICENSE.txt)。商用、修改和再分发时请保留版权及许可声明。第三方依赖和素材使用各自的许可。
