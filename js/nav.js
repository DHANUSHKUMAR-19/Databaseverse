/**
 * js/nav.js
 * Mobile nav toggle, active page highlight, toast, clipboard, newsletter
 */
'use strict';

/* ── Flash announcement: Internships & Jobs, impossible to miss ──
   Static on home/internships/careers for instant paint; injected
   site-wide here on every other page. Rotates two messages,
   dismissible for the rest of the day, reduced-motion safe. */
export const DV_FLASH_MESSAGES = [
  { html: '<strong>🎓 Internships Jan–Feb 2027 open</strong><span class="dv-flash-sub"> — Bengaluru · Chennai · Remote</span>', label: 'internships-jan-feb-2027' },
  { html: '<strong>💼 36 remote data &amp; AI jobs hiring now</strong><span class="dv-flash-sub"> — refreshed daily, apply at the source</span>', label: 'remote-data-ai-jobs' },
];
export function initFlashBar() {
  const today = new Date().toISOString().slice(0, 10);
  let dismissed = false;
  try { dismissed = localStorage.getItem('dv-flash-dismissed-v2') === today; } catch { /* private mode */ }
  let bar = document.querySelector('.dv-flash');
  if (dismissed) { bar?.remove(); document.body.classList.remove('dv-flash-on'); return null; }
  if (!bar) {
    const logo = document.querySelector('.nav-logo');
    const base = (logo?.getAttribute('href') || 'index.html').replace(/index\.html$/, '');
    bar = document.createElement('div');
    bar.className = 'dv-flash';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Internships and jobs announcement');
    bar.innerHTML = `<span class="dv-flash-dot" aria-hidden="true"></span><p class="dv-flash-msg">${DV_FLASH_MESSAGES[0].html}</p><span class="dv-flash-links"><a href="${base}internships.html">Apply →</a><a href="${base}careers.html">Jobs</a></span><button type="button" class="dv-flash-close" aria-label="Dismiss announcement">✕</button>`;
    document.body.insertBefore(bar, document.body.firstChild);
  }
  document.body.classList.add('dv-flash-on');
  bar.querySelector('.dv-flash-close')?.addEventListener('click', () => {
    try { localStorage.setItem('dv-flash-dismissed-v2', today); } catch { /* private mode */ }
    bar.remove(); document.body.classList.remove('dv-flash-on');
  });
  bar.querySelectorAll('.dv-flash-links a').forEach(a => a.addEventListener('click', () => {
    try {
      window.adobeDataLayer = window.adobeDataLayer || [];
      window.adobeDataLayer.push({ event: 'linkClicked', web: { webInteraction: { name: `flash-bar|${a.textContent.trim()}`, region: 'flash-bar', URL: a.href, type: 'other', linkClicks: { value: 1 } } } });
    } catch { /* analytics must never break navigation */ }
  }));
  const msg = bar.querySelector('.dv-flash-msg');
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (msg && !reduced) {
    let i = 0, timer = null;
    const rotate = () => {
      i = (i + 1) % DV_FLASH_MESSAGES.length;
      msg.classList.add('dv-flash-fade');
      setTimeout(() => { msg.innerHTML = DV_FLASH_MESSAGES[i].html; msg.classList.remove('dv-flash-fade'); }, 360);
    };
    const start = () => { timer = setInterval(rotate, 5200); };
    const stop = () => clearInterval(timer);
    start();
    bar.addEventListener('mouseenter', stop);
    bar.addEventListener('mouseleave', start);
    bar.addEventListener('focusin', stop);
    bar.addEventListener('focusout', start);
  }
  // Make the Internships nav tab pop with a NEW badge.
  const internTop = document.querySelector('[data-nav="internships"] .nav-top');
  if (internTop && !internTop.querySelector('.nav-new')) {
    const badge = document.createElement('span');
    badge.className = 'nav-new'; badge.setAttribute('aria-hidden', 'true');
    internTop.appendChild(badge);
  }
  return bar;
}

