# VibeMotion 内置组件图鉴

工作台显示 **42 个组件**。当前版本共有 661 个公开参数。为兼容旧方案，另保留 54 个历史版本。个人库和导入测试样本不计入这些数字。

左上角点 **上新**，可浏览本期的 30 个新组件和 422 个公开参数。可以继续选分类、输入关键词。点「全部组件」恢复全库。下表点名称打开各组件说明及最小示例。

## 建议先试

- 在「手绘划重点」里输入自己的文案，打开反向落笔，改笔触颜色或粗糙度。按住对比可以查看同一帧的变化。
- 预览「浮动图标栏」时横向移动指针，或把「通知叠卡」放到画布上滚动。离线渲染使用图层的交互路径。
- 把「极光帷幕」放在底层，再用加号叠加「环形字带」。拖动图层设置起点，保存为自己的方案。
- 「镜面扭结」和「液态珠光」需要 WebGL 2。没有硬件加速时可先试「黑胶唱片」或「落日山隘」。

从源码工程运行下列命令。指定版本号可保证之后提取相同版本。导出时选择尚未存在的目录。

~~~powershell
node packages/cli/index.mjs search 上新 --limit 100
node packages/cli/index.mjs info text.marker-swipe@1.0.2
node packages/cli/index.mjs export text.marker-swipe@1.0.2 --out local/exports/marker-demo
~~~

有「悬停」「点击」「滚动」标志的组件也可以按预设曲线自动播放。缩略图底色仅供浏览。透明导出请参考 [Alpha 输出](ALPHA.md)。

## 文字 · 12 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="翻页字牌" src="../packages/thumbnails/70975b8b13c0a38e349f5fdc59144070cd19f93022191e0875856ed66d4f0b8f.png" width="148"> | [翻页字牌](../packages/presets/text.split-flap@1.0.2/README.md) · 新<br>`text.split-flap@1.0.2` | 机械叶片从上半格翻落，字盘按顺序停在目标文字上。每格包含独立转轴、折面光影和接缝。 | 3.6 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="环形字带" src="../packages/thumbnails/6caca4df3b80d3494fea96808d9f45f9850985e119ea97a5c4fbb975cb2698ab.png" width="148"> | [环形字带](../packages/presets/text.ribbon-type@1.0.2/README.md) · 新<br>`text.ribbon-type@1.0.2` | 文字围绕倾斜的椭圆带滚动，前后分层，边缘按透视收窄，带身随旋转上下起伏。 | 6 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="逐字解码" src="../packages/thumbnails/c4296aec83371a28d28da81bc1e9c8edc80deac01272ae1c2283f938dd2ae798.png" width="148"> | [逐字解码](../packages/presets/text.signal-decode@1.0.2/README.md) · 新<br>`text.signal-decode@1.0.2` | 随机字盘逐位收束为标题，未锁定字符在细线格中轮换，扫描游标沿字序推进。 | 3.2 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="霓虹描字" src="../packages/thumbnails/329e489458539f471fe081fcc8d2b62a700f7a59d0cb4ee53e8a2f66db5c116a.png" width="148"> | [霓虹描字](../packages/presets/text.neon-trace@1.0.2/README.md) · 新<br>`text.neon-trace@1.0.2` | 沿文字轮廓送入一段电光，逐字接通灯管，细亮内芯和两重彩色光晕跟随字形。 | 4.5 秒 · 14 项<br>时间<br>Canvas 2D |
| <img alt="手绘划重点" src="../packages/thumbnails/cf38703d2d0e96162027fda695a709aec362f89e4b70a2fd279ba238342df9b3.png" width="148"> | [手绘划重点](../packages/presets/text.marker-swipe@1.0.2/README.md) · 新<br>`text.marker-swipe@1.0.2` | 荧光笔沿字行扫过，两道手绘曲线跟着收笔，末端弹出三笔强调线。标题与笔触分层可改。 | 3.4 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="波纹切片" src="../packages/thumbnails/90b630104d58d6e31b935de07822604127df218eb04fecddeb0d8ea918e92c89.png" width="148"> | [波纹切片](../packages/presets/text.wave-slice@1.0.2/README.md) · 新<br>`text.wave-slice@1.0.2` | 把实时排版切成细密的水平条带，按两组相位交错的波形折射，底部带逐渐消失的水面倒影。 | 4 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="人物字幕条" src="../packages/thumbnails/9afa15eaa1eaed7fdb865344fb0a70285100170be8c45d50585ca2e5b7aa8131.png" width="148"> | [人物字幕条](../packages/presets/text.name-strap@1.0.2/README.md) · 新<br>`text.name-strap@1.0.2` | 短竖线展开为双层字幕条，姓名和职务从同一条裁切边错时滑出，结尾向反方向收回。 | 5 秒 · 16 项<br>时间<br>Canvas 2D |
| <img alt="彩层立体字" src="../packages/thumbnails/4285107561c25c27a801eb38b3e5955d48f648d96849ce73fcfd377bba4883f1.png" width="148"> | [彩层立体字](../packages/presets/text.color-extrude@1.0.2/README.md) · 新<br>`text.color-extrude@1.0.2` | 多层字面沿旋转的空间向量挤出，边缘形成双色印刷条纹。顶部有内嵌细线与轻微的弹性呼吸。 | 4 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="粒子解构" src="../packages/thumbnails/86eb16d52311a8426739a6e84c6369a9bdb8ad5ffdd2011f85792bd125510237.png" width="148"> | [粒子解构](../packages/presets/text.particle-deconstruct@1.1.2/README.md)<br>`text.particle-deconstruct@1.1.2` | 从真实字形采样微粒，让文字沿流场散开，再聚合成形。 | 3 秒 · 22 项<br>时间<br>Canvas 2D |
| <img alt="逐字揭示" src="../packages/thumbnails/bdbd7537c9d9a5cdc6e027e1e67331d797b481fa97cc96b9f71fd15461a6016c.png" width="148"> | [逐字揭示](../packages/presets/text.glyph-reveal@1.1.2/README.md)<br>`text.glyph-reveal@1.1.2` | 完整字形依次进场，支持遮罩揭示、双色叠影、多行排版与独立进退场。 | 3 秒 · 24 项<br>时间<br>Canvas 2D |
| <img alt="动态排版" src="../packages/thumbnails/903bbcc540b7e4485e523df7a4f0a79d2b5a797ea8b3164fd011a68b1af8f756.png" width="148"> | [动态排版](../packages/presets/text.kinetic-typeset@1.1.2/README.md)<br>`text.kinetic-typeset@1.1.2` | 以可变字重和动态字距编排段落，用重叠描边与切线强调节拍。 | 4.5 秒 · 23 项<br>时间<br>Canvas 2D |
| <img alt="数字里程表" src="../packages/thumbnails/0fdf091d73fff5a4cf7849eecc1bf549d7ddb2b989d7706103cbc2f789827972.png" width="148"> | [数字里程表](../packages/presets/text.numeric-counter@1.1.2/README.md)<br>`text.numeric-counter@1.1.2` | 每一位数字独立滚动、进位并归位，支持货币、百分比和小数。 | 3 秒 · 24 项<br>时间<br>Canvas 2D |

