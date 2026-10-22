(function () {
  'use strict';
  const input = document.getElementById('search');
  const results = document.getElementById('local-search-result');
  if (!input || !results || input.dataset.searchBound) return;
  input.dataset.searchBound = 'true';
  let index;
  let timer;
  let revision = 0;
  const region = input.closest('.mdl-textfield') || input.form || input;

  function showStatus(message) {
    const status = document.createElement('p');
    status.className = 'search-status';
    status.textContent = message;
    results.replaceChildren(status);
    results.hidden = false;
  }
  function hideResults() {
    ++revision;
    clearTimeout(timer);
    results.replaceChildren();
    results.hidden = true;
  }

  function fetchIndex() {
    if (!index) {
      index = fetch(input.dataset.searchUrl, { signal: AbortSignal.timeout(8000) }).then(response => {
        if (!response.ok) throw new Error('Search index unavailable');
        return response.text();
      }).then(text => {
        const xml = new DOMParser().parseFromString(text, 'application/xml');
        if (xml.querySelector('parsererror')) throw new Error('Invalid search index');
        return Array.from(xml.querySelectorAll('entry'), entry => {
          const read = name => entry.querySelector(name)?.textContent || '';
          const content = new DOMParser().parseFromString(read('content'), 'text/html').body.textContent || '';
          return { title: read('title'), content, url: read('url') };
        });
      }).catch(error => { index = null; throw error; });
    }
    return index;
  }

  function highlight(text, words) {
    const fragment = document.createDocumentFragment();
    // A single escaped expression highlights literal input without nesting markup.
    const pattern = new RegExp(words.map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
    let start = 0;
    for (const match of text.matchAll(pattern)) {
      fragment.append(text.slice(start, match.index));
      const mark = document.createElement('em');
      mark.className = 'search-keyword';
      mark.textContent = match[0];
      fragment.append(mark);
      start = match.index + match[0].length;
    }
    fragment.append(text.slice(start));
    return fragment;
  }

  async function showMatches() {
    clearTimeout(timer);
    const current = ++revision;
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    results.replaceChildren();
    if (!words.length) { hideResults(); return; }
    showStatus('正在搜索…');
    try {
      const entries = await fetchIndex();
      if (current !== revision) return;
      const list = document.createElement('ul');
      list.className = 'search-result-list';
      for (const entry of entries) {
        const haystack = `${entry.title}\n${entry.content}`.toLowerCase();
        if (!words.every(word => haystack.includes(word))) continue;
        let url;
        try { url = new URL(entry.url, location.href); } catch (error) { continue; }
        if (!['http:', 'https:'].includes(url.protocol)) continue;
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'search-result-title';
        link.href = url.href;
        link.append(highlight(entry.title, words));
        const excerpt = document.createElement('p');
        excerpt.className = 'search-result';
        const hit = entry.content.toLowerCase().indexOf(words[0]);
        const start = Math.max(0, hit - 30);
        excerpt.append(highlight(entry.content.slice(start, start + 160), words));
        link.append(excerpt);
        item.append(link);
        list.append(item);
        if (list.childElementCount >= 50) break;
      }
      if (list.childElementCount) { results.replaceChildren(list); results.hidden = false; }
      else showStatus('没有找到相关文章。');
    } catch (error) {
      if (current === revision) showStatus('搜索索引加载失败，请重新输入或聚焦后重试。');
    }
  }
  input.addEventListener('input', () => {
    ++revision;
    clearTimeout(timer);
    if (!input.value.trim()) { hideResults(); return; }
    timer = setTimeout(showMatches, 180);
  });
  input.addEventListener('focus', () => {
    if (input.value.trim()) showMatches();
    else {
      const current = ++revision;
      fetchIndex().catch(() => { if (current === revision) showStatus('搜索索引加载失败，请重新聚焦后重试。'); });
    }
  });
  input.addEventListener('click', () => { if (results.hidden && input.value.trim()) showMatches(); });
  input.addEventListener('keydown', event => { if (event.key === 'Escape') hideResults(); });
  for (const name of ['click', 'focusin']) document.addEventListener(name, event => {
    if (!region.contains(event.target) && !results.contains(event.target)) hideResults();
  });
  input.form?.addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); showMatches(); });
}());
