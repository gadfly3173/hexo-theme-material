const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { JSDOM } = require('jsdom');
const { url_for } = require('hexo-util');
const helpers = '../scripts/lib/';
const layout = path.resolve(__dirname, '../layout');

function context(posts = []) {
  const config = { url: 'https://example.org/blog/', root: '/blog/' };
  return {
    page: { title: 'Timeline' }, config, theme: { reading: { entry_excerpt: 40 } },
    site: { posts, tags: [], data: {} },
    __: key => key, url_for: resource => url_for.call({ config }, resource),
    resource_url: resource => require(helpers + 'resource_url').call({ config }, resource),
    is_home_first_page: () => false,
    cssLsload: () => '',
    partial: () => '',
    date: (value, format) => format === 'YYYY' ? String(new Date(value).getUTCFullYear()) : new Date(value).toISOString().slice(0, 10),
    date_xml: value => new Date(value).toISOString(),
    timeline_groups: posts => require(helpers + 'timeline_groups')(posts),
    post_excerpt: (post, length) => require(helpers + 'post_excerpt')(post, length)
  };
}
function render(name, locals) {
  return new JSDOM(ejs.render(fs.readFileSync(path.join(layout, name), 'utf8'), locals)).window.document;
}

test('timeline groups posts by the displayed year without mutating their order', () => {
  const group = require(helpers + 'timeline_groups');
  const posts = [
    { path: 'old/', date: '2024-01-01' }, { path: 'new/', date: '2026-03-01' },
    { path: 'middle/', date: '2026-01-01' }, { path: 'invalid/', date: 'invalid' }
  ];
  const years = group({ toArray: () => posts });
  assert.deepEqual(years.map(year => year.year), ['2026', '2024']);
  assert.deepEqual(years[0].posts.map(post => post.path), ['new/', 'middle/']);
  assert.equal(posts[0].path, 'old/');
  assert.deepEqual(group(), []);
  assert.equal(group([{ date: '2025-12-31T23:30:00Z' }], () => '2026')[0].year, '2026');
});

test('tag weights scale with frequency and remain finite when all counts match', () => {
  const locals = context();
  locals.site.tags = [
    { name: 'Rare <tag>', length: 1, path: 'tags/rare/' },
    { name: 'Medium', length: 3, path: 'tags/medium/' },
    { name: 'Popular', length: 9, path: 'tags/popular/' }
  ];
  const links = [...render('_widget/page-tagcloud.ejs', locals).querySelectorAll('.tag-cloud-link')];
  const weight = name => links.find(link => link.firstElementChild.textContent === name).style.getPropertyValue('--tag-weight');
  assert.equal(weight('Rare <tag>'), '0.000');
  assert.equal(weight('Medium'), '0.500');
  assert.equal(weight('Popular'), '1.000');
  assert.equal(links[0].getAttribute('href'), '/blog/tags/medium/');
  assert.equal(links.some(link => link.querySelector('tag')), false);
  locals.site.tags.forEach(tag => { tag.length = 3; });
  const equal = render('_widget/page-tagcloud.ejs', locals).querySelectorAll('.tag-cloud-link');
  assert.ok([...equal].every(link => link.style.getPropertyValue('--tag-weight') === '0.500'));
});

test('previews strip complete HTML before truncation and preserve decoded text and Unicode', () => {
  const preview = require(helpers + 'post_excerpt');
  assert.equal(preview({ content: '<p><a title="' + 'x'.repeat(200) + '">Visible text</a></p>' }, 20), 'Visible text');
  assert.equal(preview({ content: '<script>hidden()</script><style>.hidden{}</style><p>A &amp; B&nbsp; &#x1f600;</p>' }, 20), 'A & B 😀');
  assert.equal(preview({ excerpt: '<p>👨‍👩‍👧‍👦 😀 long text</p>', content: 'ignored' }, 4), '👨‍👩‍👧‍👦 😀…');
  assert.equal(preview({ excerpt: '<p>Short.</p>' }, 7), 'Short.');
  assert.equal(preview({ content: 'x'.repeat(100) }, 'invalid').length, 80);
  assert.equal(preview({ content: 'word' }, 1), '…');
  assert.equal(preview(), '');
});

test('timeline titles and metadata remain text, with rooted links and no empty labels', () => {
  const posts = [{ title: '<img src=x>', path: 'quoted-"/', date: '2026-03-01', content: '<p>&lt;b&gt;literal&lt;/b&gt;</p>',
    categories: [{ name: '<em>category</em>', path: 'categories/test/' }], tags: [] }];
  const document = render('_widget/page-timeline.ejs', context(posts));
  assert.equal(document.querySelector('h1').textContent.trim(), 'Timeline');
  assert.equal(document.querySelectorAll('.md-timeline-title img, .md-timeline-info em, .md-timeline-excerpt b').length, 0);
  assert.equal(document.querySelector('.md-timeline-excerpt').textContent.trim(), '<b>literal</b>');
  assert.equal(document.querySelector('.md-timeline-title a').getAttribute('href'), '/blog/quoted-%22/');
  assert.equal(document.querySelectorAll('.md-timeline-info-group').length, 1);
  assert.equal(document.querySelector('time').getAttribute('datetime'), '2026-03-01T00:00:00.000Z');
});

test('collection pages provide a title and empty state without broken cards', () => {
  for (const [name, selector] of [['timeline', '.md-timeline-block'], ['tagcloud', '.tag-cloud-link'], ['links', '.md-links-item']]) {
    const document = render(`_widget/page-${name}.ejs`, context());
    assert.equal(document.querySelector('h1').textContent.trim(), 'Timeline');
    assert.ok(document.querySelector('.collection-empty'));
    assert.equal(document.querySelectorAll(selector).length, 0);
  }
});

