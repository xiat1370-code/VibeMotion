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
node packages/cli/index.mjs info text.marker-swipe@1.0.1
node packages/cli/index.mjs export text.marker-swipe@1.0.1 --out local/exports/marker-demo
~~~

有「悬停」「点击」「滚动」标志的组件也可以按预设曲线自动播放。缩略图底色仅供浏览。透明导出请参考 [Alpha 输出](ALPHA.md)。

## 文字 · 12 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="翻页字牌" src="../packages/thumbnails/b6ad20d57acd7b803a2baa9c911c9497d589d1d0adfce40f4e71c36787dd448d.png" width="148"> | [翻页字牌](../packages/presets/text.split-flap@1.0.1/README.md) · 新<br>`text.split-flap@1.0.1` | 机械叶片从上半格翻落，字盘按顺序停在目标文字上。每格包含独立转轴、折面光影和接缝。 | 3.6 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="环形字带" src="../packages/thumbnails/f45a34395538dac16354b108c9372a93027f3b4f731b712737bd5fc8ef31745f.png" width="148"> | [环形字带](../packages/presets/text.ribbon-type@1.0.1/README.md) · 新<br>`text.ribbon-type@1.0.1` | 文字围绕倾斜的椭圆带滚动，前后分层，边缘按透视收窄，带身随旋转上下起伏。 | 6 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="逐字解码" src="../packages/thumbnails/78df187a3e518ec28afed4bd6364413397e43f17a12fbcb9f75fb6d361a949dc.png" width="148"> | [逐字解码](../packages/presets/text.signal-decode@1.0.1/README.md) · 新<br>`text.signal-decode@1.0.1` | 随机字盘逐位收束为标题，未锁定字符在细线格中轮换，扫描游标沿字序推进。 | 3.2 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="霓虹描字" src="../packages/thumbnails/5cff79a68c8f8d4c32756f0cd56a1da4a095b391c66036f16495e2fe7bdce928.png" width="148"> | [霓虹描字](../packages/presets/text.neon-trace@1.0.1/README.md) · 新<br>`text.neon-trace@1.0.1` | 沿文字轮廓送入一段电光，逐字接通灯管，细亮内芯和两重彩色光晕跟随字形。 | 4.5 秒 · 14 项<br>时间<br>Canvas 2D |
| <img alt="手绘划重点" src="../packages/thumbnails/f940d3effa211a4047f74115e7838ebfd874886038276f9c7a2a8943c484e759.png" width="148"> | [手绘划重点](../packages/presets/text.marker-swipe@1.0.1/README.md) · 新<br>`text.marker-swipe@1.0.1` | 荧光笔沿字行扫过，两道手绘曲线跟着收笔，末端弹出三笔强调线。标题与笔触分层可改。 | 3.4 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="波纹切片" src="../packages/thumbnails/f2a4ff9c0af132986eb808f1a54e36399500308ed9809b2e046b9ac057063630.png" width="148"> | [波纹切片](../packages/presets/text.wave-slice@1.0.1/README.md) · 新<br>`text.wave-slice@1.0.1` | 把实时排版切成细密的水平条带，按两组相位交错的波形折射，底部带逐渐消失的水面倒影。 | 4 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="人物字幕条" src="../packages/thumbnails/26f3bfe7ecdbc2d5baf427c81a3e10f4c99ca36e224e18539951e06d19e4b3ad.png" width="148"> | [人物字幕条](../packages/presets/text.name-strap@1.0.1/README.md) · 新<br>`text.name-strap@1.0.1` | 短竖线展开为双层字幕条，姓名和职务从同一条裁切边错时滑出，结尾向反方向收回。 | 5 秒 · 16 项<br>时间<br>Canvas 2D |
| <img alt="彩层立体字" src="../packages/thumbnails/f48c0fa2f2a72abd9fd2e9b3e60a8430c499e46a9f2c686861429ce625d6849d.png" width="148"> | [彩层立体字](../packages/presets/text.color-extrude@1.0.1/README.md) · 新<br>`text.color-extrude@1.0.1` | 多层字面沿旋转的空间向量挤出，边缘形成双色印刷条纹。顶部有内嵌细线与轻微的弹性呼吸。 | 4 秒 · 15 项<br>时间<br>Canvas 2D |
| <img alt="粒子解构" src="../packages/thumbnails/ab594758fa59b4576f8cde2158365a85d7aec9d2ae9a23b90dcc5271ff26bbd7.png" width="148"> | [粒子解构](../packages/presets/text.particle-deconstruct@1.1.1/README.md)<br>`text.particle-deconstruct@1.1.1` | 从真实字形采样微粒，让文字沿流场散开，再聚合成形。 | 3 秒 · 22 项<br>时间<br>Canvas 2D |
| <img alt="逐字揭示" src="../packages/thumbnails/0c5ef45e3344a4008f6704f289636415ad1735178d24b1045c0bb7afe63bb2ba.png" width="148"> | [逐字揭示](../packages/presets/text.glyph-reveal@1.1.1/README.md)<br>`text.glyph-reveal@1.1.1` | 完整字形依次进场，支持遮罩揭示、双色叠影、多行排版与独立进退场。 | 3 秒 · 24 项<br>时间<br>Canvas 2D |
| <img alt="动态排版" src="../packages/thumbnails/aef55fb0412da04626f5ffddbe06b75dae0f9a83bb974bc757220696a9a9fae4.png" width="148"> | [动态排版](../packages/presets/text.kinetic-typeset@1.1.1/README.md)<br>`text.kinetic-typeset@1.1.1` | 以可变字重和动态字距编排段落，用重叠描边与切线强调节拍。 | 4.5 秒 · 23 项<br>时间<br>Canvas 2D |
| <img alt="数字里程表" src="../packages/thumbnails/93bdcdcf981323bcb6c332228af351364c87a718e281749b8b6bf9674f27bf01.png" width="148"> | [数字里程表](../packages/presets/text.numeric-counter@1.1.1/README.md)<br>`text.numeric-counter@1.1.1` | 每一位数字独立滚动、进位并归位，支持货币、百分比和小数。 | 3 秒 · 24 项<br>时间<br>Canvas 2D |

