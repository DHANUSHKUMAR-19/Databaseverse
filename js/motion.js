/* ═══════════════════════════════════════════════════════════
   DatabaseVerse — motion.js
   Glossy cinematic layer: starfields, floating glass chips,
   scroll reveals, counters, pointer tilt/glare, magnetic
   CTAs, marquee, Verse Map planet gloss.
   Progressive enhancement only — every feature works without
   this file, and prefers-reduced-motion disables movement.
   ═══════════════════════════════════════════════════════════ */

const dvReduced = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const dvFinePointer = () =>
  window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* Deterministic pseudo-random so stars don't reshuffle per load */
function dvRand(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function dvShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

/* ── Starfields + floating chips + scroll cue ───────────── */
function dvHeroDressing(reduced) {
  document.querySelectorAll('.hero, .pg-hero, .tools-hero, .learn-hero').forEach((hero, hi) => {
    if (hero.querySelector('.dv-stars')) return;
    const rand = dvRand(1234 + hi * 777);
    const layer = document.createElement('div');
    layer.className = 'dv-stars';
    layer.setAttribute('aria-hidden', 'true');
    const count = hero.classList.contains('hero') ? 90 : 55;
    let html = '';
    for (let i = 0; i < count; i++) {
      const size = (rand() * 2 + 1).toFixed(1);
      html += `<span class="dv-star" style="left:${(rand() * 100).toFixed(2)}%;` +
        `top:${(rand() * 100).toFixed(2)}%;width:${size}px;height:${size}px;` +
        `--tw:${(2 + rand() * 3.5).toFixed(2)}s;animation-delay:${(-rand() * 4).toFixed(2)}s"></span>`;
    }
    layer.innerHTML = html;
    hero.prepend(layer);
  });

  const hero = document.querySelector('.hero');
  if (!hero || hero.querySelector('.dv-float-chip')) return;
  const chips = [
    ['PostgreSQL · SQL', '#22c55e', '6%', '24%', '0s'],
    ['Redis · Cache', '#f87171', '5%', '62%', '1.2s'],
    ['Pinecone · Vector', '#60a5fa', '82%', '22%', '0.6s'],
    ['Neo4j · Graph', '#f59e0b', '83%', '60%', '1.8s'],
    ['MongoDB · NoSQL', '#a78bfa', '74%', '82%', '0.3s'],
  ];
  chips.forEach(([label, color, left, top, delay]) => {
    const chip = document.createElement('span');
    chip.className = 'dv-float-chip';
    chip.setAttribute('aria-hidden', 'true');
    chip.style.left = left; chip.style.top = top;
    chip.style.animationDelay = delay;
    chip.style.color = color;
    chip.innerHTML = `<i style="background:${color}"></i><span style="color:#e2e8f0">${label}</span>`;
    hero.appendChild(chip);
  });
  if (!reduced) {
    const cue = document.createElement('span');
    cue.className = 'dv-scroll-cue';
    cue.setAttribute('aria-hidden', 'true');
    hero.appendChild(cue);
  }
}

/* ── Nav shrink + scroll progress + parallax (one rAF) ───── */
function dvScrollSystem(reduced) {
  const nav = document.querySelector('.site-nav');
  const bar = document.createElement('div');
  bar.className = 'dv-scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  const layers = reduced ? [] : [...document.querySelectorAll('.dv-stars, .hero-lines')];
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY || 0;
    if (nav) nav.classList.toggle('dv-scrolled', y > 24);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    layers.forEach((el, i) => {
      if (y < window.innerHeight * 1.2) {
        el.style.transform = `translate3d(0, ${(y * (0.05 + i * 0.03)).toFixed(1)}px, 0)`;
      }
    });
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* ── Scroll reveals with stagger ─────────────────────────── */
function dvReveals(reduced) {
  const selector = [
    '.section-title', '.section-sub', '.stats-strip .stat', '.galaxy-layout',
    '.journey-card', '.daily-card', '.xp-card', '.cat-section-header',
    '.db-card', '.uc-card', '.quiz-card', '.compare-selects', '#compareResult',
    '.pg-info-card', '.tool-card', '.bench-card', '.migration-card',
    '.gterm', '.iqa-card', '.world-card', '.arch-stage', '.lab-card', '.path-body',
    '.newsletter-strip h2', '.newsletter-strip p',
    '.newsletter-form', '.editor-shell', '.engine-tabs', '.tool-nav', '.learn-tabs',
  ].join(',');
  const els = [...document.querySelectorAll(selector)];
  if (!els.length) return;
  if (reduced || !('IntersectionObserver' in window)) return; // stay visible
  const perParent = new Map();
  els.forEach(el => {
    if (!el.getClientRects().length) return; // hidden section (preview bundle): stay visible
    const parent = el.parentElement;
    const idx = perParent.get(parent) || 0;
    perParent.set(parent, idx + 1);
    el.style.setProperty('--rd', `${Math.min(idx, 7) * 0.07}s`);
    el.classList.add('reveal');
  });
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
  els.forEach(el => io.observe(el));
  /* Safety net: never leave content hidden */
  setTimeout(() => els.forEach(el => el.classList.add('in')), 4000);
}

/* ── Animated counters ───────────────────────────────────── */
function dvCounters(reduced) {
  const nums = [...document.querySelectorAll('.stat-num')];
  if (!nums.length || reduced || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);
      const el = entry.target;
      const target = parseInt(el.textContent, 10);
      if (!Number.isFinite(target)) return;
      const start = performance.now(), dur = 1300;
      const tick = now => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) window.requestAnimationFrame(tick);
      };
      window.requestAnimationFrame(tick);
    });
  }, { threshold: 0.4 });
  nums.forEach(el => io.observe(el));
}

