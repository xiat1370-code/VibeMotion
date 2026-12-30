# VibeMotion 内置组件图鉴

工作台显示 **42 个组件**。当前版本共有 661 个公开参数。为兼容旧方案，另保留 12 个历史版本。个人库和导入测试样本不计入这些数字。

左上角点 **上新**，可浏览本期的 30 个新组件和 422 个公开参数。可以继续选分类、输入关键词。点「全部组件」恢复全库。下表点名称打开各组件说明及最小示例。

## 建议先试

- 在「手绘划重点」里输入自己的文案，打开反向落笔，改笔触颜色或粗糙度。按住对比可以查看同一帧的变化。
- 预览「浮动图标栏」时横向移动指针，或把「通知叠卡」放到画布上滚动。离线渲染使用图层的交互路径。
- 把「极光帷幕」放在底层，再用加号叠加「环形字带」。拖动图层设置起点，保存为自己的方案。
- 「镜面扭结」和「液态珠光」需要 WebGL 2。没有硬件加速时可先试「黑胶唱片」或「落日山隘」。

从源码工程运行下列命令。指定版本号可保证之后提取相同版本。导出时选择尚未存在的目录。

~~~powershell
node packages/cli/index.mjs search 上新 --limit 100
node packages/cli/index.mjs info text.marker-swipe@1.0.0
node packages/cli/index.mjs export text.marker-swipe@1.0.0 --out local/exports/marker-demo
~~~

有「悬停」「点击」「滚动」标志的组件也可以按预设曲线自动播放。缩略图底色仅供浏览。透明导出请参考 [Alpha 输出](ALPHA.md)。

## 文字 · 12 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="翻页字牌" src="../packages/thumbnails/b371c67b1f2f0da1dc5a1ce9daf91362b5f7eecf7d4081fb92eb0f1d0106cad5.png" width="148"> | [翻页字牌](../packages/presets/text.split-flap/README.md) · 新<br>`text.split-flap@1.0.0` | 机械叶片从上半格翻落，字盘按顺序停在目标文字上。每格包含独立转轴、折面光影和接缝。 | 3.6 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="环形字带" src="../packages/thumbnails/9d7f90c70265e80674cbbadea75e3290e44480094b5e7ccbb53135f30d466afa.png" width="148"> | [环形字带](../packages/presets/text.ribbon-type/README.md) · 新<br>`text.ribbon-type@1.0.0` | 文字围绕倾斜的椭圆带滚动，前后分层，边缘按透视收窄，带身随旋转上下起伏。 | 6 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="逐字解码" src="../packages/thumbnails/4b5f2fbfbbe948805c75f2567e4581cc56a9e8c2ed4f2fc0c275d2ffea08509f.png" width="148"> | [逐字解码](../packages/presets/text.signal-decode/README.md) · 新<br>`text.signal-decode@1.0.0` | 随机字盘逐位收束为标题，未锁定字符在细线格中轮换，扫描游标沿字序推进。 | 3.2 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="霓虹描字" src="../packages/thumbnails/e953222cb4b6c90c17da7b5182e6a3ef8d26690af53bbd7176fe13c9fd4feac2.png" width="148"> | [霓虹描字](../packages/presets/text.neon-trace/README.md) · 新<br>`text.neon-trace@1.0.0` | 沿文字轮廓送入一段电光，逐字接通灯管，细亮内芯和两重彩色光晕跟随字形。 | 4.5 秒 · 14 项<br>时间<br>Canvas 2D |
| <img alt="手绘划重点" src="../packages/thumbnails/cf91e48f16e7f7eda2ab3e636aaf9010aefe235e37799c14d0f55e9b09f20b99.png" width="148"> | [手绘划重点](../packages/presets/text.marker-swipe/README.md) · 新<br>`text.marker-swipe@1.0.0` | 荧光笔沿字行扫过，两道手绘曲线跟着收笔，末端弹出三笔强调线。标题与笔触分层可改。 | 3.4 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="波纹切片" src="../packages/thumbnails/9967a74c991eb87b036938b68a667a2c85af56831ece6d779e059c34d0bf8655.png" width="148"> | [波纹切片](../packages/presets/text.wave-slice/README.md) · 新<br>`text.wave-slice@1.0.0` | 把实时排版切成细密的水平条带，按两组相位交错的波形折射，底部带逐渐消失的水面倒影。 | 4 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="人物字幕条" src="../packages/thumbnails/136d20de582fdf63575cf95bdc42bb3f1572ed619834289f0afb91850643b3b3.png" width="148"> | [人物字幕条](../packages/presets/text.name-strap/README.md) · 新<br>`text.name-strap@1.0.0` | 短竖线展开为双层字幕条，姓名和职务从同一条裁切边错时滑出，结尾向反方向收回。 | 5 秒 · 16 项<br>时间<br>Canvas 2D |
| <img alt="彩层立体字" src="../packages/thumbnails/2f4b88eec7a7f4db44e8776f3d01ec993d193b6408a3ca32b23741bc80c4ed39.png" width="148"> | [彩层立体字](../packages/presets/text.color-extrude/README.md) · 新<br>`text.color-extrude@1.0.0` | 多层字面沿旋转的空间向量挤出，边缘形成双色印刷条纹。顶部有内嵌细线与轻微的弹性呼吸。 | 4 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="粒子解构" src="../packages/thumbnails/fb107725a3c18af9fcc9c0c025053a77461a1864eb4aa9239fe1a246f2f01693.png" width="148"> | [粒子解构](../packages/presets/text.particle-deconstruct@1.1.0/README.md)<br>`text.particle-deconstruct@1.1.0` | 从真实字形采样微粒，让文字沿流场散开，再聚合成形。 | 3 秒 · 22 项<br>时间<br>Canvas 2D |
| <img alt="逐字揭示" src="../packages/thumbnails/6260a5964b77f509fb525c8f1b774eeeb72d36fd626ea31001804ba44495349e.png" width="148"> | [逐字揭示](../packages/presets/text.glyph-reveal@1.1.0/README.md)<br>`text.glyph-reveal@1.1.0` | 完整字形依次进场，支持遮罩揭示、双色叠影、多行排版与独立进退场。 | 3 秒 · 24 项<br>时间<br>Canvas 2D |
| <img alt="动态排版" src="../packages/thumbnails/236113b23ac20cd1dc4765f3cae85fef2789716ca189ed1b0476ce9221b77cc5.png" width="148"> | [动态排版](../packages/presets/text.kinetic-typeset@1.1.0/README.md)<br>`text.kinetic-typeset@1.1.0` | 以可变字重和动态字距编排段落，用重叠描边与切线强调节拍。 | 4.5 秒 · 23 项<br>时间<br>Canvas 2D |
| <img alt="数字里程表" src="../packages/thumbnails/18f5d154a96527d445aacd75cec32a1578357f6706382eb953e5398a88a03969.png" width="148"> | [数字里程表](../packages/presets/text.numeric-counter@1.1.0/README.md)<br>`text.numeric-counter@1.1.0` | 每一位数字独立滚动、进位并归位，支持货币、百分比和小数。 | 3 秒 · 24 项<br>时间<br>Canvas 2D |

