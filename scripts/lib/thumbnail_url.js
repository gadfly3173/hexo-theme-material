'use strict';
const resourceUrl = require('./resource_url');

module.exports = function chooseThumbnail(post) {
  if (post.thumbnail) return resourceUrl.call(this, post.thumbnail);
  const amount = Math.max(1, Math.floor(Number(this.theme.thumbnail.random_amount) || 1));
  const index = Math.floor(Math.random() * amount) + 1;
  return resourceUrl.call(this, `${this.theme.img.random_thumbnail}${index}.png`);
};
