(function () {
  'use strict';
  const allowed = ['light', 'dark', 'system'];
  const body = document.body;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let mode = body.dataset.themeMode || 'light';
  try {
    const saved = localStorage.getItem('theme-color');
    if (allowed.includes(saved)) mode = saved;
  } catch (error) { /* A blocked store must not prevent theme selection. */ }
  if (!allowed.includes(mode)) mode = 'light';

  function announceTheme() {
    const theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    body.dataset.theme = theme;
    body.dataset.themeMode = mode;
    document.documentElement.style.colorScheme = theme;
    document.querySelectorAll('[name="material-appearance"]').forEach(input => {
      input.checked = input.value === mode;
    });
    document.dispatchEvent(new CustomEvent('material:themechange', { detail: { mode, theme } }));
  }
  window.materialTheme = {
    setMode(value) {
      if (!allowed.includes(value)) return;
      mode = value;
      try { localStorage.setItem('theme-color', mode); } catch (error) { /* Keep the choice for this visit. */ }
      announceTheme();
    }
  };
  system.addEventListener('change', () => { if (mode === 'system') announceTheme(); });
  window.addEventListener('storage', event => {
    if (event.key !== 'theme-color') return;
    mode = allowed.includes(event.newValue) ? event.newValue : body.dataset.defaultTheme;
    if (!allowed.includes(mode)) mode = 'light';
    announceTheme();
  });
  document.addEventListener('DOMContentLoaded', announceTheme, { once: true });
  announceTheme();
}());