## 交互 · 10 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="录音胶囊" src="../packages/thumbnails/339212379c7d1ad56bec77f16eb62e6d1a79887c82c2fe01ee2528086197b037.png" width="148"> | [录音胶囊](../packages/presets/ui.voice-capsule/README.md) · 新<br>`ui.voice-capsule@1.0.0` | 小圆点扩展为录音状态条，圆角声纹按相位逐段跳动，计时读数跟随时间线，按下时切换为暂停反馈。 | 6 秒 · 14 项<br>时间 / 点击<br>Canvas 2D |
| <img alt="昼夜开关" src="../packages/thumbnails/dba06b7dda05cad969d729d1470082606df173e02cdd18dc7b4ae7d2ccc6e5e5.png" width="148"> | [昼夜开关](../packages/presets/ui.day-switch/README.md) · 新<br>`ui.day-switch@1.0.0` | 日轮滑过山脊变成月牙，云朵、星星和地平线按深度错位移动，悬停与按压都能控制昼夜交替。 | 4.8 秒 · 13 项<br>时间 / 悬停 / 点击<br>Canvas 2D |
| <img alt="通知叠卡" src="../packages/thumbnails/28956e6070f6aea6a11eb4b53b5fa5c29ff9a1f926436ebb573ebaf2516212d2.png" width="148"> | [通知叠卡](../packages/presets/ui.notice-stack/README.md) · 新<br>`ui.notice-stack@1.0.0` | 三张通知卡叠放，滚动时前卡侧滑，下一张从背后抬升并对焦。独立配置三组标题与正文。 | 5.2 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="弧形仪表" src="../packages/thumbnails/3052c4f5c5190a29386e99eca57ed1e196231c6d13e18c67a4c6f6956fda07db.png" width="148"> | [弧形仪表](../packages/presets/ui.progress-dial/README.md) · 新<br>`ui.progress-dial@1.0.0` | 滚轮驱动多圈精密刻度，仪表指针、渐变进度弧和百分比读数同步变化，可用作数据或加载状态展示。 | 4.2 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="浮动图标栏" src="../packages/thumbnails/38be7c6f0cde8d96aaabbb2d15f9291c0272a04e65f736470a5d9d7ec1847aaa.png" width="148"> | [浮动图标栏](../packages/presets/ui.hover-dock/README.md) · 新<br>`ui.hover-dock@1.0.0` | 指针经过时相邻图标成组抬起并让出空间，焦点名称随位置切换。五枚原创图标均为实时路径。 | 5 秒 · 14 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="跟随放大镜" src="../packages/thumbnails/686e55a80d698630c6048e7883730fe63cf39f21c3382fd84017ac6e98edd994.png" width="148"> | [跟随放大镜](../packages/presets/ui.type-loupe/README.md) · 新<br>`ui.type-loupe@1.0.0` | 圆形玻璃镜沿指针移动，在镜内重新排版放大文字和网格，刻度、十字准星与高光随镜片一起移动。 | 5 秒 · 14 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="纸飞机发送" src="../packages/thumbnails/d5e43554f72ba0ba7ffcc1a0fee6e1a521c02bba27536e21e22bdeddd6f9b275.png" width="148"> | [纸飞机发送](../packages/presets/ui.paper-send/README.md) · 新<br>`ui.paper-send@1.0.0` | 纸飞机从按钮出发，沿弧线翻转飞走，留下虚线航迹。按钮缩为圆形，勾线描完后回到原位。 | 3.8 秒 · 14 项<br>时间 / 点击 / 悬停<br>Canvas 2D |
| <img alt="液态玻璃" src="../packages/thumbnails/19e6bcadd01377377ea213967ba7100258f8a5a9ca672c99c6a7cf8f9437eea3.png" width="148"> | [液态玻璃](../packages/presets/ui.liquid-glass-card@1.1.0/README.md)<br>`ui.liquid-glass-card@1.1.0` | 实时采样下方已知图层，透过弧形边缘折射画面，指针驱动光泽与色散。 | 4 秒 · 23 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="磁吸按钮" src="../packages/thumbnails/fb5a78c881ddc125506c6731cef98c3ea35f7243beee9f25b83f40a8767c60ad.png" width="148"> | [磁吸按钮](../packages/presets/ui.magnetic-button@1.1.0/README.md)<br>`ui.magnetic-button@1.1.0` | 随指针产生磁吸位移与形变，按下后弹性回位，支持触控和键盘。 | 3 秒 · 18 项<br>时间 / 悬停 / 点击<br>Canvas 2D |
| <img alt="空间悬浮卡" src="../packages/thumbnails/ada8af2867d5bff9f071d7a49e2dd3214b3452bd3e93df8ca3439b71b2935f64.png" width="148"> | [空间悬浮卡](../packages/presets/ui.depth-hover-card@1.1.0/README.md)<br>`ui.depth-hover-card@1.1.0` | 一张带浮雕与分层天体插画的立体卡片，随指针改变透视和投影。 | 5 秒 · 19 项<br>时间 / 悬停<br>WebGL 2 |

