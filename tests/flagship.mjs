/**
 * tests/flagship.mjs — flagship rebuild contract:
 * generated SEO surfaces (counts, unique titles/canonicals, link integrity,
 * sitemap sync, generator idempotence), hero demo behaviour, honest
 * newsletter/sponsor copy, interview hub structure.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, PAGES, bootPage } from './helpers.mjs';

const GEN_DIRS = { database: 24, compare: 13, 'best-database-for': 9, cheatsheets: 5, guides: 6 };
const genFiles = () => Object.keys(GEN_DIRS).flatMap(d =>
  fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.html'))
    .map(f => `${d}/${f}`));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const grab = (html, re) => html.match(re)?.[1] || '';

export async function flagshipSuite(t) {
  await t.section('flagship', async () => {
    /* ── Generated surfaces exist with exact counts ── */
    for (const [dir, count] of Object.entries(GEN_DIRS)) {
      const files = fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.html'));
      t.eq(files.length, count, `${dir}/ has ${count} pages (incl. hub)`);
      t.ok(files.includes('index.html'), `${dir}/index.html hub exists`);
    }
    const files = genFiles();
    t.eq(files.length, 57, '57 generated pages total');

    /* ── Unique titles/descriptions/canonicals; canonical matches path ── */
    const titles = files.map(f => grab(read(f), /<title>([^<]+)<\/title>/));
    const descs = files.map(f => grab(read(f), /<meta name="description" content="([^"]+)"/));
    const canonicals = files.map(f => grab(read(f), /<link rel="canonical" href="([^"]+)"/));
    t.eq(new Set(titles).size, files.length, 'generated titles unique');
    t.eq(new Set(descs).size, files.length, 'generated descriptions unique');
    t.eq(new Set(canonicals).size, files.length, 'generated canonicals unique');
    t.ok(titles.every(x => x.length > 20), 'generated titles non-trivial');
    files.forEach((f, i) => {
      const expected = f.endsWith('/index.html')
        ? `https://databaseverse.com/${f.replace('index.html', '')}`
        : `https://databaseverse.com/${f.replace(/\.html$/, '')}`;
      t.eq(canonicals[i], expected, `${f}: canonical matches path`);
    });

    /* ── Structure: one h1, skip link, no dup ids, JSON-LD parses ── */
    for (const f of files) {
      const html = read(f);
      t.eq((html.match(/<h1[\s>]/g) || []).length, 1, `${f}: exactly one h1`);
      t.includes(html, 'class="skip-link"', `${f}: skip link`);
      t.includes(html, '../css/flagship.css', `${f}: flagship styling`);
      t.includes(html, '../css/glass.css', `${f}: glass layer styling`);
      t.includes(html, '../js/glass.js', `${f}: glass behaviour script`);
      const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
      t.eq(new Set(ids).size, ids.length, `${f}: no duplicate IDs`);
      const ld = grab(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      if (ld) {
        let ok = true; try { JSON.parse(ld); } catch { ok = false; }
        t.ok(ok, `${f}: JSON-LD parses`);
      }
      t.includes(html, 'Last verified', `${f}: verification date shown`);
    }

    /* ── Internal links in generated pages resolve ── */
    for (const f of files) {
      const bad = [];
      for (const m of read(f).matchAll(/<a [^>]*href="([^"]+)"/g)) {
        const href = m[1];
        if (/^(https?:|mailto:|#)/.test(href)) continue;
        const filePart = href.split('#')[0].split('?')[0];
        if (!filePart) continue;
        const target = path.normalize(path.join(ROOT, path.dirname(f), filePart));
        if (!fs.existsSync(target)) bad.push(href);
      }
      t.eq(bad.length, 0, `${f}: internal links resolve`, bad.join(' ; '));
    }

    /* ── Sitemap exactly matches main + generated canonicals ── */
    const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    const mainCanonicals = PAGES.map(p =>
      p === 'index' ? 'https://databaseverse.com/' : `https://databaseverse.com/${p}`);
    t.eq([...locs].sort().join(','), [...mainCanonicals, 'https://databaseverse.com/city', 'https://databaseverse.com/ride', 'https://databaseverse.com/speed', ...canonicals].sort().join(','),
      'sitemap == main + generated canonicals');
    t.eq(locs.length, 75, 'sitemap lists 75 URLs');

    /* ── Generator idempotent ── */
    const hashAll = () => crypto.createHash('sha256')
      .update([...files, 'sitemap.xml'].map(read).join('')).digest('hex');
    const before = hashAll();
    const { generate } = await import('../scripts/generate-seo.mjs');
    generate();
    t.eq(hashAll(), before, 'generator idempotent (rerun = no diff)');

    /* ── Honest copy sitewide ── */
    const allHtml = [...PAGES.map(p => `${p}.html`), 'footer.html', ...files];
    for (const f of allHtml) {
      const html = read(f);
      t.ok(!html.includes('Send my cheat sheet'), `${f}: no cheat-sheet email promise`);
      t.ok(!html.includes('Get the free Database Cheat Sheet'), `${f}: no fake cheat-sheet offer`);
      t.ok(!html.includes('Check your inbox'), `${f}: never claims email sent`);
    }
    for (const p of PAGES) {
      const html = read(`${p}.html`);
      t.includes(html, 'Join waitlist', `${p}: honest waitlist button`);
      t.includes(html, 'launching soon', `${p}: waitlist launch copy`);
      t.includes(html, 'rankings are never for sale', `${p}: affiliate/ranking disclosure`);
    }
    const index = read('index.html');
    t.includes(index, 'Sponsored', 'index: sponsor slot labelled');
    t.includes(index, 'Sponsored slot available', 'index: quiet sponsor line in footer');
    const careers = read('careers.html');
    t.includes(careers, 'Sponsored · Featured job', 'careers: featured-job slot labelled');
    t.ok(!/sponsored by [A-Z]/i.test(index + careers), 'no fake sponsor names');

    /* ── Interview hub structure ── */
    const interview = read('interview.html');
    for (const id of ['dbms-topics', 'sql-patterns', 'scaling-ladder', 'plan-30']) {
      t.includes(interview, `id="${id}"`, `interview: #${id} section`);
    }
    t.includes(interview, 'cheatsheets/sql.html', 'interview links cheat sheet');
    t.includes(interview, 'learn.html?tab=interview', 'interview links quiz');

    /* ── Hero demo behaviour (real boot, real clicks) ── */
    const { document: d, $ } = await bootPage('index');
    const chips = [...d.querySelectorAll('[data-demo-workload]')];
    t.eq(chips.length, 5, 'demo: five workload chips');
    t.includes($('#flagDemoCard').textContent, 'PostgreSQL', 'demo: static fallback recommends PostgreSQL');
    chips.find(c => c.dataset.demoWorkload === 'realtime').click();
    t.includes($('#flagDemoCard').textContent, 'Firestore', 'demo: realtime → Firestore');
    t.includes($('#flagDemoCard').textContent, 'Trade-off', 'demo: trade-off always named');
    t.eq(chips.find(c => c.dataset.demoWorkload === 'realtime').getAttribute('aria-pressed'),
      'true', 'demo: aria-pressed follows selection');
    chips.find(c => c.dataset.demoWorkload === 'ai-search').click();
    t.includes($('#flagDemoCard').textContent, 'pgvector', 'demo: AI search → pgvector');
    const demoLinks = [...$('#flagDemoCard').querySelectorAll('a')].map(a => a.getAttribute('href'));
    t.ok(demoLinks.every(h => fs.existsSync(path.join(ROOT, h.split('#')[0].split('?')[0]))),
      'demo: recommendation links resolve', demoLinks.join(','));
  });
}