## 交互 · 10 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="录音胶囊" src="../packages/thumbnails/ff5bf4067626f09b76aa13d64d7ce8fbf29894d15b0dcd4053ebb1b84d34247b.png" width="148"> | [录音胶囊](../packages/presets/ui.voice-capsule@1.0.1/README.md) · 新<br>`ui.voice-capsule@1.0.1` | 小圆点扩展为录音状态条，圆角声纹按相位逐段跳动，计时读数跟随时间线，按下时切换为暂停反馈。 | 6 秒 · 14 项<br>时间 / 点击<br>Canvas 2D |
| <img alt="昼夜开关" src="../packages/thumbnails/5681e135b33d194df55cbbbcda1a051d3f45084b0a2cf58c7d088cfee6c7bee1.png" width="148"> | [昼夜开关](../packages/presets/ui.day-switch@1.0.1/README.md) · 新<br>`ui.day-switch@1.0.1` | 日轮滑过山脊变成月牙，云朵、星星和地平线按深度错位移动，悬停与按压都能控制昼夜交替。 | 4.8 秒 · 13 项<br>时间 / 悬停 / 点击<br>Canvas 2D |
| <img alt="通知叠卡" src="../packages/thumbnails/8bcecfc66411492471b83c3db0542ea0a77a14386dc020292b6bac8c6d04f62c.png" width="148"> | [通知叠卡](../packages/presets/ui.notice-stack@1.0.1/README.md) · 新<br>`ui.notice-stack@1.0.1` | 三张通知卡叠放，滚动时前卡侧滑，下一张从背后抬升并对焦。独立配置三组标题与正文。 | 5.2 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="弧形仪表" src="../packages/thumbnails/b84e459d2c4ccf1d381f39bdbcee5973c63f998c341a82079da9c148b989c220.png" width="148"> | [弧形仪表](../packages/presets/ui.progress-dial@1.0.1/README.md) · 新<br>`ui.progress-dial@1.0.1` | 滚轮驱动多圈精密刻度，仪表指针、渐变进度弧和百分比读数同步变化，可用作数据或加载状态展示。 | 4.2 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="浮动图标栏" src="../packages/thumbnails/0dcd211c9a952a5e3b80e7c6d03d4bedc099060ffe051cd91be57fd957c02331.png" width="148"> | [浮动图标栏](../packages/presets/ui.hover-dock@1.0.1/README.md) · 新<br>`ui.hover-dock@1.0.1` | 指针经过时相邻图标成组抬起并让出空间，焦点名称随位置切换。五枚原创图标均为实时路径。 | 5 秒 · 14 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="跟随放大镜" src="../packages/thumbnails/dbf2e7e19fa0995483c28f4f9408ccf9f6794653d2be06c5aaf27a4bbace2dea.png" width="148"> | [跟随放大镜](../packages/presets/ui.type-loupe@1.0.1/README.md) · 新<br>`ui.type-loupe@1.0.1` | 圆形玻璃镜沿指针移动，在镜内重新排版放大文字和网格，刻度、十字准星与高光随镜片一起移动。 | 5 秒 · 14 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="纸飞机发送" src="../packages/thumbnails/4bbc729996904d8ad6588e5c72534d62de8e2973344edaf3067774e68f47fd76.png" width="148"> | [纸飞机发送](../packages/presets/ui.paper-send@1.0.1/README.md) · 新<br>`ui.paper-send@1.0.1` | 纸飞机从按钮出发，沿弧线翻转飞走，留下虚线航迹。按钮缩为圆形，勾线描完后回到原位。 | 3.8 秒 · 14 项<br>时间 / 点击 / 悬停<br>Canvas 2D |
| <img alt="液态玻璃" src="../packages/thumbnails/221e340a073f53a90767321bd2d429dd6d2d557f6f1c6a55dbc30558180bb55c.png" width="148"> | [液态玻璃](../packages/presets/ui.liquid-glass-card@1.1.1/README.md)<br>`ui.liquid-glass-card@1.1.1` | 实时采样下方已知图层，透过弧形边缘折射画面，指针驱动光泽与色散。 | 4 秒 · 23 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="磁吸按钮" src="../packages/thumbnails/fb4efa7bc6e416152e9b1491e1b8a0715d79cd188b6eab494bcc0f2c699aaffb.png" width="148"> | [磁吸按钮](../packages/presets/ui.magnetic-button@1.1.1/README.md)<br>`ui.magnetic-button@1.1.1` | 随指针产生磁吸位移与形变，按下后弹性回位，支持触控和键盘。 | 3 秒 · 18 项<br>时间 / 悬停 / 点击<br>Canvas 2D |
| <img alt="空间悬浮卡" src="../packages/thumbnails/4c9662089cea391f99a972ac6768d817bda9b8d56cce947853432c33227797e7.png" width="148"> | [空间悬浮卡](../packages/presets/ui.depth-hover-card@1.1.1/README.md)<br>`ui.depth-hover-card@1.1.1` | 一张带浮雕与分层天体插画的立体卡片，随指针改变透视和投影。 | 5 秒 · 19 项<br>时间 / 悬停<br>WebGL 2 |

