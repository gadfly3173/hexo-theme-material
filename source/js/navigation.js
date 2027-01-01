(function () {
  'use strict';
  const sidebar = document.getElementById('sidebar');
  const overlay = document.querySelector('.sidebar-overlay');
  const buttons = document.querySelectorAll('.sidebar-toggle');
  if (!sidebar) return;
  const backToTop = document.getElementById('back-to-top');
  if (backToTop) {
    const updateBackToTop = () => backToTop.classList.toggle('btt-visible', window.scrollY > 300);
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    updateBackToTop();
  }
  const currentPath = window.location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  sidebar.querySelectorAll('a[href]').forEach(link => {
    if (link.getAttribute('href').startsWith('#')) return;
    const target = new URL(link.href, window.location.href);
    if (target.origin === window.location.origin && !target.hash && target.pathname.replace(/index\.html$/, '').replace(/\/$/, '') === currentPath) {
      link.setAttribute('aria-current', 'page');
    }
  });
  let opener;
  function setSidebarOpen(open, trigger) {
    const wasOpen = sidebar.classList.contains('open');
    sidebar.inert = !open;
    sidebar.classList.toggle('open', open);
    overlay?.classList.toggle('active', open);
    document.documentElement.style.overflow = open ? 'hidden' : '';
    buttons.forEach(button => button.setAttribute('aria-expanded', String(open)));
    if (open) {
      opener = trigger;
      sidebar.querySelector('.sidebar-toggle')?.focus();
    } else if (wasOpen) {
      sidebar.querySelector('details[open]')?.removeAttribute('open');
      opener?.focus();
    }
  }
  setSidebarOpen(false);
  buttons.forEach(button => button.addEventListener('click', event => setSidebarOpen(!sidebar.classList.contains('open'), event.currentTarget)));
  overlay?.addEventListener('click', () => setSidebarOpen(false));
  document.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('open')) return;
    if (event.key === 'Escape') {
      setSidebarOpen(false);
    } else if (event.key === 'Tab') {
      // Keep keyboard navigation inside the panel while its overlay blocks the page.
      const controls = Array.from(sidebar.querySelectorAll('a[href], summary, button:not(:disabled), input:not(:disabled):not([type="radio"]), input[type="radio"]:checked, [tabindex="0"]'))
        .filter(element => element.getClientRects().length && !element.closest('[inert]'));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}());
