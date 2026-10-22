(function () {
  'use strict';
  const sidebar = document.getElementById('sidebar');
  const overlay = document.querySelector('.sidebar-overlay');
  const buttons = document.querySelectorAll('.sidebar-toggle');
  const burger = document.getElementById('MD-burger-id');
  if (!sidebar) return;
  let opener;
  function welcomeSidebar(open, trigger) {
    const wasOpen = sidebar.classList.contains('open');
    sidebar.inert = !open;
    sidebar.classList.toggle('open', open);
    overlay?.classList.toggle('active', open);
    document.documentElement.style.overflow = open ? 'hidden' : '';
    buttons.forEach(button => button.setAttribute('aria-expanded', String(open)));
    if (burger) {
      burger.classList.toggle('MD-burger-arrow', open);
      burger.classList.toggle('MD-burger-line', !open);
    }
    if (open) {
      opener = trigger;
      sidebar.querySelector('.sidebar-toggle')?.focus();
    } else if (wasOpen) opener?.focus();
  }
  welcomeSidebar(false);
  buttons.forEach(button => button.addEventListener('click', event => welcomeSidebar(!sidebar.classList.contains('open'), event.currentTarget)));
  overlay?.addEventListener('click', () => welcomeSidebar(false));
  document.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('open')) return;
    if (event.key === 'Escape') {
      welcomeSidebar(false);
    } else if (event.key === 'Tab') {
      // Keep keyboard navigation inside the panel while its overlay blocks the page.
      const controls = Array.from(sidebar.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled):not([type="radio"]), input[type="radio"]:checked, [tabindex="0"]'))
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
