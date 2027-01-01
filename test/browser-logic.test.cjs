const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const jsDir = path.resolve(__dirname, '../source/js');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function visit(html = '', options = {}) {
  const dom = new JSDOM(`<body data-theme-mode="dark" data-default-theme="dark">${html}</body>`, {
    url: 'https://example.org/blog/', runScripts: 'dangerously', pretendToBeVisual: true
  });
  const media = {};
  dom.window.matchMedia = query => media[query] ||= Object.assign(new dom.window.EventTarget(), { matches: !!options[query], media: query });
  dom.media = media;
  dom.run = file => vm.runInContext(fs.readFileSync(path.join(jsDir, file), 'utf8'), dom.getInternalVMContext(), { filename: path.join(jsDir, file) });
  return dom;
}

test('default dark appearance persists on a light system and explicit choices survive system changes', () => {
  const dom = visit('<input type="radio" name="material-appearance" value="dark"><input type="radio" name="material-appearance" value="light"><input type="radio" name="material-appearance" value="system">');
  dom.run('theme.js');
  const { window } = dom;
  assert.equal(window.document.body.dataset.theme, 'dark');
  const media = dom.media['(prefers-color-scheme: dark)'];
  media.matches = true;
  window.materialTheme.setMode('light');
  media.dispatchEvent(new window.Event('change'));
  assert.equal(window.document.body.dataset.theme, 'light');
  window.materialTheme.setMode('system');
  assert.equal(window.document.body.dataset.theme, 'dark');
  media.matches = false;
  media.dispatchEvent(new window.Event('change'));
  assert.equal(window.document.body.dataset.theme, 'light');
  assert.equal(window.localStorage.getItem('theme-color'), 'system');
  assert.equal(window.document.querySelector('[value="system"]').checked, true);
  window.dispatchEvent(new window.StorageEvent('storage', { key: 'theme-color', newValue: 'dark' }));
  assert.equal(window.document.body.dataset.theme, 'dark');
  assert.equal(window.document.querySelector('[value="dark"]').checked, true);
  window.materialTheme.setMode('invalid');
  assert.equal(window.document.body.dataset.theme, 'dark');
  dom.window.close();
});

test('saved choice and unavailable storage never prevent theme initialization', () => {
  for (const blocked of [true, false]) {
    const dom = visit();
    if (blocked) Object.defineProperty(dom.window, 'localStorage', { get() { throw new Error('Blocked'); } });
    else dom.window.localStorage.setItem('theme-color', 'light');
    dom.run('theme.js');
    dom.window.materialTheme.setMode('system');
    dom.window.dispatchEvent(new dom.window.StorageEvent('storage', { key: 'irrelevant', newValue: 'dark' }));
    dom.window.dispatchEvent(new dom.window.StorageEvent('storage', { key: 'theme-color', newValue: null }));
    assert.equal(dom.window.document.body.dataset.theme, 'dark');
    dom.window.close();
  }
});

test('appearance shortcuts update their icon, browser chrome and saved choice together', () => {
  const dom = visit('<button data-theme-toggle><i class="material-icons"></i></button>');
  const { document } = dom.window;
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  document.head.append(meta);
  document.body.style.setProperty('--md-sys-color-surface', '#f5fafb');
  dom.run('theme.js');
  let changes = 0;
  document.addEventListener('material:themechange', () => changes++);
  document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  assert.equal(changes, 0);
  const icon = document.querySelector('[data-theme-toggle] i');
  assert.equal(icon.textContent, 'light_mode');
  icon.click();
  assert.equal(document.body.dataset.theme, 'light');
  assert.equal(meta.content, '#f5fafb');
  assert.equal(changes, 1);
  assert.equal(icon.textContent, 'dark_mode');
  assert.equal(dom.window.localStorage.getItem('theme-color'), 'light');
  icon.click();
  assert.equal(document.body.dataset.theme, 'dark');
  assert.equal(icon.textContent, 'light_mode');
  dom.window.close();
});

test('drawer selection recognizes subdirectory pages and ignores dropdown and external links', () => {
  const dom = visit('<aside id="sidebar"><a href="/blog/index.html">Home</a><a href="#">Expand</a><a href="#settings">Settings</a><a href="https://other.example/blog/">External</a><a href="/blog/tags/">Tags</a></aside>');
  dom.run('navigation.js');
  const current = dom.window.document.querySelectorAll('[aria-current="page"]');
  assert.equal(current.length, 1);
  assert.equal(current[0].textContent, 'Home');
  dom.window.close();
});

