(function () {
  'use strict';
  const blocks = Array.from(document.querySelectorAll('pre.language-mermaid > code, pre[data-language="mermaid"] > code, pre > code.language-mermaid, .mermaid'));
  if (!blocks.length) return;
  const sources = blocks.map(element => ({ element, source: element.textContent, visible: false }));
  const options = document.getElementById('material-diagrams');
  const label = options.dataset.label || 'Diagram';
  const errorMessage = options.dataset.error || 'Diagram could not be rendered; source code kept.';
  let library;
  let chain = Promise.resolve();
  let diagramId = 0;

  function welcomeLibrary() {
    if (!library) {
      library = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timer = setTimeout(() => finish(new Error('Diagram load timed out')), 8000);
        function finish(error) {
          clearTimeout(timer);
          script.onload = script.onerror = null;
          if (error) { script.remove(); reject(error); }
          else resolve(window.mermaid);
        }
        script.src = options.dataset.src;
        script.onload = () => finish(window.mermaid ? null : new Error('Diagram library unavailable'));
        script.onerror = () => finish(new Error('Diagram load failed'));
        document.head.append(script);
      }).catch(error => { library = null; throw error; });
    }
    return library;
  }
  async function paintDiagram(item) {
    try {
      const mermaid = await welcomeLibrary();
      mermaid.initialize({ startOnLoad: false, theme: document.body.dataset.theme === 'dark' ? 'dark' : 'default', securityLevel: 'strict' });
      item.element.removeAttribute('data-processed');
      item.element.textContent = item.source;
      const id = `material-diagram-${++diagramId}`;
      if (mermaid.run) await mermaid.run({ nodes: [item.element] });
      else {
        const result = await mermaid.mermaidAPI.render(id, item.source);
        item.element.innerHTML = typeof result === 'string' ? result : result.svg;
      }
      item.element.setAttribute('role', 'img');
      item.element.setAttribute('aria-label', label);
      item.element.title = '';
    } catch (error) {
      item.element.textContent = item.source;
      item.element.title = errorMessage;
    }
  }
  function requestPaint(item) { chain = chain.then(() => paintDiagram(item)); }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = sources.find(source => source.element === entry.target);
        item.visible = true;
        observer.unobserve(entry.target);
        requestPaint(item);
      }
    }, { rootMargin: '200px' });
    sources.forEach(item => observer.observe(item.element));
  } else sources.forEach(item => { item.visible = true; requestPaint(item); });
  document.addEventListener('material:themechange', () => sources.filter(item => item.visible).forEach(requestPaint));
}());
