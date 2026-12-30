# 动态排版 · text.kinetic-typeset@1.0.0

以可变字重和动态字距编排段落，用重叠描边与切线强调节拍。

用半角竖线分隔段落。每个段落占一个节拍，中心实字向两侧展开描边，最后收紧字距。选择斜切可以获得不同的阅读方向。

## 使用限制

- 内嵌 Space Grotesk 拉丁字形支持 300–700 可变字重。系统中文或固定字重字体回退到最接近的字重，字距与节奏仍然生效。

## 试用

在工作台搜索「动态排版」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.kinetic-typeset@1.0.0 --out local/exports/text.kinetic-typeset-demo --params '{"text":"自由|定义|未来","layout":"slant"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| text | 段落 | FORM|TYPE|MOVE | 最多 80 个字符 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） |
| size | 字号 | 254px | 48 – 350，步长 1 |
| weight | 起始字重 | 300 | 300 – 700，步长 50 |
| weightEnd | 峰值字重 | 700 | 300 – 700，步长 50 |
| color | 标题颜色 | #FF7049 | #RRGGBB |
| accent | 描边颜色 | #FFB091 | #RRGGBB |
| layout | 版式 | stack | stack（叠印）、slant（斜切）、plain（单行） |
| tracking | 字距变化 | 42px | 0 – 120，步长 1 |
| beats | 节拍倍数 | 1× | 1 – 4，步长 1 |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| easing | 缓动 | out | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） |
| rule | 装饰线 | true | true / false |

触发方式为 time，默认 4.5 秒，30 fps，随机种子 27183。示例配置见 example.json，离线定位用例见 test.json。

