'use strict';
const { escapeHTML } = require('hexo-util');
const assetUrl = require('./asset_url');

module.exports = function cssHelper(...files) {
  return files.flat(Infinity).map(file => {
    const resource = typeof file === 'string' ? file : file.path;
    return `<link rel="stylesheet" href="${escapeHTML(assetUrl.call(this, resource, '.css')).replace(/&#x2F;/g, '/')}">`;
  }).join('\n');
};
