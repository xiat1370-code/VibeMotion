# 数字里程表 · 1.1.2

数字滚筒根据实际最宽数字和描边留出空间，支持字重、间距和字效调节。


每一位数字独立滚动、进位并归位，支持货币、百分比和小数。

起始值和目标值可以递增或递减。每一位按自己的位权进入下一个刻度，因而进位不会整排同步翻页。方向只改变轮盘转向，末尾保留清晰的读数。

## 使用限制

- 小数位决定显示精度。数值输入精度为 0.01，第三位可显示补零。

## 试用

在工作台搜索「数字里程表」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.numeric-counter@1.1.2 --out local/exports/text.numeric-counter-demo --params '{"from":1000,"to":2578.46,"prefix":"¥","suffix":"","decimals":2}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| from | 起始值 | 0 | -9999999 – 9999999，步长 0.01 | 是 |
| to | 目标值 | 98.6 | -9999999 – 9999999，步长 0.01 | 是 |
| decimals | 小数位 | 1位 | 0 – 3，步长 1 | 是 |
| prefix | 前缀 |  | 最多 10 个字符 | 否 |
| suffix | 后缀 | % | 最多 10 个字符 | 否 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 226px | 48 – 350，步长 1 | 是 |
| color | 数字颜色 | #FFCE73 | #RRGGBB | 是 |
| accent | 分隔线 | #B48345 | #RRGGBB | 是 |
| tiles | 分格底板 | true | true / false | 否 |
| thousands | 千分位 | true | true / false | 否 |
| direction | 滚动方向 | up | up（向上）、down（向下） | 否 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| easing | 缓动 | out | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） | 否 |
| weight | 字重 | 650 | 300 – 700，步长 50 | 是 |
| tracking | 字间距 | 0px | -12 – 50，步长 1 | 是 |
| gradient | 渐变填充 | false | true / false | 否 |
| endColor | 渐变末色 | #9074ff | #RRGGBB | 是 |
| outline | 描边 | 0px | 0 – 14，步长 1 | 是 |
| outlineColor | 描边颜色 | #7351cf | #RRGGBB | 是 |
| shadow | 阴影 | 0px | 0 – 30，步长 1 | 是 |
| shadowColor | 阴影颜色 | #311c65 | #RRGGBB | 是 |
| glow | 发光 | 0px | 0 – 36，步长 1 | 是 |
| glowColor | 发光颜色 | #a892ff | #RRGGBB | 是 |

默认 3 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。 渐变末色、描边色、阴影色和发光色在对应效果开启后生效。

## 许可

[免费使用许可](./LICENSE.txt)

所有人均可免费使用，包括个人作品、客户项目和商业作品。可以修改组件并随作品交付必要代码。未经另行授权，不得单独转售或再分发软件、组件库、组件或源码，修改版也适用。第三方依赖和导入素材遵循各自的许可。
