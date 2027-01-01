# Material Design 3

主题的 Paradox、Isolation 以及图库共用 Material Design 3 色彩、字体、间距与形状令牌。首页采用文章阅读流和辅助栏，导航、卡片、搜索栏、目录、分页、外观分段按钮、时间线、标签和友链使用同一套组件比例。

## 布局与尺寸

顶栏为 64px；图标为 24px，图标按钮点击区为 48px；导航轨道宽 80px；搜索栏高 56px；普通文章卡片使用 12px 圆角、16/24px 标题和 14/20px 摘要。随机封面缩为辅助缩略图，文章标题与摘要占主要空间。

320px 手机布局先展示站点标题和搜索，再进入文章流；600px 起提供导航轨道；1200px 起把搜索、作者和每日图片放入 320px 辅助栏。首页主体最大 1200px，纯归档列表另限宽 840px。时间线的日期与文章沿单一阅读方向排列。

文章仅由外层面板控制宽度：中小窗口随可用空间收缩，1200px 起使用 `clamp(960px, 76vw, 1280px)`，适应桌面和带鱼屏。标题、作者栏、段落、引用、代码与表格共享同一列和相同的左右内边距；正文子元素不再单独限宽居中。窄屏内边距为 24px，600px 起为 32px；超宽代码和表格在组件内横向滚动。中文正文使用 16/28px。

侧栏中的联系方式、归档和分类使用原生 `details`，可用 Enter 或空格展开。归档按月倒序排列，月份格式由语言文件的 `sidebar.archive_format` 控制。简体和繁体中文使用 `YYYY年M月`，例如「2026年8月」。`img.sidebar_header` 指定侧栏头图，留空时只显示主题表面色。

在小于 1200px 的窗口中，目录和回顶按钮横排在底部操作栏，避免单个按钮遮住行尾。宽屏文章页将它们放在正文右侧。搜索结果最多显示三行摘要，在输入框或结果链接上按 Escape 可关闭结果并回到输入框。

评论区使用实际挂载的 `md3-comments` 容器，与正文共享 24/32px 两侧留白，并以表面色和分隔线区分。`disqus` 在文章打开时加载评论，`disqus_click` 等待读者点击“阅读评论”才请求嵌入脚本，脚本加载失败后可再次点击。两种模式共用布局，内容随容器收缩，宽屏最大 960px 并居中。iframe 保留原生字号与 Disqus 动态设置的高度，不使用缩放或固定高度。

分页使用独立组件，箭头与页码均为 48px 点击区，当前页使用 40px 色调背景。七页以内完整显示页码，更多页数显示首尾、当前页附近的页码及省略号；首尾箭头在不可用时置灰。分页所在列不足 496px 时展示上一页、当前页/总页数、下一页，保持单行；翻页均使用原生链接，无 JavaScript 时仍可使用。

Roboto 400/500/700 默认使用主题内置字体，`fonts.family` 控制正文和组件的字体顺序；`fonts.use` 仍可选择 `google`、`baomitu`、`ustc`、`catnet` 或 `custom` 提供方。图库的缩略图标题与灯箱说明使用配对的表面色和文字色。用 Tab 选中缩略图，按 Enter 打开灯箱，按 Escape 关闭并回到原图链接。详细的调查和方案审查见 [设计说明](./MATERIAL3-DESIGN.md)。

## 配色与外观

在主题 `_config.yml` 中设置：

```yaml
material_design:
    seed_color: "#0097A7"

default_theme_color: dark
```

`seed_color` 接受 `#RRGGBB` 或 `#RGB`；留空时沿用 `uiux.theme_color`，无效值回退到青色。Google 官方 Material Color Utilities 在 Hexo 构建时生成明暗两套 Tonal Spot 色板，不向浏览器发送配色库。修改种子色后重新生成站点即可。

`default_theme_color` 支持 `light`、`dark`、`system`。Paradox 在小于 600px 的移动端将外观设置收进汉堡菜单，顶栏不显示主题切换；600px 起保留顶栏快捷按钮。抽屉内可选择浅色、深色或跟随系统；选择会保存在本地，并同步到其他标签页。图库和 Isolation 顶部也提供外观按钮。浏览器工具栏颜色随当前表面色同步。页面首次加载时，在控件渲染后同步图标和选项，避免重复触发图表重绘。

MD3 的表面、边框、按钮、链接和文本颜色由种子色统一生成。旧版 `theme_sub_color`、`hyperlink_color`、`button_color`、`android_chrome_color` 和 `background.purecolor` 不再独立控制这些组件；`background.bgimg` 和 Bing 背景配置仍可使用。组件优先用表面色阶表达层次，旧版 `card_elevation` 不再决定其阴影。

## 开发与验证

`source/css/material3.css` 管理组件样式，`layout/_partial/material-tokens.ejs` 输出配色变量。旧 MDL 样式、Markdown 排版、进度条和社交图标由 `legacy-styles.ejs` 导入 `material-legacy` cascade layer，组件样式独立控制尺寸和布局。首页与文章页共用 `share-links.ejs`，分别传入站点和文章的标题与地址。分享服务由 `sns_share` 控制，已移除[停止服务的 Google+ 分享](https://developers.google.com/%2B/integrations-shutdown)。分享、标签和站点菜单使用 `menus.js` 管理的原生浮层：112–280px 宽度、4px 圆角、surface-container 表面与二级阴影。触屏保留 MD3 基准的 48px 最小行高和 16/24px 文字；支持悬停的精确指针使用主题定制的紧凑密度：32px 最小行高、14/20px 文字、上下各 6px 内边距。密度依据输入设备判断，触屏大窗口仍保留触控尺寸；长标签可换行。横屏高度不足时，导航轨道可独立滚动。目录和回顶按钮在页脚前保留空间，避免覆盖翻页链接。二维码使用独立信息弹层，目录使用可滚动导航，并采用相同的行高密度；三者均在窗口内自动选择展开方向，不被文章卡片裁切。支持 Escape、点击外部、菜单方向键、Home/End、字符查找及焦点恢复；键盘焦点使用 2px 内描边，无 Popover API 时回退到固定定位。

旧样式导入与当前 MD3 样式均经过第一方资源指纹处理，配置旧版主题 CDN 时也使用当前本地 MD3 样式。

在博客根目录运行 `npm run check`，检查模板、配置、单元覆盖率、站点构建、资源指纹和 Playwright 浏览器回归。浏览器回归覆盖根目录与 `/blog/` 子目录、320–3440px 窗口、正文对齐与宽度增长、宽代码与表格、首屏文章位置、按钮边界、短屏弹层、明暗外观、键盘导航与文字对比度，并在 `test-results/` 生成预览截图。

设计参考：[色彩角色](https://m3.material.io/styles/color/the-color-system)、[排版](https://m3.material.io/styles/typography/applying-type)、[Material Web 菜单](https://material-web.dev/components/menu/)、[Material Color Utilities](https://github.com/material-foundation/material-color-utilities)。
