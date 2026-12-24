/**
 * tests/static.mjs — cross-cutting static checks: pages, metadata, sitemap,
 * link/anchor integrity, basic a11y, CSS guarantees, syntax of every JS file.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, PAGES, parsePage } from './helpers.mjs';

const CANONICAL = Object.fromEntries(PAGES.map(p =>
  [p, p === 'index' ? 'https://databaseverse.com/' : `https://databaseverse.com/${p}`]));

export async function staticSuite(t) {
  await t.section('static', async () => {
    const docs = {};
    for (const p of [...PAGES, '404']) {
      t.ok(fs.existsSync(path.join(ROOT, `${p}.html`)), `${p}.html exists`);
      docs[p] = parsePage(p).window.document;
    }

    /* titles / descriptions / canonicals */
    const titles = PAGES.map(p => docs[p].title.trim());
    t.eq(new Set(titles).size, PAGES.length, 'all main page titles unique');
    t.ok(titles.every(x => x.length > 10), 'all titles non-trivial', titles.join(' | '));
    const descs = PAGES.map(p =>
      docs[p].querySelector('meta[name="description"]')?.getAttribute('content') || '');
    t.eq(new Set(descs).size, PAGES.length, 'all main meta descriptions unique');
    t.ok(descs.every(x => x.length >= 50), 'all meta descriptions >= 50 chars',
      descs.map((x, i) => `${PAGES[i]}:${x.length}`).join(' '));
    for (const p of PAGES) {
      t.eq(docs[p].querySelector('link[rel="canonical"]')?.getAttribute('href'),
        CANONICAL[p], `${p}: canonical is apex clean URL`);
    }
    t.eq(docs['404'].querySelector('meta[name="robots"]')?.getAttribute('content'),
      'noindex', '404 is noindex');
    for (const p of [...PAGES, '404']) {
      const d = docs[p];
      t.eq(d.documentElement.getAttribute('lang'), 'en', `${p}: lang=en`);
      t.ok(!!d.querySelector('meta[name="viewport"]'), `${p}: viewport meta`);
      t.eq(d.querySelectorAll('h1').length, 1, `${p}: exactly one h1`);
      t.ok(!!d.querySelector('a[href="#main-content"], .skip-link, [href="#main"]') ||
           p === '404', `${p}: skip link present`);
    }

    /* sitemap + robots */
    const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    t.ok(locs.length >= PAGES.length, 'sitemap lists main + generated URLs', `${locs.length} URLs`);
    t.ok(Object.values(CANONICAL).every(u => locs.includes(u)),
      'sitemap includes every main page canonical');
    t.eq(new Set(locs).size, locs.length, 'sitemap URLs unique');
    const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
    t.includes(robots, 'User-agent: *', 'robots.txt allows crawlers');
    t.includes(robots, 'Sitemap: https://databaseverse.com/sitemap.xml', 'robots.txt points at sitemap');

    /* duplicate ids, a11y basics, asset refs */
    const idSets = Object.fromEntries(Object.entries(docs).map(([p, d]) =>
      [p, new Set([...d.querySelectorAll('[id]')].map(e => e.id))]));
    for (const p of [...PAGES, '404']) {
      const d = docs[p];
      const ids = [...d.querySelectorAll('[id]')].map(e => e.id);
      const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
      t.eq(dup.length, 0, `${p}: no duplicate IDs`, dup.join(','));
      const badImgs = [...d.querySelectorAll('img')]
        .filter(i => !i.hasAttribute('alt') && i.getAttribute('aria-hidden') !== 'true');
      t.eq(badImgs.length, 0, `${p}: images have alt or aria-hidden`);
      const badBtns = [...d.querySelectorAll('button')]
        .filter(b => !(b.textContent.trim() || b.getAttribute('aria-label') || b.title));
      t.eq(badBtns.length, 0, `${p}: buttons have accessible text`,
        badBtns.map(b => b.id || b.className).join(','));
      const badInputs = [...d.querySelectorAll('input,select,textarea')].filter(el => {
        if (['hidden', 'submit', 'button'].includes(el.getAttribute('type'))) return false;
        return !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') ||
          el.closest('label') || (el.id && d.querySelector(`label[for="${el.id}"]`)));
      });
      t.eq(badInputs.length, 0, `${p}: inputs have associated labels/aria-labels`,
        badInputs.map(el => `#${el.id || el.className}`).join(' '));
      const missingAssets = [...d.querySelectorAll('link[rel="stylesheet"][href], script[src]')]
        .map(el => el.getAttribute('href') || el.getAttribute('src'))
        .filter(h => h && !/^https?:/.test(h))
        .filter(h => !fs.existsSync(path.join(ROOT, h.split('?')[0].replace(/^\.\//, ''))));
      t.eq(missingAssets.length, 0, `${p}: local CSS/JS assets exist`, missingAssets.join(','));
    }

    /* internal links + anchors resolve */
    for (const p of [...PAGES, '404']) {
      const bad = [];
      for (const a of docs[p].querySelectorAll('a[href]')) {
        const href = a.getAttribute('href');
        if (/^(https?:|mailto:|tel:|javascript:)/.test(href)) continue;
        const [filePart, hash] = href.split('#');
        const file = filePart.split('?')[0].replace(/^\.\//, '');
        const target = file ? file.replace(/\.html$/, '') : p;
        if (file && !fs.existsSync(path.join(ROOT, file))) { bad.push(href); continue; }
        if (hash && idSets[target] && !idSets[target].has(decodeURIComponent(hash))) {
          bad.push(`${href} (no #${hash} in ${target}.html)`);
        }
      }
      t.eq(bad.length, 0, `${p}: internal links/anchors resolve`, bad.join(' ; '));
    }

    /* CSS guarantees */
    const cssFiles = fs.readdirSync(path.join(ROOT, 'css')).filter(f => f.endsWith('.css'));
    const allCss = cssFiles.map(f => fs.readFileSync(path.join(ROOT, 'css', f), 'utf8')).join('\n');
    t.includes(allCss, 'prefers-reduced-motion', 'CSS honours prefers-reduced-motion');
    const breakpoints = new Set([...allCss.matchAll(/@media[^{]*max-width:\s*(\d+)px/g)].map(m => m[1]));
    t.ok(breakpoints.size >= 4, 'CSS has >= 4 responsive breakpoints', [...breakpoints].join(','));
    for (const p of PAGES) {
      const linked = [...docs[p].querySelectorAll('link[rel="stylesheet"]')]
        .map(l => l.getAttribute('href'));
      t.ok(linked.some(h => h.includes('liquid.css')) || linked.length >= 3,
        `${p}: links site stylesheets`, linked.join(','));
      t.ok(linked[linked.length - 1]?.includes('verse-os.css'),
        `${p}: verse-os layout layer loads last`, linked.join(','));
      t.ok(linked[linked.length - 2]?.includes('nebula.css'),
        `${p}: nebula theme layer beneath verse-os`, linked.join(','));
      t.ok(linked.some(h => h.includes('glass.css')), `${p}: glass layer retained`, linked.join(','));
      t.ok(linked.some(h => h.includes('calm.css')),
        `${p}: calm declutter layer retained under glass`, linked.join(','));
      t.ok(linked.some(h => h.includes('flagship.css')), `${p}: flagship layer retained`, linked.join(','));
      t.ok(!linked.some(h => h.includes('wow.css')),
        `${p}: Orbital Atlas layer no longer loaded`);
      t.ok(linked.some(h => h.includes('superb.css')),
        `${p}: superb discipline layer retained under flagship`, linked.join(','));
    }

    /* Flagship hooks + safeguards (Orbital Atlas removed) */
    t.ok(!fs.existsSync(path.join(ROOT, 'css/wow.css')), 'wow.css deleted');
    t.ok(!fs.existsSync(path.join(ROOT, 'js/wow.js')), 'wow.js deleted');
    const flagCss = fs.readFileSync(path.join(ROOT, 'css/flagship.css'), 'utf8');
    const flagJs = fs.readFileSync(path.join(ROOT, 'js/flagship.js'), 'utf8');
    t.includes(flagCss, 'prefers-reduced-motion', 'flagship CSS honours reduced motion');
    t.includes(flagCss, '@media print', 'flagship CSS has print rules for cheat sheets');
    t.includes(flagJs, 'DEMO_PICKS', 'hero demo data implemented');
    const idx = docs.index;
    t.ok(!!idx.querySelector('.flag-hero .flag-demo'), 'index: flagship hero with working demo panel');
    t.eq(idx.querySelectorAll('[data-demo-workload]').length, 5, 'index: five workload demo chips');
    t.ok(!!idx.querySelector('#flagDemoCard'), 'index: demo recommendation card present');
    t.eq(idx.querySelectorAll('.pillar').length, 3, 'index: three pillars Choose/Practice/Ship');
    t.ok(idx.querySelectorAll('.popular-list a').length >= 6, 'index: popular list present');
    t.ok(idx.querySelectorAll('main section').length <= 8, 'index: homepage calm (hero/internships/pillars/map/popular/trending/today/explore)', String(idx.querySelectorAll('main section').length));
    t.ok(!idx.querySelector('#verse-map,#databases,#comparator,#quiz,#verse-guide'), 'index: depth moved off homepage to Databases hub');
    t.ok(!!idx.querySelector('#methodology'), 'index: methodology/trust section present');
    const calmCss = fs.readFileSync(path.join(ROOT, 'css/calm.css'), 'utf8');
    t.includes(calmCss, '.subnav-wrap', 'calm: subnav hover bridge present');
    t.includes(calmCss, 'padding-top:14px', 'calm: hover bridge spans the gap');
    t.eq(idx.querySelectorAll('.nav-top').length, 7, 'nav: seven direct top-level links');

    /* Apple glass layer */
    const glassCss = fs.readFileSync(path.join(ROOT, 'css/glass.css'), 'utf8');
    const glassJs = fs.readFileSync(path.join(ROOT, 'js/glass.js'), 'utf8');
    t.includes(glassCss, 'backdrop-filter:blur(22px) saturate(180%)', 'glass: liquid-glass nav material');
    t.includes(glassCss, '--ap-blue:#0071e3', 'glass: accurate Apple action blue token');
    t.includes(glassCss, '--ap-fog:#f5f5f7', 'glass: accurate Apple light tile token');
    t.includes(glassCss, '--ap-link-dark:#2997ff', 'glass: accurate dark link blue token');
    t.includes(glassCss, '@supports not', 'glass: backdrop-filter fallback present');
    t.includes(glassCss, 'prefers-reduced-motion', 'glass: reduced motion honoured');
    t.includes(glassJs, 'glass-scrolled', 'glass: nav scroll state implemented');
    t.includes(glassJs, 'IntersectionObserver', 'glass: scroll reveals implemented');
    /* scale-up tweaks: Verse Map big + pretty, sitewide sizes */
    t.includes(glassCss, 'width:min(1420px,calc(100vw - 32px))', 'scale: Verse Map breaks out near full width');
    t.includes(glassCss, 'min-height:clamp(600px,58vw,760px)', 'scale: Verse Map stage is tall');
    t.includes(glassCss, '.galaxy-planet-label{font-family:var(--font-apple);font-size:18.5px', 'scale: planet labels readable');
    t.includes(glassCss, '.galaxy-filters .cat-pill{min-height:48px', 'scale: Verse Map filter chips 44px+');
    t.includes(glassCss, '.galaxy-detail-name{font-size:2.65rem', 'scale: detail panel type enlarged');
    t.includes(glassCss, '.galaxy-planet-ring', 'scale: selected planet ring styled');
    t.includes(glassCss, 'min-width:780px', 'scale: mobile Verse Map keeps tap targets via scrollable stage');
    for (const p of PAGES) {
      t.ok(docs[p].querySelector('script[src$="js/glass.js"]'), `${p}: glass behaviour script loaded`);
    }
    t.ok([...idx.querySelectorAll('.nav-top')].every(a => /\.html$/.test(a.getAttribute('href'))), 'nav: every top item is a real link');

    /* every JS file parses */
    const jsFiles = [
      ...fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => `js/${f}`),
      ...fs.readdirSync(path.join(ROOT, 'scripts')).filter(f => /\.(mjs|js)$/.test(f)).map(f => `scripts/${f}`),
      ...fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.mjs')).map(f => `tests/${f}`),
    ];
    for (const f of jsFiles) {
      const r = spawnSync(process.execPath, ['--check', path.join(ROOT, f)], { encoding: 'utf8' });
      t.eq(r.status, 0, `node --check ${f}`, (r.stderr || '').split('\n')[0]);
    }

    /* whitespace hygiene of tracked changes (untracked files not covered) */
    const diff = spawnSync('git', ['-C', ROOT, 'diff', '--check'], { encoding: 'utf8' });
    if (diff.error) t.skip('git diff --check', 'git unavailable');
    else t.eq(diff.status, 0, 'git diff --check clean', (diff.stdout || '').slice(0, 200));
  });
}