export function initNav() {
  initTheme();
  initFlashBar();
  document.querySelectorAll('.js-year').forEach(el => { el.textContent = new Date().getFullYear(); });
  const toggle = document.getElementById('navToggle');
  const links  = document.getElementById('navLinks');
  if (!links) return;
  const items = [...links.querySelectorAll('.nav-item')];
  const carets = items.map(i => i.querySelector('.nav-caret')).filter(Boolean);
  const setOpen = (item, open) => {
    item.classList.toggle('open', open);
    item.querySelector('.nav-caret')?.setAttribute('aria-expanded', String(open));
  };
  const closeAll = except => items.forEach(i => { if (i !== except) setOpen(i, false); });
  const desktop = () => window.innerWidth > 980; /* CSS :hover is primary; JS only enhances */

  items.forEach(item => {
    const caret = item.querySelector('.nav-caret');
    const subLinks = [...item.querySelectorAll('.subnav a')];
    let closeTimer = null;
    const cancelClose = () => { if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; } };
    item.addEventListener('mouseenter', () => {
      if (!desktop()) return;
      cancelClose(); closeAll(item); setOpen(item, true);
    });
    item.addEventListener('mouseleave', () => {
      if (!desktop()) return;
      cancelClose();
      closeTimer = setTimeout(() => setOpen(item, false), 280); // hover intent
    });
    caret?.addEventListener('click', e => {
      e.stopPropagation();
      const open = !item.classList.contains('open');
      closeAll(item); setOpen(item, open);
    });
    caret?.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); closeAll(item); setOpen(item, true); subLinks[0]?.focus(); }
      if (e.key === 'Escape') { setOpen(item, false); caret.focus(); }
    });
    subLinks.forEach((a, idx) => a.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); subLinks[(idx + 1) % subLinks.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); subLinks[(idx - 1 + subLinks.length) % subLinks.length].focus(); }
      if (e.key === 'Escape') { e.preventDefault(); setOpen(item, false); caret?.focus(); }
      if (e.key === 'Home') { e.preventDefault(); subLinks[0].focus(); }
      if (e.key === 'End') { e.preventDefault(); subLinks[subLinks.length - 1].focus(); }
    }));
    item.addEventListener('focusout', e => {
      if (!item.contains(e.relatedTarget)) setOpen(item, false);
    });
  });
  document.addEventListener('click', e => { if (!e.target.closest('.nav-item')) closeAll(null); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(null); });

  if (toggle) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.innerHTML = open ? '&#10005;' : '&#9776;';
      if (!open) closeAll(null);
    });
    links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      links.classList.remove('open'); closeAll(null);
      toggle.innerHTML = '&#9776;'; toggle.setAttribute('aria-expanded', 'false');
    }));
  }

  // Active state by section, so generated pages highlight their parent.
  const seg = location.pathname.split('/').filter(Boolean).pop()?.replace(/\.html$/, '') || 'index';
  const dir = location.pathname.split('/').filter(Boolean).slice(-2, -1)[0] || '';
  const section = { database: 'databases', compare: 'compare', 'best-database-for': 'databases',
    cheatsheets: 'practice', playground: 'practice', interview: 'practice', learn: 'practice',
    ai: 'ai', agents: 'ai', radar: 'ai', careers: 'jobs', internships: 'internships', tools: 'tools',
    architecture: 'tools', worlds: 'tools', 'data-engineering': 'ai' }[dir] ||
    { playground: 'practice', interview: 'practice', learn: 'practice', ai: 'ai', agents: 'ai',
      radar: 'ai', careers: 'jobs', internships: 'internships', tools: 'tools', architecture: 'tools', worlds: 'tools', 'data-engineering': 'ai', game: 'play' }[seg];
  if (section) links.querySelector(`[data-nav="${section}"] .nav-top`)?.classList.add('active');
}