test('search caches focus requests, handles literal special characters, and escapes result markup', async () => {
  const dom = visit('<form><input id="search" data-search-url="/blog/search.xml"></form><div id="local-search-result" data-searching="Searching…" data-empty="No matches." data-error="Search failed."></div>');
  let requests = 0;
  dom.window.fetch = async () => {
    requests++;
    return { ok: true, text: async () => '<search><entry><title>Literal [ C++ &lt;img src=x&gt;</title><content><![CDATA[<p>Find [ C++ and &lt;b&gt;literal&lt;/b&gt; safely</p>]]></content><url>/blog/post/</url></entry><entry><title>[ unsafe</title><content>[</content><url>javascript:alert(1)</url></entry></search>' };
  };
  dom.run('search.js');
  dom.run('search.js');
  const input = dom.window.document.getElementById('search');
  input.dispatchEvent(new dom.window.Event('focus'));
  input.dispatchEvent(new dom.window.Event('focus'));
  input.value = '[';
  input.dispatchEvent(new dom.window.Event('input'));
  await delay(230);
  const results = dom.window.document.getElementById('local-search-result');
  assert.equal(requests, 1);
  assert.equal(results.querySelectorAll('li').length, 1);
  assert.equal(results.querySelector('em').textContent, '[');
  assert.equal(results.querySelector('img'), null);
  input.value = 'C++';
  input.dispatchEvent(new dom.window.Event('input'));
  input.form.dispatchEvent(new dom.window.Event('submit', { cancelable: true }));
  await delay(20);
  assert.match(results.textContent, /C\+\+/);
  input.value = 'missing';
  input.dispatchEvent(new dom.window.Event('input'));
  await delay(210);
  assert.match(results.textContent, /No matches/);
  input.value = '';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.equal(results.textContent, '');
  dom.window.close();
});

test('search retries failed and malformed indexes and ignores stale responses', async () => {
  const dom = visit('<input id="search" data-search-url="/search.xml"><div id="local-search-result" data-searching="Searching…" data-empty="No matches." data-error="Search failed."></div>');
  let requests = 0;
  let release;
  dom.window.fetch = async () => {
    requests++;
    if (requests === 1) return { ok: false };
    if (requests === 2) return { ok: true, text: async () => '<invalid>' };
    await new Promise(resolve => { release = resolve; });
    return { ok: true, text: async () => '<search><entry><title>word</title><url>/post/</url></entry></search>' };
  };
  dom.run('search.js');
  const input = dom.window.document.getElementById('search');
  const results = dom.window.document.getElementById('local-search-result');
  for (let i = 0; i < 2; i++) {
    input.dispatchEvent(new dom.window.Event('focus'));
    await delay(10);
    assert.match(results.textContent, /Search failed/);
  }
  input.value = 'word';
  input.dispatchEvent(new dom.window.Event('focus'));
  await delay(10);
  input.value = '';
  input.dispatchEvent(new dom.window.Event('input'));
  release();
  await delay(20);
  assert.equal(results.textContent, '');
  assert.equal(requests, 3);
  dom.window.close();
});

test('search dismissal cancels late responses and resumes cached results while ignoring malformed links', async () => {
  const dom = visit('<div class="mdl-textfield"><form><input id="search" data-search-url="/search.xml"><div id="local-search-result" data-searching="Searching…" data-empty="No matches." data-error="Search failed." hidden></div></form></div><button id="outside">Outside</button>');
  let release;
  dom.window.fetch = async () => {
    await new Promise(resolve => { release = resolve; });
    return { ok: true, text: async () => '<search><entry><title>word invalid</title><url>http://[</url></entry><entry><title>word valid</title><url>/post/</url></entry></search>' };
  };
  dom.run('search.js');
  const input = dom.window.document.getElementById('search');
  const results = dom.window.document.getElementById('local-search-result');
  input.value = 'word';
  input.focus();
  assert.equal(results.hidden, false);
  dom.window.document.getElementById('outside').click();
  release();
  await delay(10);
  assert.equal(results.hidden, true);
  input.click();
  await delay(10);
  assert.equal(results.hidden, false);
  assert.equal(results.querySelectorAll('li').length, 1);
  input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.equal(results.hidden, true);
  input.click();
  await delay(10);
  dom.window.document.getElementById('outside').focus();
  assert.equal(results.hidden, true);
  dom.window.close();
});

test('failed fallback and timeout release later scripts exactly once', async () => {
  for (const timeout of [true, false]) {
    const dom = visit('<script type="text/ls-javascript" id="after">window.finished = (window.finished || 0) + 1</script>');
    dom.window.XMLHttpRequest = class {
      open() {} abort() {} send() { if (!timeout) this.onerror(); }
    };
    const append = dom.window.document.head.appendChild.bind(dom.window.document.head);
    dom.window.document.head.appendChild = script => {
      if (script.src) { if (!timeout) setTimeout(() => script.onerror?.(), 0); return script; }
      return append(script);
    };
    dom.run('lsloader.js');
    dom.window.lsloader.timeout = 15;
    dom.window.lsloader.load('broken', '/broken.js', true, '/fallback.js');
    dom.window.lsloader.runInlineScript('after', 'after');
    await delay(80);
    assert.equal(dom.window.finished, 1);
    assert.equal(dom.window.lsloader.jsRunSequence.length, 0);
    dom.window.close();
  }
});

