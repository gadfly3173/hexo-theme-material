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

  function syncThemeControls() {
    const theme = body.dataset.theme;
    document.querySelectorAll('[data-theme-toggle] .material-icons').forEach(icon => {
      icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
    });
    document.querySelectorAll('[name="material-appearance"]').forEach(input => {
      input.checked = input.value === mode;
    });
  }
  function applyTheme() {
    const theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    body.dataset.theme = theme;
    body.dataset.themeMode = mode;
    document.documentElement.style.colorScheme = theme;
    const surface = getComputedStyle(body).getPropertyValue('--md-sys-color-surface').trim();
    if (surface) document.querySelectorAll('meta[name="theme-color"]').forEach(meta => { meta.content = surface; });
    syncThemeControls();
    document.dispatchEvent(new CustomEvent('material:themechange', { detail: { mode, theme } }));
  }
  window.materialTheme = {
    setMode(value) {
      if (!allowed.includes(value)) return;
      mode = value;
      try { localStorage.setItem('theme-color', mode); } catch (error) { /* Keep the choice for this visit. */ }
      applyTheme();
    }
  };
  system.addEventListener('change', () => { if (mode === 'system') applyTheme(); });
  window.addEventListener('storage', event => {
    if (event.key !== 'theme-color') return;
    mode = allowed.includes(event.newValue) ? event.newValue : body.dataset.defaultTheme;
    if (!allowed.includes(mode)) mode = 'light';
    applyTheme();
  });
  // The palette is applied before the controls exist. Their initial state needs no diagram repaint.
  document.addEventListener('DOMContentLoaded', syncThemeControls, { once: true });
  document.addEventListener('change', event => {
    if (event.target.name === 'material-appearance') window.materialTheme.setMode(event.target.value);
  });
  document.addEventListener('click', event => {
    if (event.target.closest('[data-theme-toggle]')) window.materialTheme.setMode(body.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  applyTheme();
}());
