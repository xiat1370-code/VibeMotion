# 产品环绕 · scene.product-orbit@1.0.0

程序化建模的随身声音控制器，具备材质、灯光、旋钮与环绕相机。

内置的控制器使用圆角壳体、旋钮刻度、栅孔和按键。可以在参数页替换为自备的二进制 GLB 静态三角网格；导入后按场景边界居中并套用机身材质。相机沿球面移动，光源固定在摄影棚空间。

## 使用限制

- 需要 WebGL 2。模型槽接受 8 MB 内、最多 20 万三角形的独立 GLB 2.0，无外部资源、压缩、蒙皮、动画或纹理。
- 每个方案共享一个用户模型槽，使用可调的工作台材质。默认不包含外来商标或商业模型。

## 试用

在工作台搜索「产品环绕」。使用命令行时从项目根目录执行以下命令，输出目录需要尚未存在。

```powershell
node packages/cli/index.mjs export scene.product-orbit@1.0.0 --out local/exports/scene.product-orbit-demo --params '{"color":"#56617B","accent":"#A9F9CB","mode":"orbit"}'
```

打开生成目录的 index.html 即可预览。按空格暂停或继续。导出包里的 README 介绍了网页嵌入方法。组件以 1280 × 720 为设计坐标，按画布等比缩放。

## 参数

| 字段 | 含义 | 默认值 | 范围或选项 |
|---|---|---|---|
| color | 机身颜色 | #D5D6DA | #RRGGBB |
| accent | 点缀颜色 | #FC6336 | #RRGGBB |
| finish | 金属质感 | 58% | 0 – 96，步长 1 |
| roughness | 粗糙度 | 32% | 8 – 96，步长 1 |
| light | 灯光强度 | 108% | 30 – 200，步长 1 |
| mode | 运镜 | swing | swing（弧线摇移）、orbit（整周环绕）、front（正面推近） |
| speed | 速度 | 1× | 0.25 – 3，步长 0.05 |
| easing | 缓动 | sine | smooth（平滑）、sine（正弦）、linear（线性）、out（快速离场）、in（加速）、expo（指数）、spring（弹性） |
| angle | 水平角 | -18° | -180 – 180，步长 1 |
| elevation | 俯仰角 | 18° | -48 – 60，步长 1 |
| zoom | 镜头大小 | 90% | 40 – 130，步长 1 |

触发方式为 time，默认 6 秒，30 fps，随机种子 27183。示例配置见 example.json，离线定位用例见 test.json。

