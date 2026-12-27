/**
 * tests/helpers.mjs — shared harness for the DatabaseVerse functional suite.
 *
 * Pattern (grown from the ad-hoc /tmp/dbv-test harness): load a real page's
 * HTML into jsdom, install browser globals the vanilla ES modules expect,
 * then execute the page's own inline <script type="module"> boot block with
 * its relative imports rewritten to cache-busted file URLs. That means the
 * tests drive exactly the init sequence a browser would run — including any
 * future init calls added to a page — and then simulate real clicks/inputs.
 *
 * No network: jsdom is created without resource loading, so external
 * scripts/fonts/images are never fetched. SQLite WASM therefore stays in
 * its graceful "loading" state in the playground tests (asserted as such).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PAGES = ['index', 'ai', 'agents', 'radar', 'careers', 'worlds',
  'architecture', 'playground', 'tools', 'learn', 'interview', 'data-engineering', 'internships', 'game', 'play'];

/* ── jsdom resolution: repo node_modules first, dev fallback second ── */
async function loadJsdom() {
  try {
    return await import('jsdom');
  } catch { /* not installed in repo — try the shared dev install */ }
  const fallback = '/tmp/dbv-test/node_modules/jsdom';
  if (fs.existsSync(path.join(fallback, 'package.json'))) {
    const require = createRequire(import.meta.url);
    return require(fallback);
  }
  throw new Error('jsdom not found. Run `npm install` in the repo root, then `npm test`.');
}
export const { JSDOM, VirtualConsole } = await loadJsdom();

