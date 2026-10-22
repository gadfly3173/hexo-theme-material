'use strict';
const { url_for } = require('hexo-util');

module.exports = function keepResourceRooted(resource = '') {
  const root = this.config.root;
  if (root !== '/' && typeof resource === 'string' && resource.startsWith(root)) resource = resource.slice(root.length);
  return url_for.call(this, resource, { relative: false });
};