## 交互 · 10 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="录音胶囊" src="../packages/thumbnails/a923f4f4f06e8271df68089b4db901bdc5a349b32254e8ee18959f37475aa8a5.png" width="148"> | [录音胶囊](../packages/presets/ui.voice-capsule@1.0.2/README.md) · 新<br>`ui.voice-capsule@1.0.2` | 小圆点扩展为录音状态条，圆角声纹按相位逐段跳动，计时读数跟随时间线，按下时切换为暂停反馈。 | 6 秒 · 14 项<br>时间 / 点击<br>Canvas 2D |
| <img alt="昼夜开关" src="../packages/thumbnails/633b98934f5f1e833b0290be34d1af8e5258e88ef9f308683b9a4006f091d050.png" width="148"> | [昼夜开关](../packages/presets/ui.day-switch@1.0.2/README.md) · 新<br>`ui.day-switch@1.0.2` | 日轮滑过山脊变成月牙，云朵、星星和地平线按深度错位移动，悬停与按压都能控制昼夜交替。 | 4.8 秒 · 13 项<br>时间 / 悬停 / 点击<br>Canvas 2D |
| <img alt="通知叠卡" src="../packages/thumbnails/30f610cf578fa48c25bff31c162f2ba7afac026a773a720d8efdf711b7366aae.png" width="148"> | [通知叠卡](../packages/presets/ui.notice-stack@1.0.2/README.md) · 新<br>`ui.notice-stack@1.0.2` | 三张通知卡叠放，滚动时前卡侧滑，下一张从背后抬升并对焦。独立配置三组标题与正文。 | 5.2 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="弧形仪表" src="../packages/thumbnails/1f303ddcba19736c9e3a1f9a241db305c684708b4d9e238ac8857fb8fe1b215e.png" width="148"> | [弧形仪表](../packages/presets/ui.progress-dial@1.0.2/README.md) · 新<br>`ui.progress-dial@1.0.2` | 滚轮驱动多圈精密刻度，仪表指针、渐变进度弧和百分比读数同步变化，可用作数据或加载状态展示。 | 4.2 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="浮动图标栏" src="../packages/thumbnails/758ecc053fb681a2a0a7518a7a637091376e79a6d24415b5066c96ba2fa84121.png" width="148"> | [浮动图标栏](../packages/presets/ui.hover-dock@1.0.2/README.md) · 新<br>`ui.hover-dock@1.0.2` | 指针经过时相邻图标成组抬起并让出空间，焦点名称随位置切换。五枚原创图标均为实时路径。 | 5 秒 · 14 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="跟随放大镜" src="../packages/thumbnails/fae517f37098c5c4f5fbdf65c5ad58915af15ab4178d88d8d5b23101205e2643.png" width="148"> | [跟随放大镜](../packages/presets/ui.type-loupe@1.0.2/README.md) · 新<br>`ui.type-loupe@1.0.2` | 圆形玻璃镜沿指针移动，在镜内重新排版放大文字和网格，刻度、十字准星与高光随镜片一起移动。 | 5 秒 · 14 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="纸飞机发送" src="../packages/thumbnails/f6f68a786224c44d5e490b2bccf9a6ce76d77f8e0c933785e5c2370d695c2b71.png" width="148"> | [纸飞机发送](../packages/presets/ui.paper-send@1.0.2/README.md) · 新<br>`ui.paper-send@1.0.2` | 纸飞机从按钮出发，沿弧线翻转飞走，留下虚线航迹。按钮缩为圆形，勾线描完后回到原位。 | 3.8 秒 · 14 项<br>时间 / 点击 / 悬停<br>Canvas 2D |
| <img alt="液态玻璃" src="../packages/thumbnails/79dd4b8ba0fc90141ee5731546374f1189cd6504053a69a238a5d66a1521a9d0.png" width="148"> | [液态玻璃](../packages/presets/ui.liquid-glass-card@1.1.2/README.md)<br>`ui.liquid-glass-card@1.1.2` | 实时采样下方已知图层，透过弧形边缘折射画面，指针驱动光泽与色散。 | 4 秒 · 23 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="磁吸按钮" src="../packages/thumbnails/5fb3c14c8da40084958be4fa13a5b1731f5c571d968664c64aef2c32e531bb94.png" width="148"> | [磁吸按钮](../packages/presets/ui.magnetic-button@1.1.2/README.md)<br>`ui.magnetic-button@1.1.2` | 随指针产生磁吸位移与形变，按下后弹性回位，支持触控和键盘。 | 3 秒 · 18 项<br>时间 / 悬停 / 点击<br>Canvas 2D |
| <img alt="空间悬浮卡" src="../packages/thumbnails/745d7f25259c89a8e6b472ebe2e7be92b5f8d961831564ded6f77f0c55ae42f8.png" width="148"> | [空间悬浮卡](../packages/presets/ui.depth-hover-card@1.1.2/README.md)<br>`ui.depth-hover-card@1.1.2` | 一张带浮雕与分层天体插画的立体卡片，随指针改变透视和投影。 | 5 秒 · 19 项<br>时间 / 悬停<br>WebGL 2 |

