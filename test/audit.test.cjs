const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const yaml = require('js-yaml');
const { JSDOM } = require('jsdom');
const { url_for } = require('hexo-util');
const root = path.resolve(__dirname, '..');
function context() {
  const config = { url: 'https://example.org/blog/', root: '/blog/', title: 'Blog', author: 'A & B', language: 'zh-CN', description: 'Site description', feed: { type: 'atom' } };
  return { config, theme: yaml.load(fs.readFileSync(path.join(root, '_config.template.yml'), 'utf8')),
    page: { title: 'A & B # 中文 "title"', path: 'post/', excerpt: '<p>spring security &amp; quotes</p>' },
    site: { data: {} }, path: 'post/', url: config.url, __: key => key,
    is_home: () => false, is_post: () => false, is_archive: () => false, is_category: () => false, is_tag: () => false,
    partial: () => '', cssLsload: () => '', jsLsload: () => '', themeScript: () => '',
    strip_html: value => value.replace(/<[^>]*>/g, ''),
    url_for: resource => url_for.call({ config }, resource),
    resource_url: resource => require('../scripts/lib/resource_url').call({ config }, resource),
    absolute_url: resource => new URL(resource === 'post/' ? 'post/?a=1&b=2#part' : resource, config.url).href };
}
function render(name, locals) {
  return new JSDOM(ejs.render(fs.readFileSync(path.join(root, 'layout', name), 'utf8'), locals)).window.document;
}

test('share URLs preserve complete titles, authors and nested URL query parameters', () => {
  const compose = require('../scripts/lib/share_url');
  const params = { text: 'A & B # 中文 "title"', url: 'https://example.org/blog/post/?a=1&b=2#part', via: 'A & B', unused: undefined };
  const link = new URL(compose('https://example.org/share?existing=yes', params));
  assert.equal(link.searchParams.get('existing'), 'yes');
  for (const key of ['text', 'url', 'via']) assert.equal(link.searchParams.get(key), params[key]);
  assert.equal(link.searchParams.has('unused'), false);
});

test('share links keep encoded titles and valid list structure', () => {
  const locals = context();
  locals.theme.sns_share = Object.fromEntries(Object.keys(locals.theme.sns_share).map(key => [key, true]));
  locals.theme.leancloud.enable = locals.theme.busuanzi.enable = false;
  locals.share_url = (base, params) => { const url = new URL(base); for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value); return url.href; };
  const document = render('_partial/post-info-share.ejs', locals);
  const links = [...document.querySelectorAll('a')];
  assert.ok(links.length > 4);
  for (const link of links) {
    assert.equal(link.parentElement.tagName, 'LI');
    const url = new URL(link.href);
    const title = url.searchParams.get('title') || url.searchParams.get('text');
    if (title) assert.equal(title, locals.page.title);
    assert.equal(url.searchParams.get('url') || url.searchParams.get('u'), locals.absolute_url('post/'));
  }
});

test('QR codes target the current article and encode online service parameters', () => {
  const locals = context();
  locals.theme.qrcode.use = 'plugin';
  let payload;
  locals.qrcode = value => { payload = value; return 'data:image/png;base64,AA=='; };
  render('_widget/qrcode.ejs', locals);
  assert.equal(payload, locals.absolute_url('post/'));
  locals.theme.qrcode.use = 'online';
  locals.page.permalink = locals.absolute_url('post/');
  for (const language of ['zh-CN', 'en']) {
    locals.config.language = language;
    const url = new URL(render('_widget/qrcode.ejs', locals).querySelector('img').src);
    assert.equal(url.searchParams.get(language === 'zh-CN' ? 'url' : 'chl'), locals.page.permalink);
  }
});

test('head metadata escapes tag names without trimming leading letters', () => {
  const locals = context();
  const name = 'tag" data-injected="yes & extra';
  locals.page.tags = { each: callback => callback({ name }) };
  const document = render('_partial/head.ejs', locals);
  const keywords = document.querySelector('meta[name="keywords"]');
  assert.ok(keywords.content.endsWith(',' + name));
  assert.equal(keywords.hasAttribute('data-injected'), false);
  assert.ok(document.querySelector('meta[name="description"]').content.startsWith('spring'));
});

test('RSS links support a subdirectory and a site without the feed plugin', () => {
  const locals = context();
  delete locals.config.feed;
  locals.theme.url.rss = '/atom.xml';
  const document = render('_partial/head.ejs', locals);
  assert.equal(document.querySelector('link[rel="alternate"]').getAttribute('href'), '/blog/atom.xml');
});

test('gallery thumbnails and links work natively without scripts or root deployment', () => {
  const locals = context();
  locals.theme.gallery.panel_show = false;
  locals.site.data.gallery = { Photo: { full_link: '/img/photo.png', thumb_link: '/img/thumb.png', descr: 'Photo description' } };
  const document = render('_widget/page-gallery.ejs', locals);
  assert.equal(document.querySelector('a.image').getAttribute('href'), '/blog/img/photo.png');
  assert.equal(document.querySelector('.thumb img').getAttribute('src'), '/blog/img/thumb.png');
});

test('resources retain one deployment root for bare paths, rooted paths and external URLs', () => {
  const resource = require('../scripts/lib/resource_url');
  const locals = context();
  for (const input of ['/img/a.png', '/blog/img/a.png', 'img/a.png']) assert.equal(resource.call(locals, input), '/blog/img/a.png');
  assert.equal(resource.call(locals, 'https://example.net/img/a.png'), 'https://example.net/img/a.png');
  assert.equal(resource.call(locals, '//example.net/img/a.png'), '//example.net/img/a.png');
  assert.equal(resource.call(locals), '/blog/');
  assert.equal(resource.call({ config: { root: '/', url: 'https://example.org/' } }, '/img/a.png'), '/img/a.png');
});