/* ── Pointer tilt + specular glare ───────────────────────── */
function dvTilt(reduced) {
  if (reduced || !dvFinePointer()) return;
  const selector = '.db-card, .journey-card, .uc-card, .pg-info-card, .bench-card, .migration-card, .world-card, .lab-card';
  document.querySelectorAll(selector).forEach(card => {
    let raf = 0;
    card.addEventListener('pointermove', e => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        card.style.setProperty('--ry', `${((px - 0.5) * 7).toFixed(2)}deg`);
        card.style.setProperty('--rx', `${((0.5 - py) * 7).toFixed(2)}deg`);
        card.classList.add('tilt');
      });
    });
    card.addEventListener('pointerleave', () => card.classList.remove('tilt'));
  });
}

/* ── Magnetic primary CTAs ───────────────────────────────── */
function dvMagnetic(reduced) {
  if (reduced || !dvFinePointer()) return;
  document.querySelectorAll('.hero-actions .btn, .nav-pill').forEach(btn => {
    btn.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.16;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
      btn.style.transform = `translate(${dx.toFixed(1)}px, ${(dy - 2).toFixed(1)}px)`;
    });
    btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
  });
}

/* ── Database name marquee (names read from rendered cards) ─ */
function dvMarquee() {
  const strip = document.querySelector('.stats-strip');
  if (!strip || document.querySelector('.dv-marquee')) return;
  const names = [...document.querySelectorAll('.db-name')].map(el => el.textContent.trim());
  if (names.length < 8) return;
  const half = names.map((n, i) => i % 4 === 0 ? `<b>${n}</b>` : `<span>${n}</span>`).join('');
  const wrap = document.createElement('div');
  wrap.className = 'dv-marquee';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<div class="dv-marquee-track">${half}${half}</div>`;
  strip.after(wrap);
}

/* ── Verse Map: glossy planets + detail pop + pause offscreen ─ */
function dvGalaxyGloss(reduced) {
  const stage = document.getElementById('galaxyStage');
  const svg = stage && stage.querySelector('.galaxy-svg');
  if (svg && !svg.querySelector('defs')) {
    const cats = {};
    svg.querySelectorAll('.galaxy-planet').forEach(node => {
      const body = node.querySelector('.galaxy-planet-body');
      if (body) cats[node.dataset.cat] = body.getAttribute('fill');
    });
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = Object.entries(cats).map(([cat, color]) => {
      const id = 'dv-planet-' + cat.toLowerCase().replace(/[^a-z]+/g, '-');
      return `<radialGradient id="${id}" cx="32%" cy="28%" r="85%">
        <stop offset="0%" stop-color="${dvShade(color, 120)}"/>
        <stop offset="38%" stop-color="${dvShade(color, 38)}"/>
        <stop offset="72%" stop-color="${color}"/>
        <stop offset="100%" stop-color="${dvShade(color, -85)}"/>
      </radialGradient>`;
    }).join('') + `<radialGradient id="dv-core" cx="35%" cy="30%" r="85%">
        <stop offset="0%" stop-color="#f7ffe0"/><stop offset="45%" stop-color="#c6f16d"/>
        <stop offset="100%" stop-color="#4d7c0f"/></radialGradient>`;
    svg.prepend(defs);
    svg.querySelectorAll('.galaxy-planet').forEach(node => {
      const body = node.querySelector('.galaxy-planet-body');
      if (!body) return;
      const id = 'dv-planet-' + node.dataset.cat.toLowerCase().replace(/[^a-z]+/g, '-');
      body.setAttribute('fill', `url(#${id})`);
      const cx = parseFloat(body.getAttribute('cx'));
      const cy = parseFloat(body.getAttribute('cy'));
      const r = parseFloat(body.getAttribute('r'));
      const spec = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
      spec.setAttribute('class', 'galaxy-planet-spec');
      spec.setAttribute('cx', (cx - r * 0.36).toFixed(1));
      spec.setAttribute('cy', (cy - r * 0.42).toFixed(1));
      spec.setAttribute('rx', (r * 0.34).toFixed(1));
      spec.setAttribute('ry', (r * 0.2).toFixed(1));
      spec.setAttribute('fill', 'rgba(255,255,255,0.75)');
      spec.setAttribute('pointer-events', 'none');
      body.after(spec);
    });
    const core = svg.querySelector('.galaxy-core');
    if (core) core.setAttribute('fill', 'url(#dv-core)');
  }

  const detail = document.getElementById('galaxyDetail');
  if (detail && !reduced && 'MutationObserver' in window) {
    let timer = 0;
    new MutationObserver(() => {
      detail.classList.remove('dv-pop');
      void detail.offsetWidth; /* restart animation */
      detail.classList.add('dv-pop');
      clearTimeout(timer);
      timer = setTimeout(() => detail.classList.remove('dv-pop'), 900);
    }).observe(detail, { childList: true });
  }

  if (stage && 'IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      entries.forEach(e => stage.classList.toggle('dv-paused', !e.isIntersecting));
    }, { threshold: 0.02 }).observe(stage);
  }
}

