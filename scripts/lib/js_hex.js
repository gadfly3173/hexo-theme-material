'use strict';
const assetUrl = require('./asset_url');
const { escapeHTML } = require('hexo-util');

module.exports = function scriptTags(...files) {
  return files.flat(Infinity).map(file =>
    `<script src="${escapeHTML(assetUrl.call(this, file, '.js')).replace(/&#x2F;/g, '/')}"></script>`
  ).join('\n');
};