## 光效 · 11 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="极光帷幕" src="../packages/thumbnails/92f23178936a77cbb91a448589f53c336454396cc3d6972ee452cfec5dd9e739.png" width="148"> | [极光帷幕](../packages/presets/fx.aurora-veil@1.0.1/README.md) · 新<br>`fx.aurora-veil@1.0.1` | 多层发光帘幕沿波谷垂落，细密的光柱与亮边相互穿插，上层随高度柔化，四周渐隐至透明。 | 8 秒 · 12 项<br>时间<br>WebGL 2 |
| <img alt="棱镜分光" src="../packages/thumbnails/62ae7ed1b2f19051c2d9bb12919997d4f9cde3b1f8804fb71dfbb7d7be27ebbf.png" width="148"> | [棱镜分光](../packages/presets/fx.spectrum-prism@1.0.1/README.md) · 新<br>`fx.spectrum-prism@1.0.1` | 细光线进入棱镜，沿第二个界面分解成七道颜色。旋转的玻璃切面、棱边高光和光尘协同变化。 | 5 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="花火绽放" src="../packages/thumbnails/d701b5c1a2cb1bf9166e4b13d08ac4ac0ee0fec4a315e9c809359c7918e4341c.png" width="148"> | [花火绽放](../packages/presets/fx.firework-bloom@1.0.1/README.md) · 新<br>`fx.firework-bloom@1.0.1` | 火花成束绽开后受到空气阻力和重力影响，余烬沿弧线缓慢下坠，远近烟花交错熄灭。 | 4.5 秒 · 12 项<br>时间<br>Canvas 2D |
| <img alt="流动地形网" src="../packages/thumbnails/6c8caccb05f1582f511612e434b82345ca6382c186a9763f9cdda54ccedcff33.png" width="148"> | [流动地形网](../packages/presets/fx.ridge-grid@1.0.1/README.md) · 新<br>`fx.ridge-grid@1.0.1` | 多条等深曲线构成立体地形，前后波峰依次抬升，穿过山脊的光带强调空间纵深。 | 6 秒 · 13 项<br>时间<br>Canvas 2D |
| <img alt="星跃隧道" src="../packages/thumbnails/c4a84a3bc940c56cbd955892d785b31ef94303d25813d1978978bce9c0786938.png" width="148"> | [星跃隧道](../packages/presets/fx.warp-field@1.0.1/README.md) · 新<br>`fx.warp-field@1.0.1` | 星屑按透视加速掠过镜头，远方聚成光点，近处拉出渐变尾线。指针可引导消失点。 | 4 秒 · 12 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="液态珠光" src="../packages/thumbnails/654af07905f283b015ad484ec50b751721c4a63554c44babf92567c38f443a89.png" width="148"> | [液态珠光](../packages/presets/fx.liquid-pearl@1.0.1/README.md) · 新<br>`fx.liquid-pearl@1.0.1` | 多颗半透明液珠随指针聚合、拉丝和分离，表面法线驱动双色反射与细亮的珠光边缘。 | 6 秒 · 13 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="镜头耀斑" src="../packages/thumbnails/ea39bfe3fbdebda2333367941a1a404e1ac52a4e8bd5c77bccd4e73916531015.png" width="148"> | [镜头耀斑](../packages/presets/fx.lens-flare@1.0.1/README.md) · 新<br>`fx.lens-flare@1.0.1` | 微小亮点带动横向蓝色光丝、光圈叶片和离轴鬼影，随光源相对中心的距离改变强度与间隔。 | 5.5 秒 · 12 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="彩带飘落" src="../packages/thumbnails/c3db273d2b662bbba1f49961d4633e94715227a8e7aa631df586b8403e0e6784.png" width="148"> | [彩带飘落](../packages/presets/fx.confetti-fall@1.0.1/README.md) · 新<br>`fx.confetti-fall@1.0.1` | 长卷带和短纸屑在独立风场中下落，围绕各自的轴翻转，纸带正反面交替受光。 | 5 秒 · 13 项<br>时间<br>Canvas 2D |
| <img alt="能量光束" src="../packages/thumbnails/2ede6534072861984433d690153df9938b472d4f91eaac14286effcb3c3ab88e.png" width="148"> | [能量光束](../packages/presets/fx.energy-beam@1.1.1/README.md)<br>`fx.energy-beam@1.1.1` | 沿曲线推进的高亮脉冲，叠加纤细光丝、渐隐辉光与飞溅火花。 | 3 秒 · 17 项<br>时间<br>Canvas 2D |
| <img alt="发光轨道" src="../packages/thumbnails/d014122d836721397c46e35981702b876bc20b8d92be463b903b68ae81bbff18.png" width="148"> | [发光轨道](../packages/presets/fx.luminous-rings@1.1.1/README.md)<br>`fx.luminous-rings@1.1.1` | 倾斜轨道在空间中互相穿越，沿每条轨道移动的弧光牵引一串光点。 | 5 秒 · 16 项<br>时间<br>WebGL 2 |
| <img alt="粒子流场" src="../packages/thumbnails/345e1473a6546710d7d851e3b3d8e9e5cd3d75f4a97ad394a7019bddc6d46c87.png" width="148"> | [粒子流场](../packages/presets/fx.particle-flow@1.1.1/README.md)<br>`fx.particle-flow@1.1.1` | 数千颗发光微粒沿起伏的噪声流线穿过画布，形成具有深度的丝带。 | 5 秒 · 17 项<br>时间<br>Canvas 2D |

