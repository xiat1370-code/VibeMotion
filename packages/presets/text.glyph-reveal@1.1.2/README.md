# 逐字揭示 · 1.1.2

默认使用整字位移动画，逐字进场时也能读到完整笔画。启用「遮罩揭示」可还原硬切的动效。完整展示位于时间轴中部。每行根据实际字形边界排版，换行最多 10 行。渐变、描边、光晕和阴影随图层缩放。


双色叠影跟随每个字素。首段依次进入，中间保持可读，末段沿同一方向退出。长文本会整体缩放，避免超出安全区。

## 试用

在工作台搜索「逐字揭示」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.glyph-reveal@1.1.2 --out local/exports/text.glyph-reveal-demo --params '{"text":"潮汐","direction":"left"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| text | 文字 | Reveal. | 最多 160 个字符，10 行 | 否 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 258px | 48 – 350，步长 1 | 是 |
| color | 文字颜色 | #F8FAF7 | #RRGGBB | 是 |
| accent | 字影颜色 | #ACF5C5 | #RRGGBB | 是 |
| weight | 字重 | 700 | 300 – 700，步长 50 | 是 |
| tracking | 字间距 | -6px | -12 – 48，步长 1 | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| easing | 缓动 | out | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） | 否 |
| direction | 揭示方向 | up | up（向上）、down（向下）、left（向左）、right（向右） | 否 |
| stagger | 字符间隔 | 55ms | 0 – 250，步长 5 | 是 |
| echo | 双色叠影 | true | true / false | 否 |
| leading | 行距 | 115% | 85 – 210，步长 1 | 是 |
| align | 对齐 | center | left（左对齐）、center（居中）、right（右对齐） | 否 |
| gradient | 渐变填充 | false | true / false | 否 |
| endColor | 渐变末色 | #9074ff | #RRGGBB | 是 |
| outline | 描边 | 0px | 0 – 14，步长 1 | 是 |
| outlineColor | 描边颜色 | #7351cf | #RRGGBB | 是 |
| shadow | 阴影 | 0px | 0 – 30，步长 1 | 是 |
| shadowColor | 阴影颜色 | #311c65 | #RRGGBB | 是 |
| glow | 发光 | 0px | 0 – 36，步长 1 | 是 |
| glowColor | 发光颜色 | #a892ff | #RRGGBB | 是 |
| mask | 遮罩揭示 | false | true / false | 否 |
| travel | 位移幅度 | 100% | 0 – 200，步长 1 | 是 |

默认 3 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。 渐变末色、描边色、阴影色和发光色在对应效果开启后生效。

## 许可

[免费使用许可](./LICENSE.txt)

所有人均可免费使用，包括个人作品、客户项目和商业作品。可以修改组件并随作品交付必要代码。未经另行授权，不得单独转售或再分发软件、组件库、组件或源码，修改版也适用。第三方依赖和导入素材遵循各自的许可。
