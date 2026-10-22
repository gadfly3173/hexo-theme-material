'use strict';
// HTML parsers recognize closing script tags even inside JSON strings.
module.exports = value => JSON.stringify(value).replace(/</g, '\\u003c')
  .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
