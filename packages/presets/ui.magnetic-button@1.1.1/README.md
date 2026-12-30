# 磁吸按钮 · 1.1.1

吸附半径改变靠近中心时的位移增益。回弹阻尼影响磁场轮廓及时间脚本点击后的衰减。可关闭箭头让文字居中，也能调整按钮高度和轮廓间隔。


随指针产生磁吸位移与形变，按下后弹性回位，支持触控和键盘。

指针移入时按钮会被吸引。点击、触控、聚焦后使用空格或 Enter 都能触发。可在画布上监听 vibemotion:activate 事件，在宿主页面执行自己的业务逻辑。离线使用弹性点击曲线，在一轮的 43% 处达到最大按压。

## 试用

在工作台搜索「磁吸按钮」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export ui.magnetic-button@1.1.1 --out local/exports/ui.magnetic-button-demo --params '{"text":"即刻探索","color":"#FFEEA0"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| text | 按钮文字 | Explore | 最多 20 个字符 | 否 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 63px | 24 – 100，步长 1 | 是 |
| color | 按钮底色 | #C2FF5B | #RRGGBB | 是 |
| accent | 前景颜色 | #14210C | #RRGGBB | 是 |
| width | 按钮宽度 | 554px | 280 – 880，步长 2 | 是 |
| roundness | 圆角 | 100% | 0 – 100，步长 1 | 是 |
| outline | 磁场轮廓 | true | true / false | 否 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| strength | 磁吸强度 | 75% | 0 – 140，步长 1 | 是 |
| bounce | 回弹强度 | 62% | 0 – 120，步长 1 | 是 |
| weight | 字重 | 650 | 300 – 700，步长 10 | 是 |
| height | 按钮高度 | 160px | 104 – 208，步长 1 | 是 |
| range | 吸附半径 | 100% | 18 – 200，步长 1 | 是 |
| damping | 回弹阻尼 | 48% | 0 – 100，步长 1 | 是 |
| rings | 轮廓数量 | 3圈 | 1 – 7，步长 1 | 是 |
| gap | 轮廓间隔 | 17px | 3 – 42，步长 1 | 是 |
| arrow | 箭头装饰 | true | true / false | 否 |

默认 3 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。

## 许可

本原创组件采用 [MIT 许可](./LICENSE.txt)。商用、修改和再分发时请保留版权及许可声明。第三方依赖和素材使用各自的许可。