test('script cache follows URL fingerprints and tolerates blocked storage', async () => {
  const dom = visit('<script type="text/ls-javascript" id="next">window.order.push(2)</script>');
  let requests = 0;
  dom.window.order = [];
  dom.window.XMLHttpRequest = class {
    open() {} abort() {} send() {
      requests++;
      this.status = 200;
      this.responseText = 'window.order.push(1)';
      this.onload();
    }
  };
  dom.run('lsloader.js');
  dom.window.lsloader.load('first', '/a.js?v=1', true);
  dom.window.lsloader.runInlineScript('next', 'next');
  dom.window.lsloader.load('first', '/a.js?v=1', true);
  dom.window.lsloader.load('first', '/a.js?v=2', true);
  assert.deepEqual(Array.from(dom.window.order), [1, 2, 1, 1]);
  assert.equal(requests, 2);
  Object.defineProperty(dom.window, 'localStorage', { get() { throw new Error('Blocked'); } });
  dom.window.lsloader.load('first', '/a.js?v=3', true);
  dom.window.lsloader.runInlineScript('missing', 'missing');
  dom.window.lsloader.load('css', '/style.css', false);
  assert.equal(requests, 3);
  assert.equal(dom.window.document.querySelector('link').href, 'https://example.org/style.css');
  dom.window.close();
});

test('timed out downloads cannot execute later and backups finish before dependents', async () => {
  const dom = visit('<script type="text/ls-javascript" id="after">window.order.push("after:" + window.library)</script>');
  dom.window.order = [];
  dom.window.XMLHttpRequest = class {
    open(method, url) { this.url = url; }
    abort() {}
    send() {
      const notify = () => {
        this.status = 200;
        this.responseText = this.url === '/slow.js' ? 'window.order.push("remote");window.library="remote"' : 'window.order.push("backup");window.library="backup"';
        this.onload?.();
      };
      setTimeout(notify, this.url === '/slow.js' ? 60 : 1);
    }
  };
  const append = dom.window.document.head.appendChild.bind(dom.window.document.head);
  dom.window.document.head.appendChild = script => {
    if (script.src) {
      setTimeout(() => { dom.window.order.push('unsafe-tag'); script.onload?.(); }, 60);
      return script;
    }
    return append(script);
  };
  dom.run('lsloader.js');
  dom.window.lsloader.timeout = 10;
  dom.window.lsloader.load('slow', '/slow.js', true, '/backup.js');
  dom.window.lsloader.runInlineScript('after', 'after');
  await delay(100);
  assert.deepEqual(Array.from(dom.window.order), ['backup', 'after:backup']);
  dom.window.close();
});

test('downloads overlap while execution keeps dependency order', () => {
  const dom = visit();
  const requests = [];
  dom.window.order = [];
  dom.window.XMLHttpRequest = class {
    open(method, url) { this.url = url; }
    send() { requests.push(this); }
    abort() {}
  };
  dom.run('lsloader.js');
  dom.window.lsloader.load('first', '/first.js', true);
  dom.window.lsloader.load('second', '/second.js', true);
  assert.equal(requests.length, 2);
  function release(request, number) {
    request.status = 200;
    request.responseText = `window.order.push(${number})`;
    request.onload();
  }
  release(requests[1], 2);
  assert.deepEqual(Array.from(dom.window.order), []);
  release(requests[0], 1);
  assert.deepEqual(Array.from(dom.window.order), [1, 2]);
  dom.window.close();
});

test('diagrams preserve source and repaint when the theme changes', async () => {
  const dom = visit('<script id="material-diagrams" data-src="/mermaid.js" data-label="Diagram" data-error="Diagram source kept."></script><pre class="language-mermaid"><code>graph LR\nA-->B</code></pre>');
  let observed;
  dom.window.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; observed = this; }
    observe(element) { this.element = element; } unobserve() {}
  };
  let paints = 0;
  let theme;
  const append = dom.window.document.head.append.bind(dom.window.document.head);
  dom.window.document.head.append = script => {
    dom.window.mermaid = { initialize(options) { theme = options.theme; }, run: async ({ nodes }) => {
      assert.equal(nodes[0].textContent, 'graph LR\nA-->B');
      nodes[0].innerHTML = '<svg></svg>';
      paints++;
    } };
    script.onload();
  };
  dom.run('diagrams.js');
  assert.equal(paints, 0);
  observed.callback([{ target: observed.element, isIntersecting: false }]);
  observed.callback([{ target: observed.element, isIntersecting: true }]);
  await delay(20);
  assert.equal(paints, 1);
  assert.equal(observed.element.getAttribute('aria-label'), 'Diagram');
  dom.window.document.body.dataset.theme = 'dark';
  dom.window.document.dispatchEvent(new dom.window.CustomEvent('material:themechange'));
  await delay(20);
  assert.equal(paints, 2);
  assert.equal(theme, 'dark');
  dom.window.document.head.append = append;
  dom.window.close();
});

