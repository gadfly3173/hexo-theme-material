const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { Readable } = require('node:stream');
const { createHash } = require('node:crypto');
const Router = require('hexo/dist/hexo/router');
const generate = require('hexo/dist/plugins/console/generate');
const install = require('../scripts/lib/fingerprint');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const digest = value => createHash('sha256').update(value).digest('hex').slice(0, 16);
async function read(route, name) {
  const chunks = [];
  for await (const chunk of route.get(name)) chunks.push(chunk);
  return Buffer.concat(chunks).toString();
}

test('watch writes only HTML carrying the final asset hash, including cached HTML', async t => {
  await fs.mkdir(path.resolve('.cache'), { recursive: true });
  const directory = await fs.mkdtemp(path.resolve('.cache/watch-regression-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const cache = new Map();
  const hexo = Object.assign(new EventEmitter(), {
    route: new Router(), public_dir: directory + path.sep,
    config: { url: 'https://example.org/blog/', root: '/blog/' },
    log: { info() {}, error(error) { throw error; } },
    model: () => ({ findById: id => cache.get(id), save: async entry => cache.set(entry._id, entry), filter: fn => [...cache.values()].filter(fn) })
  });
  install(hexo);
  const markup = '<script src="/blog/js/watch.js?__material_hash__"></script>';
  async function cycle(revision, html = markup) {
    hexo.emit('generateBefore');
    // Start the watched HTML write before the new asset route becomes available.
    hexo.route.set('index.html', async () => { await delay(25); return html; });
    await delay(10);
    hexo.route.set('js/watch.js', `window.revision=${revision}`);
    hexo.emit('generateAfter');
  }
  hexo.watch = () => cycle(1);
  await generate.call(hexo, { watch: true, bail: true });
  const first = await fs.readFile(path.join(directory, 'index.html'), 'utf8');
  assert.ok(first.includes(digest('window.revision=1')));
  const writes = [];
  hexo.route.on('update', name => { if (name === 'index.html') writes.push(read(hexo.route, name)); });
  await cycle(2, first);
  assert.equal(writes.length, 1);
  assert.ok((await writes[0]).includes(digest('window.revision=2')));
  await delay(100);
  const disk = await fs.readFile(path.join(directory, 'index.html'), 'utf8');
  assert.ok(disk.includes(digest('window.revision=2')));
  assert.doesNotMatch(disk, /__material_hash__/);
});

test('HTML route wrappers preserve callback, buffer, stream and modified contracts', async () => {
  const hexo = Object.assign(new EventEmitter(), { route: new Router(), config: { url: 'https://example.org/', root: '/' } });
  install(hexo);
  assert.throws(() => hexo.route.set('invalid.html', null), /data is required/);
  hexo.route.set('object.html', { ok: true });
  assert.equal(await read(hexo.route, 'object.html'), '{"ok":true}');
  hexo.route.set('empty.html', () => undefined);
  assert.equal(await read(hexo.route, 'empty.html'), '');
  hexo.route.set('a.js', 'alert(1)');
  const html = '<script src="/a.js?__material_hash__"></script>';
  const sources = [html, Buffer.from(html), () => Readable.from([html]), callback => callback(null, html)];
  for (const [index, data] of sources.entries()) {
    const name = `${index}.html`;
    assert.equal(hexo.route.set(name, { data, modified: false }), hexo.route);
    assert.equal(hexo.route.isModified(name), false);
    assert.ok((await read(hexo.route, name)).includes(digest('alert(1)')));
  }
  hexo.route.set('a.js', 'alert(2)');
  assert.ok((await read(hexo.route, '0.html')).includes(digest('alert(2)')));
  hexo.route.set('error.html', callback => callback(new Error('render failed')));
  await assert.rejects(read(hexo.route, 'error.html'), /render failed/);
});
