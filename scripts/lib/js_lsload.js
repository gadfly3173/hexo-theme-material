'use strict';
const assetUrl = require('./asset_url');
const jsonScript = require('./json_script');

module.exports = function jsHelper(...files) {
  return files.flat(Infinity).map(file => {
    const resource = typeof file === 'string' ? { path: file, key: file } : file;
    const url = assetUrl.call(this, resource.path, '.js');
    const fallback = resource.fallback ? assetUrl.call(this, resource.fallback, '.js') : null;
    return `<script>lsloader.load(${jsonScript(resource.key)},${jsonScript(url)},true,${jsonScript(fallback)})</script>`;
  }).join('\n');
};
