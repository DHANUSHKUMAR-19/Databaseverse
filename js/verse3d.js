/* Verse 3D motion layer — enhancement only. Static HTML carries all
   content; this adds parallax, tilt/glare, reveals and counters.
   Respects prefers-reduced-motion; pauses off-screen/hidden. */
(function () {
  'use strict';
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* Pause hero loops when hidden or hero scrolled away */
  var hero = document.querySelector('.flag-hero');
  function setPaused(p) { document.documentElement.classList.toggle('dv3d-paused', p); }
  document.addEventListener('visibilitychange', function () { setPaused(document.hidden); });
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { setPaused(!e[0].isIntersecting || document.hidden); },
      { threshold: 0.02 }).observe(hero);
  }

  if (reduced) return;

  /* Hero parallax: scene + grid tilt toward pointer (desktop) */
  var scene = document.querySelector('.dv3d-scene');
  var grid = document.querySelector('.calm-home .flag-hero-grid');
  if (hero && scene && fine) {
    var raf = 0, tx = 0, ty = 0;
    hero.addEventListener('pointermove', function (ev) {
      var r = hero.getBoundingClientRect();
      tx = (ev.clientX - r.left) / r.width - 0.5;
      ty = (ev.clientY - r.top) / r.height - 0.5;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0;
        scene.style.transform = 'translate3d(' + (tx * -26) + 'px,' + (ty * -18) + 'px,0)';
        if (grid) grid.style.transform =
          'perspective(1400px) rotateY(' + (tx * 3.2) + 'deg) rotateX(' + (ty * -2.4) + 'deg)';
      });
    });
    hero.addEventListener('pointerleave', function () {
      scene.style.transform = ''; if (grid) grid.style.transform = '';
    });
  }

  /* 3D tilt + glare on cards */
  var tiltSel = '.hero-pathway,.intern-pick,.pillar,.explore-tile,.trend-card,.today-card,.flag-demo';
  document.querySelectorAll(tiltSel).forEach(function (el) {
    el.classList.add('dv3d-tilt');
    if (!fine) return;
    el.addEventListener('pointermove', function (ev) {
      var r = el.getBoundingClientRect();
      var px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
      el.classList.add('dv3d-tilting');
      el.style.setProperty('--ry', ((px - 0.5) * 10).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - py) * 8).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    });
    el.addEventListener('pointerleave', function () {
      el.classList.remove('dv3d-tilting');
      el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
    });
  });

  /* Magnetic primary buttons */
  if (fine) document.querySelectorAll('.btn-intern,.btn-amber').forEach(function (el) {
    el.addEventListener('pointermove', function (ev) {
      var r = el.getBoundingClientRect();
      el.style.transform = 'translate(' + ((ev.clientX - r.left - r.width / 2) * 0.14) + 'px,' +
        ((ev.clientY - r.top - r.height / 2) * 0.22) + 'px)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  });

  /* Scroll reveals with stagger; safety: everything shows within 3s */
  var revealSel = '.calm-head,.pillar,.intern-pick,.explore-tile,.trend-card,.today-card,.popular-list li,.vm-stage,.hero-stat';
  var items = Array.prototype.slice.call(document.querySelectorAll(revealSel));
  if ('IntersectionObserver' in window && items.length) {
    items.forEach(function (el, i) {
      el.classList.add('dv3d-reveal');
      el.style.setProperty('--rd', ((i % 6) * 0.07) + 's');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { var el = e.target; el.classList.add('dv3d-in'); io.unobserve(el);
          setTimeout(function () { el.classList.remove('dv3d-reveal', 'dv3d-in'); }, 1400); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () {
      items.forEach(function (el) { el.classList.remove('dv3d-reveal', 'dv3d-in'); });
    }, 3000);
  }

  /* Animated counters (hero stats) — static text is the fallback */
  document.querySelectorAll('.hero-stat b').forEach(function (el) {
    var target = parseInt(el.textContent, 10);
    if (!target || !('IntersectionObserver' in window)) return;
    var done = false;
    new IntersectionObserver(function (entries, obs) {
      if (!entries[0].isIntersecting || done) return;
      done = true; obs.disconnect();
      var start = performance.now(), dur = 1300;
      (function tick(now) {
        var p = Math.min(1, (now - start) / dur);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick); else el.textContent = target;
      })(start);
    }, { threshold: 0.4 }).observe(el);
  });
})();