## 光效 · 11 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="极光帷幕" src="../packages/thumbnails/9c91d8671541db2d3af4b67794e80becdbb279fd85bdf1a8a3a16c3f7b0dab9c.png" width="148"> | [极光帷幕](../packages/presets/fx.aurora-veil/README.md) · 新<br>`fx.aurora-veil@1.0.0` | 多层发光帘幕沿波谷垂落，细密的光柱与亮边相互穿插，上层随高度柔化，四周渐隐至透明。 | 8 秒 · 12 项<br>时间<br>WebGL 2 |
| <img alt="棱镜分光" src="../packages/thumbnails/5c14f79341a6d9af84d41d9ba34ada21d4fc2e9bfd22a6d0dd11ac34d090b3c0.png" width="148"> | [棱镜分光](../packages/presets/fx.spectrum-prism/README.md) · 新<br>`fx.spectrum-prism@1.0.0` | 细光线进入棱镜，沿第二个界面分解成七道颜色。旋转的玻璃切面、棱边高光和光尘协同变化。 | 5 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="花火绽放" src="../packages/thumbnails/fbac5d70b7643dff3d83bce7a438c466c34f676d859a50fe24f72f4cd250fb36.png" width="148"> | [花火绽放](../packages/presets/fx.firework-bloom/README.md) · 新<br>`fx.firework-bloom@1.0.0` | 火花成束绽开后受到空气阻力和重力影响，余烬沿弧线缓慢下坠，远近烟花交错熄灭。 | 4.5 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="流动地形网" src="../packages/thumbnails/668a9adbc005902ae54e2817782cc5a1232f594fe875b279349b619293796eb5.png" width="148"> | [流动地形网](../packages/presets/fx.ridge-grid/README.md) · 新<br>`fx.ridge-grid@1.0.0` | 多条等深曲线构成立体地形，前后波峰依次抬升，穿过山脊的光带强调空间纵深。 | 6 秒 · 13 项<br>时间<br>Canvas 2D |
| <img alt="星跃隧道" src="../packages/thumbnails/927a426bceec3b39523621dd12daada44e53c20cbaaa7aa104472e1356a8fbd0.png" width="148"> | [星跃隧道](../packages/presets/fx.warp-field/README.md) · 新<br>`fx.warp-field@1.0.0` | 星屑按透视加速掠过镜头，远方聚成光点，近处拉出渐变尾线。指针可引导消失点。 | 4 秒 · 12 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="液态珠光" src="../packages/thumbnails/c18c76a629301c75dfaedd3f976f01425ec1f1739c4d18b6105ad01390326c21.png" width="148"> | [液态珠光](../packages/presets/fx.liquid-pearl/README.md) · 新<br>`fx.liquid-pearl@1.0.0` | 多颗半透明液珠随指针聚合、拉丝和分离，表面法线驱动双色反射与细亮的珠光边缘。 | 6 秒 · 13 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="镜头耀斑" src="../packages/thumbnails/61afbcbe9f2f27857d4190972fccebaf89f11ed1a8e5ed228674c57dd355a476.png" width="148"> | [镜头耀斑](../packages/presets/fx.lens-flare/README.md) · 新<br>`fx.lens-flare@1.0.0` | 微小亮点带动横向蓝色光丝、光圈叶片和离轴鬼影，随光源相对中心的距离改变强度与间隔。 | 5.5 秒 · 12 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="彩带飘落" src="../packages/thumbnails/9803253f7a8aa3cd35001ab86eab79382a02fef3dc155afb08f8e2f1724ce207.png" width="148"> | [彩带飘落](../packages/presets/fx.confetti-fall/README.md) · 新<br>`fx.confetti-fall@1.0.0` | 长卷带和短纸屑在独立风场中下落，围绕各自的轴翻转，纸带正反面交替受光。 | 5 秒 · 13 项<br>时间<br>Canvas 2D |
| <img alt="能量光束" src="../packages/thumbnails/93f97c4c4ad99ee2024b6ef5454360f7cd10079fd76d4280f1ee32625b0ad23d.png" width="148"> | [能量光束](../packages/presets/fx.energy-beam@1.1.0/README.md)<br>`fx.energy-beam@1.1.0` | 沿曲线推进的高亮脉冲，叠加纤细光丝、渐隐辉光与飞溅火花。 | 3 秒 · 17 项<br>时间<br>Canvas 2D |
| <img alt="发光轨道" src="../packages/thumbnails/fa9be6dd9632651791d195ed570107631d36b87480cde207081c34251dc7c25d.png" width="148"> | [发光轨道](../packages/presets/fx.luminous-rings@1.1.0/README.md)<br>`fx.luminous-rings@1.1.0` | 倾斜轨道在空间中互相穿越，沿每条轨道移动的弧光牵引一串光点。 | 5 秒 · 16 项<br>时间<br>WebGL 2 |
| <img alt="粒子流场" src="../packages/thumbnails/1f8a565fddbb80a1e0e16c8aad36aee886984579896774287f9dbd03384ef743.png" width="148"> | [粒子流场](../packages/presets/fx.particle-flow@1.1.0/README.md)<br>`fx.particle-flow@1.1.0` | 数千颗发光微粒沿起伏的噪声流线穿过画布，形成具有深度的丝带。 | 5 秒 · 17 项<br>时间<br>Canvas 2D |