test('missing diagram library leaves readable source and can retry after a theme change', async () => {
  const dom = visit('<script id="material-diagrams" data-src="/mermaid.js" data-label="Diagram" data-error="Diagram source kept."></script><pre><code class="language-mermaid">graph LR; A-->B</code></pre>');
  dom.window.document.head.append = script => script.onerror();
  dom.run('diagrams.js');
  await delay(20);
  const code = dom.window.document.querySelector('code');
  assert.equal(code.textContent, 'graph LR; A-->B');
  assert.equal(code.title, 'Diagram source kept.');
  dom.window.document.head.append = script => {
    dom.window.mermaid = { initialize() {}, mermaidAPI: { render: async () => ({ svg: '<svg></svg>' }) } };
    script.onload();
  };
  dom.window.document.dispatchEvent(new dom.window.CustomEvent('material:themechange'));
  await delay(20);
  assert.ok(code.querySelector('svg'));
  dom.window.close();
});

test('native enhancements tolerate pages without their target elements', () => {
  const dom = visit();
  dom.window.HTMLCanvasElement.prototype.getContext = () => null;
  for (const file of ['search.js', 'diagrams.js', 'tiniballs.js', 'site.js']) dom.run(file);
  dom.window.close();
});

test('particles pause for reduced motion and background tabs and resize without jQuery', () => {
  const dom = visit('<canvas id="tinyball-canvas"></canvas>', { '(prefers-reduced-motion: reduce)': true });
  let drawing;
  let frames = 0;
  dom.window.HTMLCanvasElement.prototype.getContext = () => ({ clearRect() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {} });
  dom.window.requestAnimationFrame = callback => { drawing = callback; return ++frames; };
  dom.window.cancelAnimationFrame = () => {};
  dom.run('tiniballs.js');
  assert.equal(frames, 0);
  const media = dom.media['(prefers-reduced-motion: reduce)'];
  media.matches = false;
  media.dispatchEvent(new dom.window.Event('change'));
  assert.equal(frames, 1);
  drawing(20);
  drawing(40);
  assert.equal(frames, 3);
  dom.window.innerWidth = 500;
  dom.window.dispatchEvent(new dom.window.Event('resize'));
  assert.equal(dom.window.document.querySelector('canvas').width, 500);
  Object.defineProperty(dom.window.document, 'hidden', { value: true });
  dom.window.document.dispatchEvent(new dom.window.Event('visibilitychange'));
  assert.equal(frames, 3);
  dom.window.close();
});

test('sidebar controls and Escape work before external libraries finish loading', () => {
  const dom = visit('<button class="md3-icon-button sidebar-toggle">Open</button><aside id="sidebar"><button class="sidebar-toggle">Close</button><a href="/last">Last</a></aside><div class="sidebar-overlay"></div>');
  dom.run('navigation.js');
  const open = dom.window.document.querySelector('button');
  const sidebar = dom.window.document.querySelector('aside');
  assert.equal(sidebar.inert, true);
  open.click();
  assert.ok(sidebar.classList.contains('open'));
  assert.equal(open.getAttribute('aria-expanded'), 'true');
  assert.equal(sidebar.inert, false);
  assert.equal(dom.window.document.activeElement, sidebar.querySelector('button'));
  sidebar.querySelectorAll('button, a').forEach(element => { element.getClientRects = () => [{}]; });
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true }));
  assert.equal(dom.window.document.activeElement, sidebar.querySelector('a'));
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab' }));
  assert.equal(dom.window.document.activeElement, sidebar.querySelector('button'));
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab' }));
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'a' }));
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.ok(!sidebar.classList.contains('open'));
  assert.equal(dom.window.document.activeElement, open);
  open.click();
  dom.window.document.querySelector('.sidebar-overlay').click();
  assert.equal(open.getAttribute('aria-expanded'), 'false');
  dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'a' }));
  dom.window.close();
  const empty = visit();
  empty.run('navigation.js');
  empty.window.close();
});
