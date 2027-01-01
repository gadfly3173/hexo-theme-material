(function () {
  'use strict';
  const surfaces = document.querySelectorAll('[data-menu-for]');
  if (!surfaces.length) return;
  let current;
  let letters = '';
  let lastLetterAt = 0;

  function getMenuItems(surface) {
    return Array.from(surface.querySelectorAll('[role="menuitem"], .post-toc a[href], [data-menu-close]'));
  }

  function closeMenu(restoreFocus = false) {
    if (!current) return;
    const { surface, trigger } = current;
    current = undefined;
    if (typeof surface.hidePopover === 'function') surface.hidePopover();
    surface.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function positionMenu() {
    if (!current) return;
    const { surface, trigger } = current;
    const viewport = window.visualViewport;
    const x = viewport?.offsetLeft || 0;
    const y = viewport?.offsetTop || 0;
    const leftEdge = x + 16;
    const rightEdge = x + (viewport?.width || window.innerWidth) - 16;
    const bar = document.querySelector('.md3-app-bar');
    const topEdge = Math.max(y, bar?.getBoundingClientRect().bottom || 0) + 16;
    const bottomEdge = y + (viewport?.height || window.innerHeight) - 16;
    const anchor = trigger.getBoundingClientRect();
    if (!trigger.getClientRects().length || anchor.bottom < topEdge || anchor.top > bottomEdge) {
      closeMenu();
      return;
    }
    const below = Math.max(0, bottomEdge - anchor.bottom - 8);
    const above = Math.max(0, anchor.top - topEdge - 8);
    const available = Math.max(0, bottomEdge - topEdge);
    const isDialog = surface.getAttribute('role') === 'dialog';
    if (isDialog) surface.style.setProperty('--md-popover-available-height', available + 'px');
    const height = surface.scrollHeight;
    // A QR image needs the entire viewport when neither side of the button fits it.
    const center = isDialog && height > Math.max(above, below);
    const placeAbove = surface.dataset.menuPlacement === 'top'
      ? above >= height || above >= below
      : below < height && above > below;
    surface.style.maxHeight = (center ? available : placeAbove ? above : below) + 'px';
    const box = surface.getBoundingClientRect();
    if (center) {
      surface.style.left = (leftEdge + (rightEdge - leftEdge - box.width) / 2) + 'px';
      surface.style.top = (topEdge + (available - box.height) / 2) + 'px';
      return;
    }
    const left = Math.max(leftEdge, Math.min(anchor.right - box.width, rightEdge - box.width));
    surface.style.left = left + 'px';
    surface.style.top = (placeAbove ? anchor.top - box.height - 8 : anchor.bottom + 8) + 'px';
  }

  function openMenu(surface, trigger, focusLast = false) {
    closeMenu();
    current = { surface, trigger };
    letters = '';
    surface.hidden = false;
    surface.scrollTop = 0;
    trigger.setAttribute('aria-expanded', 'true');
    if (typeof surface.showPopover === 'function') surface.showPopover();
    positionMenu();
    if (!current) return;
    const items = getMenuItems(surface);
    const target = items.at(focusLast ? -1 : 0) || surface;
    target.focus({ preventScroll: true });
    if (focusLast) target.scrollIntoView({ block: 'nearest' });
  }

  surfaces.forEach(surface => {
    const trigger = document.getElementById(surface.dataset.menuFor);
    if (!trigger) return;
    surface.tabIndex = -1;
    trigger.setAttribute('aria-controls', surface.id);
    trigger.setAttribute('aria-expanded', 'false');
    if (surface.getAttribute('role') === 'menu') {
      trigger.setAttribute('aria-haspopup', 'menu');
      getMenuItems(surface).forEach(item => { item.tabIndex = -1; });
    } else if (surface.getAttribute('role') === 'dialog') trigger.setAttribute('aria-haspopup', 'dialog');
    // Hoisting also protects older browsers where the native top layer is unavailable.
    document.body.append(surface);
    if (typeof surface.showPopover === 'function') surface.setAttribute('popover', 'manual');
    trigger.addEventListener('click', () => {
      if (current?.surface === surface) closeMenu(true);
      else openMenu(surface, trigger);
    });
    trigger.addEventListener('keydown', event => {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      openMenu(surface, trigger, event.key === 'ArrowUp');
    });
    surface.addEventListener('click', event => {
      if (event.target.closest('a[href], [data-menu-close]')) closeMenu(true);
    });
  });

  function closeOutsideMenu(event) {
    if (current && !current.surface.contains(event.target) && !current.trigger.contains(event.target)) closeMenu();
  }
  document.addEventListener('pointerdown', closeOutsideMenu);
  document.addEventListener('focusin', closeOutsideMenu);
  document.addEventListener('keydown', event => {
    if (!current) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    const { surface, trigger } = current;
    if (event.target === trigger) return;
    if (event.key === 'Tab') {
      // The surface sits at the end of body. Resume at the trigger when leaving it.
      const items = getMenuItems(surface);
      if (surface.getAttribute('role') === 'menu' || event.target === items.at(event.shiftKey ? 0 : -1)) closeMenu(true);
      return;
    }
    if (surface.getAttribute('role') !== 'menu') return;
    if (event.key === ' ' && document.activeElement?.matches('[role="menuitem"]')) {
      event.preventDefault();
      document.activeElement.click();
      return;
    }
    const items = getMenuItems(surface);
    const index = items.indexOf(document.activeElement);
    let next;
    if (event.key === 'ArrowDown') next = items[(index + 1) % items.length];
    else if (event.key === 'ArrowUp') next = items[(index - 1 + items.length) % items.length];
    else if (event.key === 'Home') next = items[0];
    else if (event.key === 'End') next = items.at(-1);
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      letters = (now - lastLetterAt < 500 ? letters : '') + event.key.toLocaleLowerCase();
      lastLetterAt = now;
      next = items.find(item => item.textContent.trim().toLocaleLowerCase().startsWith(letters));
    }
    if (next) {
      event.preventDefault();
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest' });
    }
  });
  window.addEventListener('resize', positionMenu);
  window.addEventListener('scroll', positionMenu);
  window.visualViewport?.addEventListener('resize', positionMenu);
  window.visualViewport?.addEventListener('scroll', positionMenu);
}());