## 场景 · 9 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="黑胶唱片" src="../packages/thumbnails/331215096dd0067242ff89e5cb245a09715f97088dd8fb79fdb4a6c1e4269984.png" width="148"> | [黑胶唱片](../packages/presets/scene.vinyl-sleeve/README.md) · 新<br>`scene.vinyl-sleeve@1.0.0` | 唱片从原创封套中滑出，压纹音槽、反射光带和圆标分层转动，封面文字与印刷图案均可编辑。 | 7 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="落日山隘" src="../packages/thumbnails/c8d20ba920f5b9cc91ec35e7df58ae6f7b579e4e901f25d1fba9776cb86928eb.png" width="148"> | [落日山隘](../packages/presets/scene.sunset-pass/README.md) · 新<br>`scene.sunset-pass@1.0.0` | 多层山脊、松林和流云在画框内产生纵深视差，落日掠过山巅，鸟群按独立轨迹飞过。 | 8 秒 · 13 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="月相星图" src="../packages/thumbnails/d662925b5345dba2d751f57e242e06de51046035f2e52dcb63c5967c988d9796.png" width="148"> | [月相星图](../packages/presets/scene.lunar-atlas/README.md) · 新<br>`scene.lunar-atlas@1.0.0` | 用球面法线和程序化陨石坑绘制月球，照明从盈月过渡至新月。环形星图、卫星和标题可独立配置。 | 10 秒 · 14 项<br>时间<br>WebGL 2 |
| <img alt="航线地图" src="../packages/thumbnails/3c6390fe7f53a335bca245d36b619d42411ee891a2767379a4b78dd9b8429f82.png" width="148"> | [航线地图](../packages/presets/scene.flight-path/README.md) · 新<br>`scene.flight-path@1.0.0` | 点阵陆地上方的飞机沿贝塞尔航线前进，已飞航程和虚线计划路径分色显示，起终点各有独立标注。 | 6 秒 · 17 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="花瓣时钟" src="../packages/thumbnails/e3de812f6f9958ec78c7a4be029b33cc6967b41216b724e0a9f08deafe6b7624.png" width="148"> | [花瓣时钟](../packages/presets/scene.petal-clock/README.md) · 新<br>`scene.petal-clock@1.0.0` | 两圈花瓣像机械擒纵装置一样交错开合，细刻度和三根指针根据图层起点与经过时间精确运行。 | 10 秒 · 16 项<br>时间<br>Canvas 2D |
| <img alt="镜面扭结" src="../packages/thumbnails/c75ca2dec8cf1e64ff383956889df10231d3277479f1566799941157869a6ee0.png" width="148"> | [镜面扭结](../packages/presets/scene.chrome-knot/README.md) · 新<br>`scene.chrome-knot@1.0.0` | 连续管面构成三维扭结，转动时棚灯反射沿曲面滑过。可切换几何拓扑，鼠标控制观察角度。 | 7 秒 · 13 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="产品演示窗口" src="../packages/thumbnails/099a2e75a066c2c0715b0268309f5979ac73e48bbfebb65177dfac164495e267.png" width="148"> | [产品演示窗口](../packages/presets/scene.product-window/README.md) · 新<br>`scene.product-window@1.0.0` | 数据窗口从透视角度展开，曲线逐段绘制，指针沿采样点移动并弹出读数。可自定义标题、数据和配色。 | 6 秒 · 16 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="产品环绕" src="../packages/thumbnails/cc81144b7dee930995ec1c445d26b83a8e41501de98c9214f404e67e958b90bd.png" width="148"> | [产品环绕](../packages/presets/scene.product-orbit@1.1.0/README.md)<br>`scene.product-orbit@1.1.0` | 程序化建模的随身声音控制器，具备材质、灯光、旋钮与环绕相机。 | 6 秒 · 18 项<br>时间<br>WebGL 2 |
| <img alt="滚动叙事" src="../packages/thumbnails/bbd2ae9447052a5c7b572c79d575075d328e5a0abf1f3f47ddf728cf9a1f5cf0.png" width="148"> | [滚动叙事](../packages/presets/scene.scroll-reveal@1.1.0/README.md)<br>`scene.scroll-reveal@1.1.0` | 滚动穿过三个程序化景观章节，远山、太阳、波纹和标题按景深错开。 | 6 秒 · 18 项<br>时间 / 滚动<br>Canvas 2D |

图鉴由 `node scripts/catalog.mjs` 按内置索引生成。新组件的制作、测试与登记见 [组件协议](PROTOCOL.md)。内置原创组件的使用范围见[项目许可](../LICENSE)。
