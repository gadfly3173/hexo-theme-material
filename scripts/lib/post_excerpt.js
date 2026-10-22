'use strict';
const { stripHTML } = require('hexo-util');
const { decodeHTML } = require('entities');
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

module.exports = function summarizePost(post = {}, length = 80) {
  const requested = Number(length);
  const limit = Number.isFinite(requested) && requested >= 1 ? Math.floor(requested) : 80;
  const html = post.excerpt || post.content || '';
  // Truncating markup first can consume the entire preview inside a long tag.
  const text = decodeHTML(stripHTML(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/(?:p|div|h[1-6]|li|pre)>|<br\s*\/?\s*>/gi, ' '))).replace(/\s+/g, ' ').trim();
  const characters = [];
  // Stop segmenting once the preview is full, even for very long articles.
  for (const part of segmenter.segment(text)) {
    if (characters.length === limit) return characters.slice(0, limit - 1).join('') + '…';
    characters.push(part.segment);
  }
  return text;
};
