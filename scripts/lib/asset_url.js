'use strict';
const resourceUrl = require('./resource_url');

module.exports = function assetUrl(resource, extension = '') {
  if (extension && !/[?#]/.test(resource) && !resource.endsWith(extension)) resource += extension;
  const url = resourceUrl.call(this, resource);
  if (/^(?:https?:)?\/\//.test(url) || /[?#]/.test(url)) return url;
  return `${url}?__material_hash__`;
};