/* ── Toast ── */
let _toastTimer = null;
export function showToast(msg, ms = 2200) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.innerHTML = '<span class="toast-icon">&#10003;</span><span class="toast-msg"></span>';
    document.body.appendChild(el);
  }
  el.querySelector('.toast-msg').textContent = msg;
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/* ── Clipboard ── */
export async function copyText(text, btn = null) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied!');
    if (btn) {
      const orig = btn.textContent;
      btn.textContent = 'copied!';
      setTimeout(() => { btn.textContent = orig; }, 1600);
    }
    return true;
  } catch {
    showToast('Copy failed — select manually');
    return false;
  }
}

/* ── Verse Letter waitlist ──
   Honest by design: there is no email backend yet, so we never claim an
   email was sent. The spot is saved in this browser only, and the copy
   says exactly that. Wire a real provider before launch (STRATEGY.md §11). */
export function initNewsletter() {
  const btn = document.querySelector('.newsletter-form button');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const input = document.querySelector('.newsletter-form input');
    if (input && input.value.includes('@')) {
      try { localStorage.setItem('dv-verse-letter-waitlist', input.value.trim()); } catch { /* private mode */ }
      input.value = '';
      input.placeholder = "You're on the list — launching soon";
      showToast("You're on the waitlist in this browser — email delivery launching soon");
      setTimeout(() => { input.placeholder = 'you@company.com'; }, 6000);
    } else {
      showToast('Enter a valid email');
    }
  });
}

/* ── Shareable URL state ── */
// Merge params into the current URL without reloading. Pass null/'' to remove.
export function updateUrlParams(params) {
  const url = new URL(location.href);
  Object.entries(params).forEach(([k, v]) => {
    if (v === null || v === undefined || v === '') url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  });
  history.replaceState(null, '', url);
  return url.href;
}

export function getUrlParam(name) {
  return new URLSearchParams(location.search).get(name);
}

// Native share sheet where available, otherwise copy the link.
export async function shareLink(title, text = '') {
  const url = location.href;
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return true; }
    catch { /* user dismissed — fall through to copy only if they retry */ return false; }
  }
  const ok = await copyText(url);
  if (ok) showToast('Link copied — share it anywhere');
  return ok;
}

export async function copyShareText(text) {
  const ok = await copyText(text);
  if (ok) showToast('Result copied');
  return ok;
}

/* ── Colour / theme changer ──────────────────────────────────────
   Nebula Live (fancy animated cosmos, default since 24 Dec 2026) ·
   Obsidian · Ember · Lagoon · Pearl (light). Persisted under the
   versioned key dv-theme-v2 so a pre-Nebula saved Obsidian choice
   does not hide the new default; the switcher can still go back.
   Legacy ids solar/ocean/mono migrate. Lives in initNav so EVERY
   page gets it — main, hub and generated alike. */
