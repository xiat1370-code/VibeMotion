# 粒子解构 · 1.1.2

使用同一套多行排版生成真实透明字形。仅字形、字效、粒子分布或种子改变时重建采样。


从真实字形采样微粒，让文字沿流场散开，再聚合成形。

垂直于散射方向的波峰依次剥离字形。由固定种子选择采样点和速度，拖动时间轴可以在同一位置重新看到相同的轨迹。关闭重新聚合可用于片尾。

## 试用

在工作台搜索「粒子解构」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.particle-deconstruct@1.1.2 --out local/exports/text.particle-deconstruct-demo --params '{"text":"星尘","tint":"#8DBAFF"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| text | 文字 | MOTION | 最多 160 个字符，10 行 | 否 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 242px | 48 – 350，步长 1 | 是 |
| color | 文字颜色 | #F2F0FF | #RRGGBB | 是 |
| tint | 粒子颜色 | #9460FF | #RRGGBB | 是 |
| count | 粒子数量 | 13500 | 1000 – 32000，步长 500 | 是 |
| radius | 粒子大小 | 1.55px | 0.4 – 4，步长 0.05 | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| easing | 缓动 | sine | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） | 否 |
| spread | 散射强度 | 78% | 0 – 160，步长 1 | 是 |
| direction | 散射方向 | right | right（向右）、left（向左）、up（向上）、down（向下）、radial（放射） | 否 |
| regroup | 重新聚合 | true | true / false | 否 |
| leading | 行距 | 115% | 85 – 210，步长 1 | 是 |
| align | 对齐 | center | left（左对齐）、center（居中）、right（右对齐） | 否 |
| weight | 字重 | 700 | 300 – 700，步长 50 | 是 |
| tracking | 字间距 | 0px | -12 – 50，步长 1 | 是 |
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
