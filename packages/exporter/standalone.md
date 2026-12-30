# VibeMotion · 独立源码

直接打开 index.html。所有运行资源随包提供。独立预览网页使用深色页面衬底，Canvas 的透明区域仍是透明的。空格播放或暂停。交互画布聚焦后还可用回车触发点击、方向键驱动滚动、Esc 回到预设曲线。

入口是 main.mjs，开箱可用的浏览器构建是 vibemotion.js。每个 presets 子目录中的 index.mjs 为组件实现。scene.json 是带版本、参数和素材的方案。修改源码或方案后，在本目录运行 `npm ci --ignore-scripts` 和 `npm run build`。安装需要 npm 仓库或本地缓存。如网络不可用，已有的浏览器构建可以直接用。仅修改 config.js 可以直接刷新页面预览，重新构建会从 scene.json 更新它。

## 网页嵌入

复制 vibemotion.js 和 config.js 到自己的网页，按下面的顺序挂载。页面应当允许 data: 字体和图片。字体样式已限定在渲染器内。

```html
<canvas id="motion" width="1280" height="720" tabindex="0" style="width:100%;height:auto"></canvas>
<script src="./vibemotion.js"></script>
<script src="./config.js"></script>
<script type="module">
  const el = document.querySelector('#motion')
  const player = await VibeMotion.mount(el, VibeMotionProject)
  const first = player.project.layers[0]
  const remove = VibeMotion.bindInteractions(el, player, {
    layer: first.uid, triggers: VibeMotion.triggers[first.id + '@' + first.version]
  })
  player.setTime(0.8)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) player.play()
  // 更新第一层参数时传入 manifest 允许的字段
  // await player.setParams({speed: 1.25})
  // 卸载时调用 remove() 和 player.dispose()
</script>
```

每次挂载拥有自己的时钟及资源。可使用 pause()、play()、setTime(秒)、resize(宽, 高, 像素比)、setProject(方案)、dispose()。组件清单记录了范围、默认值、触发方式和限制。含用户素材的方案也包含其嵌入数据，交付他人前请核对授权。

所有人均可免费使用 VibeMotion 和内置原创组件制作自己的网页、视频等作品。旧版组件保留原始版本指纹，其中 LicenseRef-Project 的适用范围以项目的公开使用说明为准。第三方依赖、字体和自行导入的素材遵循各自许可。

[查看 VibeMotion 使用许可](https://github.com/xiat1370-code/VibeMotion/blob/main/LICENSE)

## 随包组件
