'use strict';
const fs = require('node:fs');
const path = require('node:path');
const resourceUrl = require('./lib/resource_url');
const jsonScript = require('./lib/json_script');

const assetHelpers = {
  jsHex: require('./lib/js_hex'),
  jsLsload: require('./lib/js_lsload'),
  cssLsload: require('./lib/css_lsload'),
  asset_url: require('./lib/asset_url')
};
for (const [name, helper] of Object.entries(assetHelpers)) {
  hexo.extend.helper.register(name, function (...args) {
    return helper.apply(hexo, args);
  });
}
hexo.extend.helper.register('json_script', jsonScript);
hexo.extend.helper.register('material_colors', require('./lib/material_colors'));
hexo.extend.helper.register('post_excerpt', require('./lib/post_excerpt'));
hexo.extend.helper.register('thumbnail_url', require('./lib/thumbnail_url'));
hexo.extend.helper.register('share_url', require('./lib/share_url'));
hexo.extend.helper.register('resource_url', function (resource) { return resourceUrl.call(hexo, resource); });
hexo.extend.helper.register('timeline_groups', function (posts) {
  return require('./lib/timeline_groups')(posts, value => this.date(value, 'YYYY'));
});
hexo.extend.helper.register('themeScript', name => {
  const source = fs.readFileSync(path.join(hexo.theme_dir, 'source/js', name), 'utf8');
  return `<script>${source.replace(/<\/script/gi, '<\\/script')}</script>`;
});
hexo.extend.helper.register('absolute_url', resource => {
  try {
    const url = resourceUrl.call(hexo, resource || '');
    const absolute = new URL(url, hexo.config.url);
    return /^https?:$/.test(absolute.protocol) ? absolute.href : undefined;
  } catch (error) { return undefined; }
});
require('./lib/fingerprint')(hexo);
