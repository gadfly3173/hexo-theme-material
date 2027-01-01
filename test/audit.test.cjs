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
    is_home: () => false, is_home_first_page: () => false, is_post: () => false, is_archive: () => false, is_category: () => false, is_tag: () => false,
    partial: () => '', cssLsload: () => '', jsLsload: () => '', themeScript: () => '',
    strip_html: value => value.replace(/<[^>]*>/g, ''),
    url_for: resource => url_for.call({ config }, resource),
    resource_url: resource => require('../scripts/lib/resource_url').call({ config }, resource),
    asset_url: (resource, extension) => require('../scripts/lib/asset_url').call({ config }, resource, extension),
    json_script: require('../scripts/lib/json_script'),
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
  locals.share_url = require('../scripts/lib/share_url');
  locals.partial = (name, data) => render(name + '.ejs', { ...locals, ...data }).body.innerHTML;
  const document = render('_partial/post-info-share.ejs', locals);
  const links = [...document.querySelectorAll('a')];
  assert.equal(links.length, Object.keys(locals.theme.sns_share).length);
  locals.theme.sns_share = {};
  assert.equal(render('_partial/post-info-share.ejs', locals).querySelector('button'), null);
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
  const image = render('_widget/qrcode.ejs', locals).querySelector('img');
  assert.equal(image.getAttribute('alt'), 'misc.qrcode');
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
  assert.equal(document.title, locals.page.title + ' | ' + locals.config.title);
  assert.equal(document.querySelectorAll('link[rel="icon"]').length, 2);
  assert.equal(document.querySelector('link[rel="icon shortcut"]'), null);
  const keywords = document.querySelector('meta[name="keywords"]');
  assert.ok(keywords.content.endsWith(',' + name));
  assert.equal(keywords.hasAttribute('data-injected'), false);
  assert.ok(document.querySelector('meta[name="description"]').content.startsWith('spring'));
});