/* ── tiny assertion runner ── */
export function createRunner() {
  const areas = new Map();
  let current = 'misc';
  const failures = [];
  const skips = [];
  const bucket = () => {
    if (!areas.has(current)) areas.set(current, { pass: 0, fail: 0, skip: 0 });
    return areas.get(current);
  };
  const api = {
    area(name) { current = name; bucket(); },
    ok(cond, label, detail = '') {
      const b = bucket();
      if (cond) { b.pass++; }
      else {
        b.fail++;
        failures.push({ area: current, label, detail: String(detail).slice(0, 400) });
        console.log(`  FAIL [${current}] ${label}${detail ? ` — ${String(detail).slice(0, 300)}` : ''}`);
      }
      return !!cond;
    },
    eq(actual, expected, label) {
      return api.ok(actual === expected, label, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    includes(haystack, needle, label) {
      return api.ok(String(haystack ?? '').includes(needle), label,
        `expected to contain ${JSON.stringify(needle)}; got ${JSON.stringify(String(haystack ?? '').slice(0, 200))}`);
    },
    matches(text, re, label) {
      return api.ok(re.test(String(text ?? '')), label,
        `expected ${re} to match ${JSON.stringify(String(text ?? '').slice(0, 200))}`);
    },
    skip(label, reason) {
      bucket().skip++;
      skips.push({ area: current, label, reason });
      console.log(`  SKIP [${current}] ${label} — ${reason}`);
    },
    async section(name, fn) {
      api.area(name);
      try { await fn(); }
      catch (err) {
        api.ok(false, `${name}: section threw`, err?.stack?.split('\n').slice(0, 3).join(' | '));
      }
    },
    summary() {
      let pass = 0, fail = 0, skip = 0;
      console.log('\n── Results by area ──');
      for (const [name, b] of areas) {
        pass += b.pass; fail += b.fail; skip += b.skip;
        console.log(`  ${name.padEnd(22)} ${String(b.pass).padStart(3)} passed, ${b.fail} failed, ${b.skip} skipped`);
      }
      console.log(`\n${pass} passed, ${fail} failed, ${skip} skipped (${pass + fail} assertions)`);
      if (failures.length) {
        console.log('\n── Failures ──');
        for (const f of failures) console.log(`  [${f.area}] ${f.label}${f.detail ? ` — ${f.detail}` : ''}`);
      }
      if (skips.length) {
        console.log('\n── Skipped (pending integration / not applicable) ──');
        for (const s of skips) console.log(`  [${s.area}] ${s.label} — ${s.reason}`);
      }
      return { pass, fail, skip, failures, skips };
    },
  };
  return api;
}

/* ── page loading ── */
let bust = 0;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function readPage(page) {
  return fs.readFileSync(path.join(ROOT, `${page}.html`), 'utf8');
}
export const bootPath = (rel, opts) => bootPage(rel.replace(/\.html$/, ''), opts);

/** Parse a page without booting it (static checks). */
export function parsePage(page) {
  const vc = new VirtualConsole(); // swallow jsdom noise
  return new JSDOM(readPage(page), { url: `http://localhost/${page}.html`, virtualConsole: vc });
}

/**
 * Load a page into jsdom, install globals + stubs, and (by default) run the
 * page's real inline module boot script. Returns { dom, window, document, $ , $$ }.
 * `seed` = { localStorageKey: value } written before boot.
 */
export async function bootPage(page, { url, seed = {}, boot = true } = {}) {
  const html = readPage(page);
  const vc = new VirtualConsole();
  const dom = new JSDOM(html, {
    url: url || `http://localhost/${page}.html`,
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const w = dom.window;
  const d = w.document;

  /* stubs jsdom lacks or that would make tests nondeterministic */
  w.HTMLElement.prototype.scrollIntoView = () => {};
  if (!('innerText' in w.HTMLElement.prototype) || w.HTMLElement.prototype.innerText === undefined) {
    Object.defineProperty(w.HTMLElement.prototype, 'innerText', {
      get() { return this.textContent; }, set(v) { this.textContent = v; }, configurable: true,
    });
  }
  // Reduced motion ON: disables animation timers, makes B-tree search sync.
  w.matchMedia = q => ({
    matches: /prefers-reduced-motion/.test(q), media: q,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  });
  class IOStub {
    constructor(cb) { this.cb = cb; }
    observe(el) { this.cb([{ target: el, isIntersecting: true }], this); }
    unobserve() {} disconnect() {}
  }
  w.IntersectionObserver = IOStub;
  w.__copied = [];
  try {
    Object.defineProperty(w.navigator, 'clipboard', {
      value: { writeText: async t => { w.__copied.push(String(t)); } }, configurable: true,
    });
  } catch { /* clipboard stays undefined; copyText has a graceful path */ }

  for (const [k, v] of Object.entries(seed)) w.localStorage.setItem(k, v);

  /* globals the modules reference bare */
  globalThis.window = w;
  globalThis.document = d;
  globalThis.localStorage = w.localStorage;
  globalThis.sessionStorage = w.sessionStorage;
  globalThis.location = w.location;
  globalThis.history = w.history;
  globalThis.Event = w.Event;
  globalThis.KeyboardEvent = w.KeyboardEvent;
  globalThis.MutationObserver = w.MutationObserver;
  globalThis.IntersectionObserver = IOStub;
  Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });

  if (boot) await runBootScript(html, page);
  return {
    dom, window: w, document: d,
    $: sel => d.querySelector(sel),
    $$: sel => [...d.querySelectorAll(sel)],
  };
}

/** Execute the page's inline <script type="module"> with imports cache-busted. */
async function runBootScript(html, page = 'index') {
  const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (!m) return;
  const n = ++bust;
  const pageDir = path.join(ROOT, path.dirname(page));
  const code = m[1].replace(
    /from\s+(['"])(\.{1,2}\/[^'"]+)\1/g,
    (_, q, rel) => `from ${q}${pathToFileURL(path.resolve(pageDir, rel)).href}?v=${n}${q}`,
  );
  await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(code)}`);
}

/** Import a js/ module fresh (cache-busted) against current globals. */
export function imp(mod) {
  return import(`${pathToFileURL(path.join(ROOT, 'js', mod)).href}?v=${++bust}`);
}

/* ── interaction helpers ── */
export function fire(el, type, window) {
  el.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true }));
}
export function setValue(el, value, window, type = 'input') {
  el.value = value;
  fire(el, type, window);
}
export function key(el, k, window, opts = {}) {
  el.dispatchEvent(new window.KeyboardEvent('keydown',
    { key: k, bubbles: true, cancelable: true, ...opts }));
}
export const visible = els => els.filter(el => el.style.display !== 'none' && !el.classList.contains('hidden'));