test('friend links root local avatars and retain long names in a single accessible link', () => {
  const locals = context();
  const name = 'A very long friend name';
  locals.site.data.links = { [name]: { link: 'https://example.com/', avatar: '/img/avatar.png', descr: 'Description' } };
  const document = render('_widget/page-links.ejs', locals);
  const card = document.querySelector('.md-links-item a');
  assert.equal(card.querySelector('h2').textContent, name);
  assert.equal(card.querySelector('img').getAttribute('src'), '/blog/img/avatar.png');
  assert.equal(card.querySelector('img').getAttribute('loading'), 'lazy');
  assert.match(card.getAttribute('rel'), /noopener/);
  locals.site.data.links = { 'No link': { descr: 'Pending' } };
  const fallback = render('_widget/page-links.ejs', locals).querySelector('.md-links-item a');
  assert.equal(fallback.getAttribute('href'), '#');
});

test('pinned posts only lead the first home page and remain in archive and later pages', () => {
  const pinned = { path: 'pin/', top: 1 };
  const normal = { path: 'normal/' };
  for (const [home, current, expected] of [[true, 1, ['pin/', 'normal/']], [true, 2, ['normal/']], [false, 1, ['normal/']]]) {
    const locals = context();
    const seen = [];
    Object.assign(locals, {
      theme: { scheme: 'Paradox' }, page: { current, total: 1, posts: { each: callback => (home && current === 1 ? [normal, pinned] : [normal]).forEach(callback) } },
      is_home: () => home, is_home_first_page: () => home && current === 1, hasposttop: () => true, getposttop: () => ({ each: callback => [pinned].forEach(callback) }),
      partial: (name, args) => { if (args?.post) seen.push(args.post.path); return ''; }
    });
    render('index.ejs', locals);
    assert.deepEqual(seen, expected);
  }
  const locals = context();
  const seen = [];
  Object.assign(locals, { theme: { scheme: 'Paradox' }, page: { current: 1, total: 1, posts: { each: callback => [pinned].forEach(callback) } },
    is_home: () => false, hasposttop: () => true, getposttop: () => ({ each() {} }),
    partial: (name, args) => { if (args?.post) seen.push(args.post.path); return ''; } });
  render('index.ejs', locals);
  assert.deepEqual(seen, ['pin/']);
});

test('page and post navigation never nests a button inside a link', () => {
  const locals = context();
  locals.config.pagination_dir = 'page';
  locals.page = { current: 2, total: 3, base: 'archives/' };
  const index = render('_partial/pagination.ejs', locals);
  assert.equal(index.querySelector('a[rel="prev"]').getAttribute('href'), '/blog/archives/');
  assert.equal(index.querySelector('a[rel="next"]').getAttribute('href'), '/blog/archives/page/3/');
  assert.equal(index.querySelectorAll('a button').length, 0);
  const document = render('_partial/post-nav.ejs', { ...context(), page: { prev: { path: 'new/' }, next: { path: 'old/' } } });
  assert.equal(document.querySelectorAll('a button').length, 0);
});

test('post headers escape titles and expose a real image without waiting for scripts', () => {
  const locals = context();
  locals.theme = { scheme: 'Paradox', thumbnail: { purecolor: '', random_amount: 3 }, img: { random_thumbnail: '/img/random/material-' } };
  locals.page.title = '<img src=x> Heading';
  locals.thumbnail_url = post => require(helpers + 'thumbnail_url').call(locals, post);
  const document = render('_partial/post-header.ejs', locals);
  assert.equal(document.querySelector('h1').textContent.trim(), '<img src=x> Heading');
  assert.equal(document.querySelectorAll('h1 img').length, 0);
  locals.theme.thumbnail.purecolor = '#abcdef';
  const solid = render('_partial/post-header.ejs', locals);
  assert.equal(solid.querySelector('.mdl-card__media').style.getPropertyValue('--md3-thumbnail-color'), '#abcdef');
  assert.equal(solid.querySelector('.post-thumbnail-image'), null);
  assert.match(document.querySelector('.post-thumbnail-image').getAttribute('src'), /^\/blog\/img\/random\/material-[1-3]\.png$/);
});

test('thumbnails honor custom URLs, roots, and an invalid random image count', () => {
  const choose = require(helpers + 'thumbnail_url');
  const locals = context();
  locals.theme = { thumbnail: { random_amount: 0 }, img: { random_thumbnail: '/img/random/material-' } };
  assert.equal(choose.call(locals, { thumbnail: '/img/custom.png' }), '/blog/img/custom.png');
  assert.equal(choose.call(locals, {}), '/blog/img/random/material-1.png');
});

test('license permalinks stay clickable in both schemes', () => {
  for (const scheme of ['Paradox', 'Isolation']) {
    const locals = context();
    locals.theme = { scheme, license: 'Theme license' };
    locals.page = { title: 'Article', content: '<p>Content</p>', permalink: 'https://example.org/blog/post/' };
    const link = render('_partial/post-content.ejs', locals).querySelector('blockquote a');
    assert.equal(link.getAttribute('href'), 'https://example.org/blog/post/');
    assert.equal(link.textContent.trim(), 'https://example.org/blog/post/');
  }
});

test('hide_license suppresses both a theme license and a per-post override in both schemes', () => {
  for (const scheme of ['Paradox', 'Isolation']) {
    const locals = context();
    locals.theme = { scheme, license: 'Theme license' };
    locals.page = { title: 'Article', content: '<p>Content</p>', license: 'Override license', hide_license: true };
    assert.equal(render('_partial/post-content.ejs', locals).querySelectorAll('blockquote').length, 0);
    locals.page.hide_license = false;
    assert.match(render('_partial/post-content.ejs', locals).querySelector('blockquote').textContent, /Override license/);
  }
});