/* ── Flashcard flip ──────────────────────────────────────── */
function dvFlashFlip(reduced) {
  if (reduced) return;
  document.addEventListener('click', e => {
    const card = e.target.closest && e.target.closest('.flash-card');
    if (!card) return;
    card.classList.remove('dv-flip');
    void card.offsetWidth;
    card.classList.add('dv-flip');
  });
}


/* ── Intro loader + page-enter ───────────────────────────── */
function dvIntro(reduced) {
  document.body.classList.add('dv-page-enter');
  let seen = false;
  try { seen = sessionStorage.getItem('dv-intro-seen') === '1'; } catch {}
  if (seen || reduced) return;
  const intro = document.createElement('div');
  intro.className = 'dv-intro';
  intro.setAttribute('role', 'status');
  intro.setAttribute('aria-label', 'Loading DatabaseVerse');
  intro.innerHTML = `<div class="dv-intro-inner">
      <div class="dv-intro-orb" aria-hidden="true"></div>
      <div class="dv-intro-word">Database<em>Verse</em></div>
      <div class="dv-intro-sub">Entering the verse</div>
    </div>`;
  document.body.appendChild(intro);
  try { sessionStorage.setItem('dv-intro-seen', '1'); } catch {}
  const dismiss = () => {
    intro.classList.add('done');
    setTimeout(() => intro.remove(), 650);
  };
  const timer = setTimeout(dismiss, 780);
  intro.addEventListener('click', () => { clearTimeout(timer); dismiss(); });
  window.addEventListener('keydown', function once() {
    clearTimeout(timer); dismiss();
    window.removeEventListener('keydown', once);
  });
}

