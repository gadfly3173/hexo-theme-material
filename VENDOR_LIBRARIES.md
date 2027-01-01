# Bundled libraries

`source/js/vendor/` contains third-party assets retained from the theme distribution:
jQuery, Material Design Lite and Bootstrap, Mermaid, NProgress,
SmoothScroll, Prettify, Hanabi, MathJax, Valine, and the gallery bundle.

Theme behavior lives in `source/js/`. Edit those sources directly; Hexo
minifies JavaScript during generation. Do not maintain additional `.min.js` copies
of first-party sources or paste the loader into EJS templates. Critical inline
scripts are read from their canonical source by the `themeScript` helper.

When upgrading a library, preserve its copyright/license notices and exercise
the browser regressions before deployment.

`@material/material-color-utilities` 0.3.0 (Apache-2.0) generates Material Design 3
Tonal Spot color roles during the Hexo build. It is a Node dependency in the theme
and site manifests, rather than a browser asset. Version 0.3.0 is pinned because
0.4.0 contains extensionless ESM imports that Node.js cannot resolve directly.

The monochrome Codeberg, GitLab, and X icons in `source/img/footer/` come from
[Simple Icons](https://github.com/simple-icons/simple-icons), distributed under
[CC0 1.0](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md):
[Codeberg source](https://github.com/simple-icons/simple-icons/blob/develop/icons/codeberg.svg),
[GitLab source](https://github.com/simple-icons/simple-icons/blob/develop/icons/gitlab.svg),
[X source](https://github.com/simple-icons/simple-icons/blob/develop/icons/x.svg).
The Isolation header uses the local X and Codeberg SVG masks and the bundled Font Awesome GitLab glyph.

`source/fonts/MaterialIcons-Regular.woff2` and `.ttf` are the Material Icons
ligature font (Apache-2.0) from
[google/material-design-icons](https://github.com/google/material-design-icons) /
[Google Fonts](https://fonts.google.com/icons), refreshed to the v145 glyph set so
modern names such as `dark_mode`, `light_mode` and `qr_code_2` resolve;
`MaterialIcons-Regular.codepoints` documents the covered names. The woff2 copy is
preloaded from `head.ejs` and `material-icons.css` declares `font-display: block`
to limit flashes of raw ligature names during font loading.

The gallery application's bootstrap is extracted into `source/js/gallery.js`.
Load the local vendor plugins first, then the application; the original combined
CDN bundle initializes its application before all plugins are registered when
jQuery's ready event has already fired.

Queued CDN scripts must allow CORS so the loader can fetch their source safely.
Every bundled CDN option includes a local backup. The loader aborts a failed
request before fetching that backup; it never retries with an executable network
script tag, whose code could run after a timeout and overwrite the backup.
