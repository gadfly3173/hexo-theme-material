(function () {
  'use strict';
  const loader = window.lsloader = { jsRunSequence: [], timeout: 8000 };
  let running = false;

  function readCache(key, path) {
    try {
      const entry = JSON.parse(localStorage.getItem(key));
      return entry && entry.path === path ? entry.code : '';
    } catch (error) { return ''; }
  }
  function remember(key, path, code) {
    try { localStorage.setItem(key, JSON.stringify({ path, code })); } catch (error) { /* Storage is optional. */ }
  }
  function fetchSource(path, done) {
    const key = `material:script:${new URL(path, location.href).pathname}`;
    const cached = readCache(key, path);
    if (cached) { done(cached); return; }
    let settled = false;
    let xhr;
    const timer = setTimeout(() => finish(''), loader.timeout);
    function finish(code) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (xhr) {
        xhr.onload = xhr.onerror = xhr.ontimeout = null;
        if (!code) xhr.abort();
      }
      if (code) remember(key, path, code);
      done(code);
    }
    try {
      xhr = new XMLHttpRequest();
      xhr.open('GET', path, true);
      xhr.timeout = loader.timeout;
      xhr.onload = () => {
        finish((xhr.status >= 200 && xhr.status < 300 || xhr.status === 304) ? xhr.responseText : '');
      };
      xhr.onerror = xhr.ontimeout = () => finish('');
      xhr.send();
    } catch (error) { finish(''); }
  }
  function execute(code) {
    const script = document.createElement('script');
    script.textContent = code;
    try { document.head.appendChild(script); } finally { script.remove(); }
  }
  function continueQueue() {
    if (running) return;
    running = true;
    try {
      while (loader.jsRunSequence[0]?.ready) {
        const item = loader.jsRunSequence.shift();
        try { execute(item.code); } catch (error) { console.warn('Theme enhancement failed:', error); }
      }
    } finally { running = false; }
  }
  loader.load = function (name, path, isJs, fallback) {
    if (!isJs) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = path;
      document.head.appendChild(link);
      return;
    }
    const item = { name, ready: false, code: '' };
    loader.jsRunSequence.push(item);
    function prepare(code) {
      item.code = code;
      item.ready = true;
      continueQueue();
    }
    // Download concurrently, then execute in order. Removing a script tag cannot cancel its code.
    fetchSource(path, code => {
      if (!code && fallback && fallback !== path) fetchSource(fallback, prepare);
      else prepare(code);
    });
  };
  loader.runInlineScript = function (name, id) {
    const source = document.getElementById(id);
    if (!source) return;
    loader.jsRunSequence.push({ name, ready: true, code: source.textContent });
    continueQueue();
  };
}());