export const DV_THEMES = [
  { id: 'nebula',   name: 'Nebula Live', sub: 'Animated cosmos · fancy & alive', sw: 'conic-gradient(from 210deg,#c6f16d,#22d3ee,#8b5cf6,#ff4ecd,#c6f16d)' },
  { id: 'obsidian', name: 'Obsidian', sub: 'Apple black · chartreuse', sw: 'linear-gradient(145deg,#2c2c2e,#000 60%)' },
  { id: 'ember',    name: 'Ember',    sub: 'Warm orange & coral',      sw: 'linear-gradient(145deg,#ffd60a,#ff9f0a 55%,#ff453a)' },
  { id: 'lagoon',   name: 'Lagoon',   sub: 'Deep blue & cyan',         sw: 'linear-gradient(145deg,#64d2ff,#0a84ff 55%,#5e5ce6)' },
  { id: 'pearl',    name: 'Pearl',    sub: 'Light · Apple fog',        sw: 'linear-gradient(145deg,#fff,#e8e8ed)' },
];
const THEME_ALIAS = { solar: 'ember', ocean: 'lagoon', mono: 'pearl' };
export const DV_THEME_KEY = 'dv-theme-v2';
export function currentTheme() {
  let saved = null;
  try { saved = localStorage.getItem(DV_THEME_KEY); } catch { /* private mode */ }
  saved = THEME_ALIAS[saved] || saved;
  if (DV_THEMES.some(t => t.id === saved)) return saved;
  /* Nebula Live by default. The old unversioned 'dv-theme' key is
     deliberately ignored once, so everyone actually sees the new
     fancy theme; choosing any theme in the pill saves to v2. */
  return 'nebula';
}
export function applyTheme(id) {
  const theme = DV_THEMES.find(t => t.id === (THEME_ALIAS[id] || id)) || DV_THEMES[0];
  document.documentElement.setAttribute('data-dv-theme', theme.id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme.id === 'pearl' ? '#f5f5f7' : theme.id === 'nebula' ? '#150a38' : '#050607');
  try { localStorage.setItem(DV_THEME_KEY, theme.id); localStorage.setItem('dv-theme', theme.id); } catch { /* private mode */ }
  document.querySelectorAll('.dv-theme-btn').forEach(btn => {
    const name = btn.querySelector('.dv-theme-name');
    if (name) name.textContent = theme.name;
    btn.setAttribute('aria-label', `Colour theme: ${theme.name}. Activate to change theme.`);
    btn.title = `Theme: ${theme.name} — click to change`;
  });
  document.querySelectorAll('.dv-theme-opt').forEach(opt =>
    opt.setAttribute('aria-checked', String(opt.dataset.theme === theme.id)));
  return theme.id;
}
export function initTheme() {
  applyTheme(currentTheme());
  const navRight = document.querySelector('.nav-right');
  if (!navRight) return;
  /* The pill ships in static nav markup (visible even if JS fails);
     JS only attaches the menu. Fall back to injecting if absent. */
  let wrap = navRight.querySelector('.dv-theme-wrap');
  if (wrap?.querySelector('.dv-theme-menu')) return;
  if (!wrap) {
    wrap = document.createElement('span');
    wrap.className = 'dv-theme-wrap';
    wrap.innerHTML = `
    <button type="button" class="dv-theme-btn" aria-haspopup="menu" aria-expanded="false">
      <span class="dv-theme-dot" aria-hidden="true"></span><span class="dv-theme-name">Nebula Live</span><span aria-hidden="true">▾</span>
    </button>`;
    navRight.insertBefore(wrap, navRight.firstChild);
  }
  const menuEl = document.createElement('div');
  menuEl.innerHTML = `
    <div class="dv-theme-menu" role="menu" aria-label="Colour theme" hidden>
      <p>Colour theme</p>
      ${DV_THEMES.map(t => `<button type="button" class="dv-theme-opt" role="menuitemradio"
        aria-checked="false" data-theme="${t.id}">
        <span class="sw" style="background:${t.sw}" aria-hidden="true"></span>
        <span>${t.name}<small>${t.sub}</small></span><span class="tick" aria-hidden="true"></span>
      </button>`).join('')}
    </div>`;
  wrap.appendChild(menuEl.firstElementChild);
  const btn = wrap.querySelector('.dv-theme-btn');
  const menu = wrap.querySelector('.dv-theme-menu');
  const opts = [...wrap.querySelectorAll('.dv-theme-opt')];
  const paintTicks = () => opts.forEach(o =>
    o.querySelector('.tick').textContent = o.getAttribute('aria-checked') === 'true' ? '✓' : '');
  applyTheme(currentTheme()); paintTicks();
  const setOpen = open => {
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) (opts.find(o => o.getAttribute('aria-checked') === 'true') || opts[0])?.focus();
  };
  btn.addEventListener('click', () => setOpen(menu.hidden));
  btn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); }
  });
  opts.forEach((opt, i) => {
    opt.addEventListener('click', () => { applyTheme(opt.dataset.theme); paintTicks(); setOpen(false); btn.focus(); });
    opt.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); opts[(i + 1) % opts.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); opts[(i - 1 + opts.length) % opts.length].focus(); }
      if (e.key === 'Escape') { setOpen(false); btn.focus(); }
      if (e.key === 'Home') { e.preventDefault(); opts[0].focus(); }
      if (e.key === 'End') { e.preventDefault(); opts[opts.length - 1].focus(); }
    });
  });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setOpen(false); });
}
