# Bundled libraries

`source/js/vendor/` contains third-party assets retained from the theme distribution:
jQuery, Material Design Lite and Bootstrap, Mermaid, Lazy Load, NProgress,
SmoothScroll, Prettify, Hanabi, MathJax, Valine, and the gallery bundle.

Theme behavior lives in `source/js/`. Edit those sources directly; Hexo
minifies JavaScript during generation. Do not maintain additional `.min.js` copies
of first-party sources or paste the loader into EJS templates. Critical inline
scripts are read from their canonical source by the `themeScript` helper.

When upgrading a library, preserve its copyright/license notices and exercise
the browser regressions before deployment.

The gallery application's bootstrap is extracted into `source/js/gallery.js`.
Load the local vendor plugins first, then the application; the original combined
CDN bundle initializes its application before all plugins are registered when
jQuery's ready event has already fired.

Queued CDN scripts must allow CORS so the loader can fetch their source safely.
Every bundled CDN option includes a local backup. The loader aborts a failed
request before fetching that backup; it never retries with an executable network
script tag, whose code could run after a timeout and overwrite the backup.