## 场景 · 9 个

| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |
| --- | --- | --- | --- |
| <img alt="黑胶唱片" src="../packages/thumbnails/74eb83b16bc736119da56fcbf94e2f2b8e8c8ab14ca00615fa81d1d846ebabdf.png" width="148"> | [黑胶唱片](../packages/presets/scene.vinyl-sleeve@1.0.1/README.md) · 新<br>`scene.vinyl-sleeve@1.0.1` | 唱片从原创封套中滑出，压纹音槽、反射光带和圆标分层转动，封面文字与印刷图案均可编辑。 | 7 秒 · 16 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="落日山隘" src="../packages/thumbnails/7e95e7e0e827f90d90f47fbaf7937b45a67fd4f5aa625c007dfa5f78e750c32c.png" width="148"> | [落日山隘](../packages/presets/scene.sunset-pass@1.0.1/README.md) · 新<br>`scene.sunset-pass@1.0.1` | 多层山脊、松林和流云在画框内产生纵深视差，落日掠过山巅，鸟群按独立轨迹飞过。 | 8 秒 · 13 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="月相星图" src="../packages/thumbnails/753969cbe7e152ef959a5b6d0e54541fd77be53a241f92e612061c72412927be.png" width="148"> | [月相星图](../packages/presets/scene.lunar-atlas@1.0.1/README.md) · 新<br>`scene.lunar-atlas@1.0.1` | 用球面法线和程序化陨石坑绘制月球，照明从盈月过渡至新月。环形星图、卫星和标题可独立配置。 | 10 秒 · 14 项<br>时间<br>WebGL 2 |
| <img alt="航线地图" src="../packages/thumbnails/d991289dee572ddb04e333d28a5f3de94b056f5a4efacb99a1dcdd6f31407501.png" width="148"> | [航线地图](../packages/presets/scene.flight-path@1.0.1/README.md) · 新<br>`scene.flight-path@1.0.1` | 点阵陆地上方的飞机沿贝塞尔航线前进，已飞航程和虚线计划路径分色显示，起终点各有独立标注。 | 6 秒 · 17 项<br>时间 / 滚动<br>Canvas 2D |
| <img alt="花瓣时钟" src="../packages/thumbnails/f07c44e2f153c71034925c111aad3fed93339da9dfbb97f240dd19c835f386be.png" width="148"> | [花瓣时钟](../packages/presets/scene.petal-clock@1.0.1/README.md) · 新<br>`scene.petal-clock@1.0.1` | 两圈花瓣像机械擒纵装置一样交错开合，细刻度和三根指针根据图层起点与经过时间精确运行。 | 10 秒 · 16 项<br>时间<br>Canvas 2D |
| <img alt="镜面扭结" src="../packages/thumbnails/21de8bfc0210edb1b15e3ad9e3726d1af8fc2e3558c791b35b550face0ed8e1a.png" width="148"> | [镜面扭结](../packages/presets/scene.chrome-knot@1.0.1/README.md) · 新<br>`scene.chrome-knot@1.0.1` | 连续管面构成三维扭结，转动时棚灯反射沿曲面滑过。可切换几何拓扑，鼠标控制观察角度。 | 7 秒 · 13 项<br>时间 / 悬停<br>WebGL 2 |
| <img alt="产品演示窗口" src="../packages/thumbnails/276d12744232504c0d553b8ebdc635c103a4339092593cdbe2d4131ea13a547a.png" width="148"> | [产品演示窗口](../packages/presets/scene.product-window@1.0.1/README.md) · 新<br>`scene.product-window@1.0.1` | 数据窗口从透视角度展开，曲线逐段绘制，指针沿采样点移动并弹出读数。可自定义标题、数据和配色。 | 6 秒 · 16 项<br>时间 / 悬停<br>Canvas 2D |
| <img alt="产品环绕" src="../packages/thumbnails/80dbedf9be7af058e444edb5127fd7317a1e879c165e3c1699ed2e2ccf5cc558.png" width="148"> | [产品环绕](../packages/presets/scene.product-orbit@1.1.1/README.md)<br>`scene.product-orbit@1.1.1` | 程序化建模的随身声音控制器，具备材质、灯光、旋钮与环绕相机。 | 6 秒 · 18 项<br>时间<br>WebGL 2 |
| <img alt="滚动叙事" src="../packages/thumbnails/27d627169f0c7716d7e6a7c00d3bccd4ab88e3e2cde844a548fbda0cb32a78b6.png" width="148"> | [滚动叙事](../packages/presets/scene.scroll-reveal@1.1.1/README.md)<br>`scene.scroll-reveal@1.1.1` | 滚动穿过三个程序化景观章节，远山、太阳、波纹和标题按景深错开。 | 6 秒 · 18 项<br>时间 / 滚动<br>Canvas 2D |

图鉴由 `node scripts/catalog.mjs` 按内置索引生成。新组件的制作、测试与登记见 [组件协议](PROTOCOL.md)。内置原创组件的使用范围见[项目许可](../LICENSE)。
