# 动态排版 · 1.1.2

回车换行，竖线切换段落。带描边的三行排版依据最高字形和实际内容动态缩放，保留上下轮廓。


以可变字重和动态字距编排段落，用重叠描边与切线强调节拍。

用半角竖线分隔段落。每个段落占一个节拍，中心实字向两侧展开描边，最后收紧字距。选择斜切可以获得不同的阅读方向。

## 使用限制

- 内嵌 Space Grotesk 拉丁字形支持 300–700 可变字重。系统中文或固定字重字体回退到最接近的字重，字距与节奏仍然生效。

## 试用

在工作台搜索「动态排版」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.kinetic-typeset@1.1.2 --out local/exports/text.kinetic-typeset-demo --params '{"text":"自由|定义|未来","layout":"slant"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 | 关键帧 |
|---|---|---|---|---|
| text | 段落 | FORM\|TYPE\|MOVE | 最多 160 个字符，10 行 | 否 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） | 否 |
| size | 字号 | 254px | 48 – 350，步长 1 | 是 |
| weight | 起始字重 | 300 | 300 – 700，步长 50 | 是 |
| weightEnd | 峰值字重 | 700 | 300 – 700，步长 50 | 是 |
| color | 标题颜色 | #FF7049 | #RRGGBB | 是 |
| accent | 描边颜色 | #FFB091 | #RRGGBB | 是 |
| layout | 版式 | stack | stack（叠印）、slant（斜切）、plain（单行） | 否 |
| tracking | 字距变化 | 42px | 0 – 120，步长 1 | 是 |
| beats | 节拍倍数 | 1× | 1 – 4，步长 1 | 是 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 | 是 |
| easing | 缓动 | out | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） | 否 |
| rule | 装饰线 | true | true / false | 否 |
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

默认 4.5 秒，30 fps。示例配置见 example.json，离线定位用例见 test.json。 渐变末色、描边色、阴影色和发光色在对应效果开启后生效。

## 许可

[免费使用许可](./LICENSE.txt)

所有人均可免费使用，包括个人作品、客户项目和商业作品。可以修改组件并随作品交付必要代码。未经另行授权，不得单独转售或再分发软件、组件库、组件或源码，修改版也适用。第三方依赖和导入素材遵循各自的许可。
