/* jslint browser: true */
/* global $, jQuery, alert */
(function ($) {
  'use strict';
  if (!$) return;

$(document).ready(() => {
  // The async bundle may arrive after the browser has already emitted load.
  if (typeof componentHandler !== 'undefined') {
    document.documentElement.classList.add('mdl-js');
    componentHandler.upgradeAllRegistered();
  }
  // MDL creates the menu container during upgrade, including on cached visits.
  document.querySelectorAll('.post-toc-wrap').forEach(toc => {
    if (toc.parentElement.classList.contains('mdl-menu__container')) toc.parentElement.style.position = 'fixed';
  });
  Array.prototype.forEach.call(document.querySelectorAll('.mdl-card__media'), (el) => {
    const link = el.querySelector('a');
    if (!link) {
      return;
    }
    const target = link.getAttribute('href');
    if (!target) {
      return;
    }
    el.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.target.closest('a, button, input')) return;
      location.href = target;
    });
  });

  // Auto fill visitor-url "http://"
  $('#visitor-url').focus(function () {
    this.placeholder = 'http://';
  });
  $('#visitor-url').blur(function () {
    this.placeholder = '';
  });

  // Auto hidden share/tags popup block
  $('#article-fuctions-share-button, #article-functions-viewtags-button').click(() => {
    $('.is-visible').removeClass('is-visible');
  });

  // Add 'fab' class to the PageNav <a>
  $('.fabs .prev, .fabs .next, .fabs .prev-content').addClass('fab');

  // Click anywhere to close the FAB menu
  $(document).click(() => {
    if ($('#prime').hasClass('is-visible')) {
      $('#prime').click();
    }
  });
  $('#prime').click((e) => {
    e.stopPropagation();
    return false;
  });

});

$(window).scroll((event) => {
  const scroll = $(window).scrollTop();
  if (scroll > 300) {
    $('#back-to-top').addClass('btt-visible');
  } else {
    $('#back-to-top').removeClass('btt-visible');
  }

  const footerOffset = $('.mdl-mini-footer').offset()?.top || document.body.scrollHeight;
  const windowHeight = $(window).height();
  if (scroll > footerOffset - windowHeight + 42) {
    $('#back-to-top').addClass('btt-docked');
  } else {
    $('#back-to-top').removeClass('btt-docked');
  }
});

// Add JQuery animation to bootstrap dropdown elements.
(function ($) {
  const dropdown = $('.dropdown');

  // Add slidedown animation to dropdown
  dropdown.on('show.bs.dropdown', function (e) {
    $(this).find('.dropdown-menu').first().stop(true, true)
      .slideDown();
  });

  // Add slideup animation to dropdown
  dropdown.on('hide.bs.dropdown', function (e) {
    $(this).find('.dropdown-menu').first().stop(true, true)
      .slideUp();
  });
}(jQuery));


(function (removeClass) {
  jQuery.fn.removeClass = function (value) {
    if (value && typeof value.test === 'function') {
      for (let i = 0, l = this.length; i < l; i++) {
        const elem = this[i];
        if (elem.nodeType === 1 && elem.className) {
          const classNames = elem.className.split(/\s+/);

          for (let n = classNames.length; n--;) {
            if (value.test(classNames[n])) {
              classNames.splice(n, 1);
            }
          }
          elem.className = jQuery.trim(classNames.join(' '));
        }
      }
    } else {
      removeClass.call(this, value);
    }
    return this;
  };
}(jQuery.fn.removeClass));
}(window.jQuery));