## 光效 · 11 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="极光帷幕" src="../packages/thumbnails/6446f9aa1ee52ee6d57300cf6ee5707eb83ba7f8be2a5759928d52530ca3353a.png" width="148"> | [极光帷幕](../packages/presets/fx.aurora-veil@1.0.2/README.md) · 新<br>`fx.aurora-veil@1.0.2` | 多层发光帘幕沿波谷垂落，细密的光柱与亮边相互穿插，上层随高度柔化，四周渐隐至透明。 | 8 秒 · 12 项<br>时间<br>WebGL 2 |
| <img alt="棱镜分光" src="../packages/thumbnails/b5668e1c5169a89ffacc8d0c8e532f5e3235ac9c5898c304ccc738ad7ad53558.png" width="148"> | [棱镜分光](../packages/presets/fx.spectrum-prism@1.0.2/README.md) · 新<br>`fx.spectrum-prism@1.0.2` | 细光线进入棱镜，沿第二个界面分解成七道颜色。旋转的玻璃切面、棱边高光和光尘协同变化。 | 5 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="花火绽放" src="../packages/thumbnails/5c8b93f6d8214c747c31d4e89a4934520549fa2d38dc55d48d858b65cecbffc9.png" width="148"> | [花火绽放](../packages/presets/fx.firework-bloom@1.0.2/README.md) · 新<br>`fx.firework-bloom@1.0.2` | 火花成束绽开后受到空气阻力和重力影响，余烬沿弧线缓慢下坠，远近烟花交错熄灭。 | 4.5 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="流动地形网" src="../packages/thumbnails/d34dd61cb069934cd756e674191eef39232f6717a3007c09e3d9677aa14abdea.png" width="148"> | [流动地形网](../packages/presets/fx.ridge-grid@1.0.2/README.md) · 新<br>`fx.ridge-grid@1.0.2` | 多条等深曲线构成立体地形，前后波峰依次抬升，穿过山脊的光带强调空间纵深。 | 6 秒 · 13 项<br>时间<br>Canvas 2D |
| <img alt="星跃隧道" src="../packages/thumbnails/40cf2b4ec664142038e07d03357fff8a6ed80698be8bd17cac4066618503d952.png" width="148"> | [星跃隧道](../packages/presets/fx.warp-field@1.0.2/README.md) · 新<br>`fx.warp-field@1.0.2` | 星屑按透视加速掠过镜头，远方聚成光点，近处拉出渐变尾线。指针可引导消失点。 | 4 秒 · 12 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="液态珠光" src="../packages/thumbnails/98e4f26acb9eb16d449a488ae8604e38192bf76b52b9f0050c3cc1fe3456cabd.png" width="148"> | [液态珠光](../packages/presets/fx.liquid-pearl@1.0.2/README.md) · 新<br>`fx.liquid-pearl@1.0.2` | 多颗半透明液珠随指针聚合、拉丝和分离，表面法线驱动双色反射与细亮的珠光边缘。 | 6 秒 · 13 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="镜头耀斑" src="../packages/thumbnails/ab1ebf24eead806103658b1b66c3a4fad43f2945e8ad694f01fbc5568ec0c816.png" width="148"> | [镜头耀斑](../packages/presets/fx.lens-flare@1.0.2/README.md) · 新<br>`fx.lens-flare@1.0.2` | 微小亮点带动横向蓝色光丝、光圈叶片和离轴鬼影，随光源相对中心的距离改变强度与间隔。 | 5.5 秒 · 12 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="彩带飘落" src="../packages/thumbnails/2b6f8efba1a1bfc0da456de9e10e8b5f009e68e6e0893ff6e065ddf9e5c54f44.png" width="148"> | [彩带飘落](../packages/presets/fx.confetti-fall@1.0.2/README.md) · 新<br>`fx.confetti-fall@1.0.2` | 长卷带和短纸屑在独立风场中下落，围绕各自的轴翻转，纸带正反面交替受光。 | 5 秒 · 13 项<br>时间<br>Canvas 2D |
| <img alt="能量光束" src="../packages/thumbnails/4d50cc325e452ceb4d100bb6e4da4d158b9433c9b7343b9d96e2cb2f9b5afa10.png" width="148"> | [能量光束](../packages/presets/fx.energy-beam@1.1.2/README.md)<br>`fx.energy-beam@1.1.2` | 沿曲线推进的高亮脉冲，叠加纤细光丝、渐隐辉光与飞溅火花。 | 3 秒 · 17 项<br>时间<br>Canvas 2D |
| <img alt="发光轨道" src="../packages/thumbnails/3b6f9700f223a61e767e55b1db43433477119ad5d536a84bcad712f272faeac8.png" width="148"> | [发光轨道](../packages/presets/fx.luminous-rings@1.1.2/README.md)<br>`fx.luminous-rings@1.1.2` | 倾斜轨道在空间中互相穿越，沿每条轨道移动的弧光牵引一串光点。 | 5 秒 · 16 项<br>时间<br>WebGL 2 |
| <img alt="粒子流场" src="../packages/thumbnails/78085088fc283541b4091c96023bf1c2d86e101af12d23ba4ab0e45c24d3a759.png" width="148"> | [粒子流场](../packages/presets/fx.particle-flow@1.1.2/README.md)<br>`fx.particle-flow@1.1.2` | 数千颗发光微粒沿起伏的噪声流线穿过画布，形成具有深度的丝带。 | 5 秒 · 17 项<br>时间<br>Canvas 2D |

