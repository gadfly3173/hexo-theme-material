'use strict';

module.exports = function composeShareLink(destination, parameters) {
  const link = new URL(destination);
  for (const [name, value] of Object.entries(parameters)) {
    if (value != null) link.searchParams.set(name, String(value));
  }
  return link.href;
};
