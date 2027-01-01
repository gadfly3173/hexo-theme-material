(function ($) {
  'use strict';
  skel.breakpoints({
    xlarge: '(max-width: 1680px)', large: '(max-width: 1280px)',
    medium: '(max-width: 980px)', small: '(max-width: 736px)', xsmall: '(max-width: 480px)'
  });
  $(function () {
    const viewport = $(window);
    const body = $('body');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (skel.vars.IEVersion < 12) body.addClass('ie');
    if (skel.vars.mobile) body.addClass('touch');
    if (skel.canUse('transition')) {
      body.addClass('loading');
      const revealPhotos = () => window.setTimeout(() => body.removeClass('loading'), reducedMotion ? 0 : 100);
      // The script queue can finish after load has already fired.
      if (document.readyState === 'complete') revealPhotos();
      else viewport.one('load', revealPhotos);
      let resizeTimer;
      viewport.on('resize', () => {
        window.clearTimeout(resizeTimer);
        body.addClass('resizing');
        resizeTimer = window.setTimeout(() => body.removeClass('resizing'), 100);
      });
    }
    viewport.scrollTop(0);
    $('form').placeholder();
    const gallery = $('#main');
    const panel = document.getElementById('footer');
    if (panel) {
      const trigger = document.querySelector('#header [href="#footer"]');
      const close = panel.querySelector('.closer');
      function setPanelOpen(open) {
        gallery.prop('inert', open);
        panel.inert = !open;
        panel.classList.toggle('active', open);
        trigger.classList.toggle('active', open);
        trigger.setAttribute('aria-expanded', String(open));
        body.toggleClass('content-active', open);
        if (open) panel.scrollTop = 0;
        (open ? close : trigger).focus();
      }
      trigger.addEventListener('click', event => {
        event.preventDefault();
        setPanelOpen(panel.inert);
      });
      close.addEventListener('click', () => setPanelOpen(false));
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !panel.inert) setPanelOpen(false);
      });
      document.addEventListener('click', event => {
        if (!panel.inert && !panel.contains(event.target) && !trigger.contains(event.target)) setPanelOpen(false);
      });
    }
    let opener;
    const photos = gallery.find('.thumb > a.image');
    const links = photos.toArray().map(photo => photo.getAttribute('href'));
    gallery.poptrox({
      baseZIndex: 20000,
      caption(image) {
        return image.nextAll().toArray().map(element => element.outerHTML).join('');
      },
      fadeSpeed: reducedMotion ? 0 : 300,
      onPopupClose() {
        body.removeClass('modal-active');
        document.getElementById('wrapper').inert = false;
        opener?.focus({ preventScroll: true });
      },
      onPopupOpen() {
        opener = document.activeElement;
        body.addClass('modal-active');
        document.getElementById('wrapper').inert = true;
      },
      overlayOpacity: 0, popupCloserText: '', popupHeight: 150, popupLoaderText: '',
      popupSpeed: reducedMotion ? 0 : 300, popupWidth: 150,
      selector: '.thumb > a.image', usePopupCaption: true, usePopupCloser: true,
      usePopupDefaultStyling: false, usePopupForceClose: true, usePopupLoader: true,
      usePopupNav: true, windowMargin: 50
    });
    // Poptrox removes href and forces outline:0, which makes the links unreachable by keyboard.
    photos.attr('href', index => links[index]).css('outline', '');
    // Poptrox creates a span and only shows the popup after the opening fade.
    const popup = $('.poptrox-popup');
    const closePhoto = popup.find('.closer').attr({ role: 'button', tabindex: 0, 'aria-label': document.body.dataset.closeLabel });
    closePhoto.on('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        closePhoto.trigger('click');
      }
    });
    popup.on('poptrox_switch', () => closePhoto.trigger('focus'));
    skel.on('-xsmall', () => { gallery[0]._poptrox.windowMargin = 50; })
      .on('+xsmall', () => { gallery[0]._poptrox.windowMargin = 0; });
  });
}(jQuery));
