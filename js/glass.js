/* glass.js — Apple Liquid Glass behaviour layer (self-initialising).
   Nav scroll state, pointer spotlight/tilt on tiles, scroll reveals,
   demo-card swap animation. Reduced-motion + fine-pointer safe. */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  function init() {
    /* Nav condenses slightly on scroll (apple.com global-nav behaviour) */
    var nav = document.querySelector('.site-nav');
    if (nav) {
      var ticking = false;
      var onScroll = function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          nav.classList.toggle('glass-scrolled', window.scrollY > 24);
          ticking = false;
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    /* Scroll reveals for tile sections */
    var revealEls = document.querySelectorAll(
      '.pillar, .popular-list li, .today-card, .calm-head, .flag-demo, .newsletter-strip');
    if (reduced || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('glass-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('glass-in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
      revealEls.forEach(function (el, i) {
        if (!el.getClientRects().length) { el.classList.add('glass-in'); return; }
        el.classList.add('glass-reveal');
        el.style.transitionDelay = Math.min(i % 4, 3) * 70 + 'ms';
        io.observe(el);
      });
      setTimeout(function () { revealEls.forEach(function (el) { el.classList.add('glass-in'); }); }, 2500);
    }

    /* Pointer spotlight + gentle tilt on pillar tiles (desktop only) */
    if (fine && !reduced) {
      document.querySelectorAll('.pillar').forEach(function (tile) {
        tile.addEventListener('pointermove', function (e) {
          var r = tile.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width;
          var y = (e.clientY - r.top) / r.height;
          tile.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
          tile.style.setProperty('--my', (y * 100).toFixed(1) + '%');
          tile.style.transform =
            'perspective(900px) rotateX(' + ((0.5 - y) * 4).toFixed(2) + 'deg)' +
            ' rotateY(' + ((x - 0.5) * 5).toFixed(2) + 'deg) translateY(-6px)';
        });
        tile.addEventListener('pointerleave', function () { tile.style.transform = ''; });
      });
    }

    /* Animate hero demo recommendation swaps */
    var card = document.getElementById('flagDemoCard');
    if (card && !reduced && 'MutationObserver' in window) {
      var mo = new MutationObserver(function () {
        card.classList.remove('glass-swap');
        void card.offsetWidth; /* restart animation */
        card.classList.add('glass-swap');
      });
      mo.observe(card, { childList: true, subtree: true, characterData: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