/* ── Page transitions (real pages + single-file preview) ─── */
function dvPageTransitions(reduced) {
  const veil = document.createElement('div');
  veil.className = 'dv-veil';
  veil.setAttribute('aria-hidden', 'true');
  document.body.appendChild(veil);
  window.addEventListener('pageshow', () => veil.classList.remove('on'));
  if (reduced) return;
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const href = a.getAttribute('href') || '';
    if (!/^(index|playground|tools|learn)\.html(\?|#|$)/.test(href)) return;
    if (a.target === '_blank') return;
    const inPreview = !!document.querySelector('[data-dv-page]');
    const samePageAnchor = href.includes('#') &&
      href.split('#')[0] === (location.pathname.split('/').pop() || 'index.html');
    if (samePageAnchor && !inPreview) return;
    veil.classList.add('on');
    if (inPreview) {
      /* Preview router switches sections under the veil */
      setTimeout(() => veil.classList.remove('on'), 360);
      return;
    }
    e.preventDefault();
    const go = () => { location.href = href; };
    if (document.startViewTransition) {
      try { document.startViewTransition(go); return; } catch {}
    }
    setTimeout(go, 300);
  }, true);
}

/* Theme changer: js/nav.js initTheme (every page, incl. generated). */

/* ── Cursor glow, particles, ripple ──────────────────────── */
function dvCursorGlow(reduced) {
  if (reduced || !dvFinePointer()) return;
  const glow = document.createElement('div');
  glow.className = 'dv-cursor-glow';
  glow.setAttribute('aria-hidden', 'true');
  document.body.appendChild(glow);
  let raf = 0, x = -600, y = -600;
  window.addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    glow.classList.add('on');
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      glow.style.transform = `translate(${x - 260}px, ${y - 260}px)`;
    });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => glow.classList.remove('on'));
}

function dvBurst(x, y, count = 16) {
  if (dvReduced()) return;
  const colors = ['#fbbf24', '#f472b6', '#a78bfa', '#2dd4bf', '#60a5fa', '#ffffff'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    const size = 3 + Math.random() * 5;
    const color = colors[i % colors.length];
    p.className = 'dv-particle';
    p.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color};color:${color}`;
    document.body.appendChild(p);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 46 + Math.random() * 96;
    if (!p.animate) { setTimeout(() => p.remove(), 60); continue; }
    const anim = p.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(angle) * dist - size / 2}px, ${Math.sin(angle) * dist + 34}px) scale(0)`,
        opacity: 0 },
    ], { duration: 720 + Math.random() * 420, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    anim.onfinish = () => p.remove();
    setTimeout(() => p.remove(), 1400);
  }
}

