'use strict';
const { createHash } = require('node:crypto');

async function readSource(source) {
  if (typeof source === 'function') {
    source = await (source.length ? new Promise((resolve, reject) => {
      source((error, result) => error ? reject(error) : resolve(result));
    }) : source());
  }
  if (source && typeof source[Symbol.asyncIterator] === 'function') {
    const chunks = [];
    for await (const chunk of source) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks).toString();
  }
  if (Buffer.isBuffer(source)) return source.toString();
  if (typeof source === 'object') return JSON.stringify(source);
  return typeof source === 'string' ? source : '';
}

async function rewrite(hexo, html, hashes = new Map()) {
  const matches = [...html.matchAll(/([^\s"'<>]+)\?(?:__material_hash__|v=[a-f0-9]{16})/g)];
  const replacements = await Promise.all(matches.map(async ([match, url]) => {
    if (/^(?:https?:)?\/\//.test(url)) return match;
    let pathname = decodeURI(new URL(url, hexo.config.url).pathname);
    const root = hexo.config.root;
    if (pathname.startsWith(root)) pathname = pathname.slice(root.length);
    pathname = pathname.replace(/^\//, '');
    if (!hashes.has(pathname)) {
      const source = hexo.route.get(pathname);
      hashes.set(pathname, source ? readSource(source).then(content => createHash('sha256').update(content).digest('hex').slice(0, 16)) : Promise.resolve(null));
    }
    const hash = await hashes.get(pathname);
    if (!hash && match.endsWith('__material_hash__')) throw new Error(`Missing generated theme asset: ${url}`);
    return hash ? `${url}?v=${hash}` : match;
  }));
  let index = 0;
  return html.replace(/([^\s"'<>]+)\?(?:__material_hash__|v=[a-f0-9]{16})/g, () => replacements[index++]);
}

module.exports = function installFingerprints(hexo) {
  const route = hexo.route;
  const set = route.set;
  let ready = Promise.resolve();
  let release;
  let hashes = new Map();
  hexo.on('generateBefore', () => {
    hashes = new Map();
    ready = new Promise(resolve => { release = resolve; });
  });
  hexo.on('generateAfter', () => { release(); });

  // Watch starts writing at route.set. Transform its data before that first update,
  // because a second route.set can be discarded while Hexo holds the file's write lock.
  route.set = function (name, value) {
    const pathname = route.format(name);
    hashes.delete(pathname);
    if (value == null || !/\.html$/.test(pathname)) return set.call(this, name, value);
    const entry = value && typeof value === 'object' && value.data != null ? value : { data: value };
    const source = entry.data;
    return set.call(this, name, { ...entry, data: async () => {
      // Asset routes are complete only after every generator has registered its output.
      await ready;
      return rewrite(hexo, await readSource(source), hashes);
    } });
  };
};
module.exports.rewrite = rewrite;
