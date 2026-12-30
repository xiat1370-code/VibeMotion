# 数字里程表 · text.numeric-counter@1.0.0

每一位数字独立滚动、进位并归位，支持货币、百分比和小数。

起始值和目标值可以递增或递减。每一位按自己的位权进入下一个刻度，因而进位不会整排同步翻页。方向只改变轮盘转向，末尾保留清晰的读数。

## 使用限制

- 小数位决定显示精度。数值输入精度为 0.01，第三位可显示补零。

## 试用

在工作台搜索「数字里程表」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export text.numeric-counter@1.0.0 --out local/exports/text.numeric-counter-demo --params '{"from":1000,"to":2578.46,"prefix":"¥","suffix":"","decimals":2}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| from | 起始值 | 0 | -9999999 – 9999999，步长 0.01 |
| to | 目标值 | 98.6 | -9999999 – 9999999，步长 0.01 |
| decimals | 小数位 | 1位 | 0 – 3，步长 1 |
| prefix | 前缀 |  | 最多 10 个字符 |
| suffix | 后缀 | % | 最多 10 个字符 |
| font | 字体 | space | space（Space Grotesk）、sans（系统黑体）、serif（经典衬线）、heavy（粗黑体）、mono（等宽字体） |
| size | 字号 | 226px | 48 – 350，步长 1 |
| color | 数字颜色 | #FFCE73 | #RRGGBB |
| accent | 分隔线 | #B48345 | #RRGGBB |
| tiles | 分格底板 | true | true / false |
| thousands | 千分位 | true | true / false |
| direction | 滚动方向 | up | up（向上）、down（向下） |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| easing | 缓动 | out | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） |

触发方式为 time，默认 3 秒，30 fps，随机种子 27183。示例配置见 example.json，离线定位用例见 test.json。