## 场景 · 9 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="黑胶唱片" src="../packages/thumbnails/38a8b1ef3cdbd6f9fa04567fe51f4096394f5859654da1c1faf4a5cb3014e99a.png" width="148"> | [黑胶唱片](../packages/presets/scene.vinyl-sleeve@1.0.2/README.md) · 新<br>`scene.vinyl-sleeve@1.0.2` | 唱片从原创封套中滑出，压纹音槽、反射光带和圆标分层转动，封面文字与印刷图案均可编辑。 | 7 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="落日山隘" src="../packages/thumbnails/9cb85d17e9edc3c4ed8e24128fdd4b4d974b677a4eb31db051d34abc5105ca1a.png" width="148"> | [落日山隘](../packages/presets/scene.sunset-pass@1.0.2/README.md) · 新<br>`scene.sunset-pass@1.0.2` | 多层山脊、松林和流云在画框内产生纵深视差，落日掠过山巅，鸟群按独立轨迹飞过。 | 8 秒 · 13 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="月相星图" src="../packages/thumbnails/a401a167ac74ad87ee816f5005aac675850740e88a6f099507c6072c58281623.png" width="148"> | [月相星图](../packages/presets/scene.lunar-atlas@1.0.2/README.md) · 新<br>`scene.lunar-atlas@1.0.2` | 用球面法线和程序化陨石坑绘制月球，照明从盈月过渡至新月。环形星图、卫星和标题可独立配置。 | 10 秒 · 14 项<br>时间<br>WebGL 2 |
| <img alt="航线地图" src="../packages/thumbnails/09da7b1b844388e1584f84f15e9cb6d10daab3788d1a77c7a3757a212f6a4ffa.png" width="148"> | [航线地图](../packages/presets/scene.flight-path@1.0.2/README.md) · 新<br>`scene.flight-path@1.0.2` | 点阵陆地上方的飞机沿贝塞尔航线前进，已飞航程和虚线计划路径分色显示，起终点各有独立标注。 | 6 秒 · 17 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="花瓣时钟" src="../packages/thumbnails/21e9f4c7129e53efb3336b0f4eb897f762a0a6d98785c3a51a2807a3fb512a85.png" width="148"> | [花瓣时钟](../packages/presets/scene.petal-clock@1.0.2/README.md) · 新<br>`scene.petal-clock@1.0.2` | 两圈花瓣像机械擒纵装置一样交错开合，细刻度和三根指针根据图层起点与经过时间精确运行。 | 10 秒 · 16 项<br>时间<br>Canvas 2D |
| <img alt="镜面扭结" src="../packages/thumbnails/5ef4d2d4ad0f3806e31bba31845d8a570ce1da45c4ed542114099074d23dd7e7.png" width="148"> | [镜面扭结](../packages/presets/scene.chrome-knot@1.0.2/README.md) · 新<br>`scene.chrome-knot@1.0.2` | 连续管面构成三维扭结，转动时棚灯反射沿曲面滑过。可切换几何拓扑，鼠标控制观察角度。 | 7 秒 · 13 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="产品演示窗口" src="../packages/thumbnails/0e5f4089e5b9405438e0a41822471b38d8672df154fd165b9b9754825faefd8d.png" width="148"> | [产品演示窗口](../packages/presets/scene.product-window@1.0.2/README.md) · 新<br>`scene.product-window@1.0.2` | 数据窗口从透视角度展开，曲线逐段绘制，指针沿采样点移动并弹出读数。可自定义标题、数据和配色。 | 6 秒 · 16 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="产品环绕" src="../packages/thumbnails/2f8e5e0cd50b1ed990d5bc32706585a2b1fe337500c57b082a00a7cb3684c157.png" width="148"> | [产品环绕](../packages/presets/scene.product-orbit@1.1.2/README.md)<br>`scene.product-orbit@1.1.2` | 程序化建模的随身声音控制器，具备材质、灯光、旋钮与环绕相机。 | 6 秒 · 18 项<br>时间<br>WebGL 2 |
| <img alt="滚动叙事" src="../packages/thumbnails/f7c256fefcd2d63179e7941b565abc78c4db13fdbb9a63cae014d609a7d85211.png" width="148"> | [滚动叙事](../packages/presets/scene.scroll-reveal@1.1.2/README.md)<br>`scene.scroll-reveal@1.1.2` | 滚动穿过三个程序化景观章节，远山、太阳、波纹和标题按景深错开。 | 6 秒 · 18 项<br>时间 / 滚动<br>Canvas 2D |

图鉴由 `node scripts/catalog.mjs` 按内置索引生成。新组件的制作、测试与登记见 [组件协议](PROTOCOL.md)。内置原创组件的使用范围见[项目许可](../LICENSE)。
