const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { Readable } = require('node:stream');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const themeDir = path.resolve(__dirname, '..');

test('post metadata survives quotes, newlines and script delimiters', () => {
  const html = ejs.render(fs.readFileSync(path.join(themeDir, 'layout/_partial/structured-data.ejs'), 'utf8'), {
    is_home: () => false, is_post: () => true,
    page: { title: 'A "quoted" </script> title\n', path: 'post/', date: new Date('2026-01-01'), updated: new Date('2026-02-01') },
    path: 'post/', config: { title: 'Blog', author: 'Author', url: 'https://example.org/blog', root: '/blog/', description: 'Description' },
    theme: { head: { high_res_favicon: '/logo.png', apple_touch_icon: '/logo.png' }, img: { avatar: '/avatar.png' } },
    url_for: p => '/blog/' + p, full_url_for: p => 'https://example.org/blog/' + p,
    absolute_url: p => new URL(p, 'https://example.org/blog/').href,
    strip_html: value => value,
    json_script: value => JSON.stringify(value).replace(/</g, '\\u003c')
  });
  const data = JSON.parse(html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
  assert.equal(data.headline, 'A "quoted" </script> title\n');
  assert.equal(data.datePublished, '2026-01-01T00:00:00.000Z');
});

test('generated CSS fingerprint follows rendered content', async () => {
  const fingerprint = require('../scripts/lib/fingerprint').rewrite;
  const routes = new Map([['css/style-dark.css', 'body{color:white}'], ['index.html', '<link href="/blog/css/style-dark.css?__material_hash__">']]);
  const hexo = { config: { url: 'https://example.org/blog/', root: '/blog/' }, route: {
    list: () => [...routes.keys()], get: key => routes.has(key) ? Readable.from([routes.get(key)]) : undefined, set: (key, value) => routes.set(key, value)
  } };
  const first = await fingerprint(hexo, routes.get('index.html'));
  assert.match(first, /\?v=[a-f0-9]{16}/);
  routes.set('index.html', '<link href="/blog/css/style-dark.css?__material_hash__">');
  routes.set('css/style-dark.css', 'body{color:black}');
  assert.notEqual(first, await fingerprint(hexo, routes.get('index.html')));
});

test('CSS remains available with JavaScript disabled', () => {
  const helper = require('../scripts/lib/css_lsload');
  assert.match(helper.call({ config: { url: 'https://example.org/', root: '/' } }, 'css/style-dark.css'), /^<link rel="stylesheet"/);
  const layout = fs.readFileSync(path.join(themeDir, 'layout/layout.ejs'), 'utf8');
  assert.doesNotMatch(layout, /<html[^>]*display:\s*none/);
});

test('theme CDN configuration retains the current local appearance and dark styles', () => {
  const yaml = require('js-yaml');
  const theme = yaml.load(fs.readFileSync(path.join(themeDir, '_config.template.yml'), 'utf8'));
  const config = { url: 'https://example.org/', root: '/', title: 'Blog', description: 'Theme regression site', language: 'en', feed: { type: 'atom' } };
  theme.vendors.materialcdn = 'https://cdn.example.org/material';
  const css = require('../scripts/lib/css_lsload');
  const html = ejs.render(fs.readFileSync(path.join(themeDir, 'layout/_partial/head.ejs'), 'utf8'), {
    config, theme, page: { path: 'post/', title: 'Article' }, path: 'post/', site: { data: {} },
    is_home: () => false, is_post: () => false, is_archive: () => false,
    is_category: () => false, is_tag: () => false,
    themeScript: () => '', partial: name => name === '_partial/legacy-styles'
      ? ejs.render(fs.readFileSync(path.join(themeDir, 'layout/_partial/legacy-styles.ejs'), 'utf8'), {
        theme, page: {}, asset_url: resource => require('../scripts/lib/asset_url').call({ config }, resource)
      }) : '', jsLsload: () => '',
    url_for: resource => '/' + resource, absolute_url: resource => new URL(resource, config.url).href,
    cssLsload: (...args) => css.call({ config }, ...args)
  });
  assert.match(html, /@import url\("\/css\/style.css\?__material_hash__"\) layer\(material-legacy\)/);
  assert.match(html, /@import url\("\/css\/style-dark.css\?__material_hash__"\) layer\(material-legacy\)/);
  assert.match(html, /href="\/css\/material3.css\?__material_hash__"/);
  assert.doesNotMatch(html, /cdn.example.org\/material\/css\/style/);
});

test('asset helpers preserve external URLs, nested lists and script-safe literals', () => {
  const context = { config: { url: 'https://example.org/blog/', root: '/blog/' } };
  const css = require('../scripts/lib/css_lsload');
  assert.match(css.call(context, [{ path: 'css/style' }, 'https://cdn.example.org/theme.css']), /\/blog\/css\/style.css\?__material_hash__/);
  const asset = require('../scripts/lib/asset_url');
  assert.equal(asset.call(context, 'js/lib.js?config=true'), '/blog/js/lib.js?config=true');
  const js = require('../scripts/lib/js_lsload');
  const html = js.call(context, [[{ key: 'lib', path: 'https://cdn.example.org/lib.js', fallback: 'js/lib.js' }]], 'js/next');
  assert.match(html, /"\/blog\/js\/lib.js\?__material_hash__"/);
  assert.match(html, /"\/blog\/js\/next.js\?__material_hash__"/);
  const tag = require('../scripts/lib/js_hex');
  assert.match(tag.call(context, ['js/first', 'js/second.js']), /<script src="\/blog\/js\/first.js/);
  const json = require('../scripts/lib/json_script');
  assert.equal(JSON.parse(json('</script>\u2028\u2029')), '</script>\u2028\u2029');
  assert.doesNotMatch(json('</script>'), /</);
});

test('fingerprints update cached HTML and reject missing generated assets', async () => {
  const fingerprint = require('../scripts/lib/fingerprint').rewrite;
  const routes = new Map([['css/theme.css', 'a{}'], ['index.html', '<link href="/css/theme.css?v=0000000000000000"><script src="https://cdn.example.org/a.js?v=0000000000000000"></script><a href="/unknown.js?v=0000000000000000">']]);
  const hexo = { config: { url: 'https://example.org/', root: '/' }, route: {
    list: () => [...routes.keys()], get: key => routes.has(key) ? Readable.from([routes.get(key)]) : undefined, set: (key, value) => routes.set(key, value)
  } };
  const html = await fingerprint(hexo, routes.get('index.html'));
  assert.doesNotMatch(html, /theme.css\?v=0000000000000000/);
  assert.match(html, /https:\/\/cdn.example.org\/a.js\?v=0000000000000000/);
  routes.set('index.html', '<link href="/missing.css?__material_hash__">');
  await assert.rejects(fingerprint(hexo, routes.get('index.html')), /Missing generated theme asset/);
});

test('registered helpers share canonical sources and normalize absolute URLs once', async () => {
  const helpers = new Map();
  const filters = new Map();
  const hexo = { on() {}, theme_dir: themeDir, config: { url: 'https://example.org/blog/', root: '/blog/' },
    extend: { helper: { register: (name, callback) => helpers.set(name, callback) }, filter: { register: (name, callback) => filters.set(name, callback) } },
    route: { list: () => [], set() {} }
  };
  const filename = path.join(themeDir, 'scripts/helper.js');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), { hexo, URL, require: createRequire(filename) }, { filename });
  assert.equal(helpers.get('absolute_url')('/blog/post/'), 'https://example.org/blog/post/');
  assert.equal(helpers.get('absolute_url')('/avatar.png'), 'https://example.org/blog/avatar.png');
  assert.equal(helpers.get('absolute_url')('//cdn.example.org/img.png'), 'https://cdn.example.org/img.png');
  assert.equal(helpers.get('absolute_url')('javascript:alert(1)'), undefined);
  assert.equal(helpers.get('absolute_url')('http://%'), undefined);
  assert.match(helpers.get('themeScript')('lsloader.js'), /const loader = window.lsloader/);
  assert.match(helpers.get('jsLsload')('js/site.js'), /lsloader.load/);
  assert.match(helpers.get('cssLsload')('css/style.css'), /stylesheet/);
  assert.match(helpers.get('jsHex')('js/site.js'), /<script src/);
  assert.match(helpers.get('asset_url')('js/site.js'), /__material_hash__/);
  assert.equal(helpers.get('post_excerpt')({ content: 'Preview' }), 'Preview');
  assert.equal(helpers.get('timeline_groups').call({ date: () => '2026' }, [{ date: '2025-12-31T23:30:00Z' }])[0].year, '2026');
  assert.equal(filters.has('after_generate'), false);
});