function dvParticlesAndRipple(reduced) {
  if (reduced) return;
  document.addEventListener('click', e => {
    const planet = e.target.closest && e.target.closest('.galaxy-planet');
    if (planet) dvBurst(e.clientX, e.clientY, 18);
    const btn = e.target.closest &&
      e.target.closest('.btn, .arch-opt, .path-tab, .cat-pill, .eng-tab, .tool-nav-btn, .learn-tab');
    if (btn) {
      const r = btn.getBoundingClientRect();
      const ripple = document.createElement('span');
      const size = Math.max(r.width, r.height) * 2.1;
      ripple.className = 'dv-ripple';
      ripple.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${size}px;height:${size}px`;
      btn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 700);
    }
  });
}

/* ── Rotating hero word, heading stagger, label scramble ─── */
function dvRotatingWord(reduced) {
  const el = document.getElementById('heroRotate');
  if (!el || reduced) return;
  const words = ['alive.', 'mapped.', 'compared.', 'queryable.', 'yours.'];
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    el.classList.add('out');
    setTimeout(() => {
      i = (i + 1) % words.length;
      el.textContent = words[i];
      el.classList.remove('out');
      el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    }, 460);
  }, 3400);
}

function dvHeadingWords(reduced) {
  if (reduced || !('IntersectionObserver' in window)) return;
  const titles = [...document.querySelectorAll('.section-title')];
  titles.forEach(title => {
    let wi = 0;
    const walk = node => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(part => {
            if (!part.trim()) { frag.appendChild(document.createTextNode(part)); return; }
            const span = document.createElement('span');
            span.className = 'dv-word';
            span.style.setProperty('--wi', wi++);
            span.textContent = part;
            frag.appendChild(span);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && !child.classList.contains('dv-word')) walk(child);
      });
    };
    walk(title);
  });
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('dv-words-in'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.35 });
  titles.forEach(t => io.observe(t));
  setTimeout(() => titles.forEach(t => t.classList.add('dv-words-in')), 4500);
}

function dvScrambleLabels(reduced) {
  if (reduced || !('IntersectionObserver' in window)) return;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789✦◈⬡';
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);
      const el = entry.target;
      const original = el.textContent;
      if (original.length > 42) return;
      let frame = 0;
      const total = 16;
      const tick = () => {
        frame++;
        const settled = Math.floor((frame / total) * original.length);
        el.textContent = original.slice(0, settled) +
          [...original.slice(settled)].map(ch =>
            ch === ' ' ? ' ' : chars[Math.floor(Math.random() * chars.length)]).join('');
        el.classList.add('dv-scrambling');
        if (frame < total) setTimeout(tick, 34);
        else { el.textContent = original; el.classList.remove('dv-scrambling'); }
      };
      tick();
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('.section-label').forEach(el => io.observe(el));
}

/* ── Hero scroll scale/fade ──────────────────────────────── */
function dvHeroScroll(reduced) {
  if (reduced) return;
  const content = document.querySelector('.hero-content');
  if (!content) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY || 0;
    const p = Math.min(1, y / (window.innerHeight * 0.85));
    content.style.transform = `translateY(${(p * 64).toFixed(1)}px) scale(${(1 - p * 0.055).toFixed(4)})`;
    content.style.opacity = String(1 - p * 0.72);
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }, { passive: true });
}

/* ── Supernova easter egg: Konami code or 5 logo clicks ──── */
function dvSupernova() {
  const fire = () => {
    if (dvReduced()) return;
    const flash = document.createElement('div');
    flash.className = 'dv-supernova-flash';
    document.body.appendChild(flash);
    document.body.classList.add('dv-supernova');
    for (let i = 0; i < 5; i++) {
      setTimeout(() => dvBurst(
        window.innerWidth * (0.2 + Math.random() * 0.6),
        window.innerHeight * (0.2 + Math.random() * 0.45), 26), i * 130);
    }
    const toast = document.getElementById('toast');
    if (toast) {
      toast.querySelector('.toast-msg').textContent = 'Supernova! You found the easter egg ✦';
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2600);
    }
    setTimeout(() => { flash.remove(); document.body.classList.remove('dv-supernova'); }, 1400);
  };
  const seq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let at = 0;
  window.addEventListener('keydown', e => {
    at = e.key === seq[at] ? at + 1 : (e.key === seq[0] ? 1 : 0);
    if (at === seq.length) { at = 0; fire(); }
  });
  let clicks = 0, timer = 0;
  document.querySelector('.nav-logo')?.addEventListener('click', e => {
    clicks++;
    clearTimeout(timer);
    timer = setTimeout(() => { clicks = 0; }, 1600);
    if (clicks >= 5) { e.preventDefault(); clicks = 0; fire(); }
  });
}

export function initMotion() {
  if (document.body.dataset.dvMotion) return;
  document.body.dataset.dvMotion = '1';
  const reduced = dvReduced();
  try {
    dvIntro(reduced);
    /* theme changer lives in nav.js initTheme (all pages) */
    dvPageTransitions(reduced);
    dvHeroDressing(reduced);
    dvScrollSystem(reduced);
    dvMarquee();
    dvGalaxyGloss(reduced);
    dvReveals(reduced);
    dvCounters(reduced);
    dvTilt(reduced);
    dvMagnetic(reduced);
    dvFlashFlip(reduced);
    dvCursorGlow(reduced);
    dvParticlesAndRipple(reduced);
    dvRotatingWord(reduced);
    dvHeadingWords(reduced);
    dvScrambleLabels(reduced);
    dvHeroScroll(reduced);
    dvSupernova();
  } catch (err) {
    /* Motion must never break the site */
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  }
}
