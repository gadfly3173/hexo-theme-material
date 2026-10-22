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
    const panels = $('.panel');
    panels.each(function () {
      const panel = $(this);
      const trigger = $(`[href="#${panel.attr('id')}"]`);
      panel.prop('inert', true);
      $('<button type="button" class="closer" aria-label="关闭信息面板" />').appendTo(panel).on('click', () => panel.trigger('---hide'));
      panel.on('click', event => event.stopPropagation())
        .on('---toggle', () => panel.triggerHandler(panel.hasClass('active') ? '---hide' : '---show'))
        .on('---show', () => {
          if (body.hasClass('content-active')) panels.trigger('---hide');
          panel.prop('inert', false);
          panel.addClass('active');
          trigger.addClass('active');
          trigger.attr('aria-expanded', 'true');
          body.addClass('content-active');
          panel.find('.closer').trigger('focus');
        }).on('---hide', () => {
          if (panel[0].contains(document.activeElement)) trigger.first().trigger('focus');
          panel.prop('inert', true);
          panel.removeClass('active');
          trigger.removeClass('active');
          trigger.attr('aria-expanded', 'false');
          body.removeClass('content-active');
        });
      trigger.attr('aria-expanded', 'false').on('click', event => {
        event.preventDefault();
        event.stopPropagation();
        panel.trigger('---toggle');
      });
    });
    body.on('click', event => {
      if (!body.hasClass('content-active')) return;
      event.preventDefault();
      event.stopPropagation();
      panels.trigger('---hide');
    });
    viewport.on('keyup', event => {
      if (event.key === 'Escape' && body.hasClass('content-active')) {
        event.preventDefault();
        panels.trigger('---hide');
      }
    });
    $('#footer .copyright').each(function () {
      const copyright = $(this);
      const original = copyright.parent();
      const narrow = original.parent().children().last();
      skel.on('+medium', () => copyright.appendTo(narrow)).on('-medium', () => copyright.appendTo(original));
    });
    const gallery = $('#main');
    gallery.children('.thumb').each(function () {
      const thumbnail = $(this);
      const image = thumbnail.find('.image');
      const picture = image.children('img');
      if (!image.length) return;
      const position = picture.data('position');
      if (position) picture.css('object-position', position);
      if (skel.vars.IEVersion < 11) thumbnail.css('cursor', 'pointer').on('click', () => image.trigger('click'));
    });
    gallery.poptrox({
      baseZIndex: 20000,
      caption(image) {
        return image.nextAll().toArray().map(element => element.outerHTML).join('');
      },
      fadeSpeed: reducedMotion ? 0 : 300,
      onPopupClose: () => body.removeClass('modal-active'),
      onPopupOpen: () => body.addClass('modal-active'),
      overlayOpacity: 0, popupCloserText: '', popupHeight: 150, popupLoaderText: '',
      popupSpeed: reducedMotion ? 0 : 300, popupWidth: 150,
      selector: '.thumb > a.image', usePopupCaption: true, usePopupCloser: true,
      usePopupDefaultStyling: false, usePopupForceClose: true, usePopupLoader: true,
      usePopupNav: true, windowMargin: 50
    });
    skel.on('-xsmall', () => { gallery[0]._poptrox.windowMargin = 50; })
      .on('+xsmall', () => { gallery[0]._poptrox.windowMargin = 0; });
  });
}(jQuery));