test('article timestamps use ISO 8601 and remote search submits are isolated', () => {
  const locals = context();
  locals.is_post = () => true;
  locals.page.date = '2026-01-01T00:00:00.000Z';
  locals.page.updated = '2026-02-01T00:00:00.000Z';
  locals.date_xml = value => new Date(value).toISOString();
  const document = render('_partial/head.ejs', locals);
  assert.equal(document.querySelector('meta[property="article:published_time"]').content, '2026-01-01T00:00:00.000Z');
  assert.equal(document.querySelector('meta[property="article:modified_time"]').content, '2026-02-01T00:00:00.000Z');
  locals.theme.search.use = 'google';
  const form = render('_partial/Paradox-search.ejs', locals).querySelector('#search-form');
  assert.equal(form.getAttribute('target'), '_blank');
  assert.match(form.getAttribute('rel'), /noopener/);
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

test('gallery panel copy and form controls come from language files', () => {
  const locals = context();
  locals.theme.gallery.panel_show = true;
  const document = render('_widget/page-gallery.ejs', locals);
  assert.equal(document.querySelector('#footer .closer').getAttribute('aria-label'), 'misc.close_panel');
  assert.equal(document.querySelector('#Name').getAttribute('aria-label'), 'gallery.name');
  assert.equal(document.querySelector('#Email').getAttribute('placeholder'), 'gallery.email');
  assert.equal(document.querySelector('#note').getAttribute('aria-label'), 'gallery.message');
  assert.equal(document.querySelector('input[type="submit"]').getAttribute('value'), 'gallery.send');
  assert.equal(document.querySelector('input[type="reset"]').getAttribute('value'), 'gallery.reset');
});

test('font templates preserve the configured provider and bundle Roboto only for local mode', () => {
  const locals = context();
  const providers = [
    ['local', 'fonts/Roboto-Regular.ttf'],
    ['google', 'https://fonts.googleapis.com/css?family=Roboto:300,400,500'],
    ['ustc', 'https://fonts.proxy.ustclug.org/css?family=Roboto:300,400,500'],
    ['baomitu', 'https://lib.baomitu.com/fonts/roboto/roboto-v15-latin-regular.woff2'],
    ['catnet', 'https://cdnjs.loli.net/ajax/libs/mdui/0.2.1/fonts/roboto/Roboto-Regular.woff2'],
    ['custom', 'https://fonts.example.org/css?family=Roboto:400,500,700']
  ];
  locals.theme.fonts.custom_font_host = 'https://fonts.example.org';
  for (const [provider, expected] of providers) {
    locals.theme.fonts.use = provider;
    const html = render('_partial/config_font.ejs', locals).documentElement.innerHTML;
    assert.ok(html.includes(expected), provider);
    assert.equal(html.includes('fonts/Roboto-Regular.ttf'), provider === 'local', provider);
    assert.equal(html.includes('font-weight: regular'), false, provider);
  }
});

test('font providers and deferred Disqus keep their dns-prefetch hints', () => {
  const locals = context();
  locals.theme.fonts.custom_font_host = 'https://fonts.example.org';
  const hosts = {
    google: 'https://fonts.googleapis.com',
    ustc: 'https://fonts.proxy.ustclug.org',
    baomitu: 'https://lib.baomitu.com',
    catnet: 'https://cdnjs.loli.net',
    custom: 'https://fonts.example.org'
  };
  for (const [provider, host] of Object.entries(hosts)) {
    locals.theme.fonts.use = provider;
    const links = [...render('_widget/dnsprefetch.ejs', locals).querySelectorAll('link[rel="dns-prefetch"]')].map(link => link.getAttribute('href'));
    assert.ok(links.includes(host), provider);
  }
  locals.theme.comment.use = 'disqus_click';
  locals.theme.comment.shortname = 'example';
  let links = [...render('_widget/dnsprefetch.ejs', locals).querySelectorAll('link[rel="dns-prefetch"]')].map(link => link.getAttribute('href'));
  assert.ok(links.includes('https://example.disqus.com'));
  locals.theme.qrcode = { use: 'online', enable: true };
  links = [...render('_widget/dnsprefetch.ejs', locals).querySelectorAll('link[rel="dns-prefetch"]')].map(link => link.getAttribute('href'));
  assert.ok(links.includes('https://pan.baidu.com'));
  locals.theme.qrcode.enable = false;
  links = [...render('_widget/dnsprefetch.ejs', locals).querySelectorAll('link[rel="dns-prefetch"]')].map(link => link.getAttribute('href'));
  assert.equal(links.includes('https://pan.baidu.com'), false);
});

test('localized controls and local search read their copy from language files', () => {
  const locals = context();
  const picker = render('_partial/sidebar-footer.ejs', locals);
  assert.equal(picker.querySelector('legend').textContent, 'misc.appearance');
  assert.deepEqual([...picker.querySelectorAll('.appearance-choice-label')].map(node => node.textContent), ['misc.light', 'misc.dark', 'misc.system']);
  assert.equal(render('_partial/sidebar.ejs', locals).querySelector('#sidebar').getAttribute('aria-label'), 'misc.site_navigation');
  locals.theme.search.use = 'local';
  const search = render('_partial/Paradox-search.ejs', locals).querySelector('#local-search-result');
  assert.equal(search.dataset.searching, 'collection.searching');
  assert.equal(search.dataset.empty, 'collection.search_empty');
  assert.equal(search.dataset.error, 'collection.search_error');
  locals.json_script = JSON.stringify;
  assert.equal(render('_partial/daily_pic.ejs', locals).querySelector('#daily-pic-container').getAttribute('aria-label'), 'misc.daily_pic');
});

test('the profile retains the configured site logo and destination', () => {
  const locals = context();
  locals.theme.url.logo = 'https://example.net/';
  const document = render('_partial/blog_info.ejs', locals);
  assert.equal(document.querySelector('#show-pages-button'), null);
  assert.equal(document.querySelector('#menubtn'), null);
  locals.theme.url.logo = '/about/';
  locals.theme.url.daily_pic = '/gallery/';
  assert.equal(render('_partial/blog_info.ejs', locals).querySelector('.md3-profile-logo').getAttribute('href'), '/blog/about/');
  assert.equal(render('_partial/daily_pic.ejs', locals).querySelector('#daily-pic-container').getAttribute('href'), '/blog/gallery/');
  assert.equal(document.querySelector('.md3-profile-logo').getAttribute('href'), 'https://example.net/');
  assert.equal(document.querySelector('.md3-profile-logo').getAttribute('aria-label'), locals.config.title);
  assert.equal(document.querySelector('.md3-profile-logo img').getAttribute('src'), '/blog/img/logo.png');
});

test('Paradox retains Changyan counts with the configured post key', () => {
  const locals = context();
  locals.theme.comment.use = 'changyan';
  Object.assign(locals, {
    pin: false,
    post: { id: 'post-id', path: 'post/', title: 'Post', date: '2026-01-01', content: 'Preview', categories: [] },
    thumbnail_url: () => '/img/thumbnail.png',
    post_excerpt: post => post.content,
    date: () => '2026-01-01',
    date_xml: () => '2026-01-01T00:00:00.000Z',
    list_categories: () => ''
  });
  assert.ok(render('_partial/Paradox-post_entry.ejs', locals).querySelector('#sourceId\\:\\:post\\/'));
  locals.theme.comment.changyan_thread_key_type = 'id';
  assert.ok(render('_partial/Paradox-post_entry.ejs', locals).querySelector('#sourceId\\:\\:post-id'));
  locals.pin = true;
  const pinned = render('_partial/Paradox-post_entry.ejs', locals);
  assert.equal(pinned.querySelector('.md3-pinned-label').textContent, '[post.pinned]');
  assert.equal(pinned.querySelector('.post_entry-comment').textContent.trim(), 'post.comments_unit');
  locals.theme.comment.use = 'disqus';
  assert.equal(render('_partial/Paradox-post_entry.ejs', locals).querySelectorAll('.post_entry-comment').length, 0);
});

test('footer social links avoid nested controls and every new-tab link is safely labelled', () => {
  const locals = context();
  locals.theme.sns = { ...locals.theme.sns, twitter: 'https://twitter.com/example', github: 'https://github.com/example',
    x: 'https://x.com/example', codeberg: 'https://codeberg.org/example' };
  const footer = render('_partial/footer-left.ejs', locals);
  const links = [...footer.querySelectorAll('a')];
  assert.ok(links.some(link => link.getAttribute('aria-label') === 'Twitter'));
  assert.ok(links.some(link => link.getAttribute('aria-label') === 'GitHub'));
  assert.equal(footer.querySelectorAll('a button').length, 0);
  for (const link of links) {
    assert.ok(link.getAttribute('aria-label'));
    assert.match(link.getAttribute('rel'), /noopener/);
    assert.ok(link.querySelector('span.social-btn[aria-hidden="true"]'));
  }
  const isolation = render('_partial/isolate-sns_list.ejs', locals);
  for (const link of isolation.querySelectorAll('a')) {
    assert.ok(link.getAttribute('aria-label'));
    assert.match(link.getAttribute('rel'), /noopener/);
  }
  assert.ok(isolation.querySelector('a[aria-label="X"] .fa-x'));
  assert.ok(isolation.querySelector('a[aria-label="Codeberg"] .fa-codeberg'));
});

test('Isolation omits the Paradox footer while Paradox links keep safe external references', () => {
  const isolation = context();
  isolation.theme.scheme = 'Isolation';
  assert.equal(render('_partial/footer.ejs', isolation).querySelector('footer'), null);
  const header = render('_partial/isolate_info.ejs', isolation);
  assert.match(header.querySelector('.header-site span[year]').textContent, /^\d{4}$/);
  const paradox = context();
  paradox.theme.scheme = 'Paradox';
  const document = render('_partial/footer.ejs', paradox);
  assert.ok(document.querySelector('#bottom'));
  assert.match(document.querySelector('#bottom span[year]').textContent, /^\d{4}$/);
  for (const link of document.querySelectorAll('a[target="_blank"]')) assert.match(link.getAttribute('rel'), /noopener/);
});

test('LeanCloud credentials are serialized before entering inline scripts', () => {
  const locals = context();
  locals.theme.leancloud.enable = true;
  locals.theme.leancloud.app_id = 'app"</script>';
  locals.theme.leancloud.app_key = 'key"\'';
  const document = render('_partial/footer-option.ejs', locals);
  const scripts = [...document.scripts].filter(script => script.textContent.includes('AV.initialize'));
  assert.equal(scripts.length, 1);
  assert.ok(scripts[0].textContent.includes('"app\\"\\u003c/script>"'));
  assert.ok(scripts[0].textContent.includes('"key\\"\'"'));
});

test('diagram script labels come from the theme language files', () => {
  const locals = context();
  locals.page.content = '<pre class="language-mermaid"><code>graph LR</code></pre>';
  const document = render('_partial/import_js.ejs', locals);
  const script = document.querySelector('#material-diagrams');
  assert.equal(script.dataset.label, 'misc.diagram');
  assert.equal(script.dataset.error, 'misc.diagram_error');
  assert.equal(document.querySelector('script[src*="search.js"]'), null);
});

test('Isolation cards key comments by their own post and keep integer avatar sizes', () => {
  const locals = context();
  locals.theme.comment = { ...locals.theme.comment, use: 'changyan' };
  locals.partial = (name, data) => render(name + '.ejs', { ...locals, ...data }).body.innerHTML;
  locals.post = { id: 'post-id', path: 'post/', title: 'Post', date: '2026-01-01', tags: [] };
  locals.pin = true;
  let dateFormat;
  locals.date_xml = value => new Date(value).toISOString();
  locals.date = (value, format) => { dateFormat = format; return '2026-01-01'; };
  locals.post_excerpt = post => post.title;
  locals.list_tags = () => '';
  const document = render('_partial/Isolation-post_entry.ejs', locals);
  const avatar = document.querySelector('.avatar-img');
  assert.equal(avatar.getAttribute('width'), '32');
  assert.equal(avatar.getAttribute('height'), '32');
  assert.equal(avatar.getAttribute('alt'), '');
  assert.equal(document.querySelector('.post_entry-title span').textContent, '[post.pinned]');
  assert.equal(document.querySelector('.post_entry-footer-date').textContent.trim(), '2026-01-01');
  assert.equal(dateFormat, 'YYYY-MM-DD');
  assert.equal(document.querySelector('a[target="_self"]'), null);
  assert.ok(document.querySelector('#sourceId\\:\\:post\\/'));
  assert.equal(document.querySelector('#sourceId\\:\\:post\\/').nextSibling.textContent.trim(), 'post.comments_unit');
  locals.theme.comment.changyan_thread_key_type = 'id';
  assert.ok(render('_partial/Isolation-post_entry.ejs', locals).querySelector('#sourceId\\:\\:post-id'));
  assert.equal(document.querySelector('time').dateTime, '2026-01-01T00:00:00.000Z');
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
