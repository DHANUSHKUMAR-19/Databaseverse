/**
 * tests/internships.mjs — Internships 2027 tab, home promotion, SEO.
 * Static crawlable listings, accurate structured data, no expired or
 * removed listings, filters work, nav/sitemap/internal links resolve.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, bootPage } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

export async function internshipsSuite(t) {
  await t.section('internships', async () => {
    const data = JSON.parse(read('data/internships.json'));
    const today = new Date().toISOString().slice(0, 10);
    const open = data.listings.filter(l => !l.applyBy || l.applyBy >= today);
    const html = read('internships.html');
    const index = read('index.html');
    const careers = read('careers.html');

    t.eq(open.length, 14, 'internships: 14 open listings in data');
    const byCity = c => open.filter(l => l.city === c).length;
    t.eq(byCity('Bengaluru'), 4, 'internships: 4 Bengaluru');
    t.eq(byCity('Chennai'), 4, 'internships: 4 Chennai');
    t.eq(byCity('Pune'), 1, 'internships: 1 Pune');
    t.eq(byCity('Remote'), 5, 'internships: 5 Remote');

    /* Static, crawlable cards (not JS-only) */
    t.eq((html.match(/class="pv-card glass intern-card"/g) || []).length, 14,
      'internships: 14 static cards in HTML');
    for (const l of open) {
      t.includes(html, l.company, `internships: card for ${l.company}`);
      t.includes(html, `href="${l.applyUrl}" target="_blank" rel="noopener"`,
        `internships: safe apply link for ${l.company}`);
    }
    for (const banned of ['Rolls-Royce', 'ClearTax', 'Lokal', 'PATH —']) {
      t.ok(!html.includes(banned), `internships: removed listing absent (${banned})`);
    }
    t.includes(html, 'Checked <b>24 December 2026</b>', 'internships: checked date shown');
    t.includes(html, 'never charges registration', 'internships: never-pay-a-fee note');
    t.includes(html, 'href="careers.html"', 'internships: links to Jobs');
    t.includes(html, 'href="interview.html"', 'internships: links to Interview Prep');
    t.includes(html, 'href="data-engineering.html', 'internships: links to Data Engineering');

    /* SEO head */
    t.includes(html, '<title>Internships 2027 — Bengaluru, Chennai, Pune & Remote India | DatabaseVerse</title>',
      'internships: SEO title');
    t.includes(html, 'rel="canonical" href="https://databaseverse.com/internships"',
      'internships: canonical');
    t.includes(html, 'property="og:image" content="https://databaseverse.com/assets/og-preview.png"',
      'internships: og image');
    t.includes(html, 'adobedtm.com', 'internships: Adobe Tags present');
    t.includes(html, 'data science internship in Bengaluru', 'internships: meta targets Bengaluru');
    t.includes(html, 'AI internship in Chennai', 'internships: meta targets Chennai');

    /* Structured data: valid, accurate-only fields */
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(m => JSON.parse(m[1]));
    t.eq(ld.length, 1, 'internships: one JSON-LD block');
    const graph = ld[0]['@graph'];
    const itemList = graph.find(g => g['@type'] === 'ItemList');
    t.eq(itemList.numberOfItems, 14, 'internships: ItemList has 14 JobPostings');
    const postings = itemList.itemListElement.map(e => e.item);
    t.ok(postings.every(p => p['@type'] === 'JobPosting' && p.employmentType === 'INTERN'),
      'internships: all postings are INTERN JobPostings');
    const amazon = postings.find(p => p.hiringOrganization.name === 'Amazon');
    t.ok(amazon && !('baseSalary' in amazon) && !('validThrough' in amazon),
      'internships: no invented salary/deadline for Amazon');
    const tish = postings.find(p => p.hiringOrganization.name === 'TISH Labs');
    t.eq(tish.baseSalary.value.minValue, 40000, 'internships: stated stipend in schema');
    t.includes(tish.validThrough, '2027-01-31', 'internships: real deadline in schema');
    t.ok(graph.some(g => g['@type'] === 'BreadcrumbList'), 'internships: breadcrumb schema');
    t.ok(graph.some(g => g['@type'] === 'FAQPage'), 'internships: FAQ schema');

    /* Careers structured data + cross-link */
    const careersLd = [...careers.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(m => JSON.parse(m[1]));
    t.eq(careersLd.length, 1, 'careers: one JSON-LD block');
    const jobsList = careersLd[0]['@graph'].find(g => g['@type'] === 'ItemList');
    t.ok(jobsList.numberOfItems >= 30, 'careers: JobPosting ItemList populated',
      `${jobsList.numberOfItems} jobs`);
    t.includes(careers, 'href="internships.html"', 'careers: cross-links to Internships');
    t.includes(careers, 'Remote Data, AI & Backend Jobs in India', 'careers: SEO title');

    /* Nav tab everywhere + sitemap + home promotion */
    const navFiles = ['index.html', 'careers.html', 'internships.html', 'nav.html',
      'database/postgresql.html', 'compare/index.html'];
    for (const f of navFiles) {
      t.includes(read(f), 'data-nav="internships"', `${f}: Internships nav tab`);
    }
    t.includes(read('sitemap.xml'), '<loc>https://databaseverse.com/internships</loc>',
      'sitemap: internships URL');
    t.includes(index, 'id="internships"', 'home: internships promotion section');
    t.includes(index, 'Internships starting <em>January &amp; February 2027</em>',
      'home: promotion headline');
    t.eq((index.match(/class="intern-pick glass"/g) || []).length, 4,
      'home: 4 top picks rendered');
    t.includes(index, 'href="internships.html"', 'home: links to internships page');

    /* Filters work in jsdom */
    const { document: d, $, $$ } = await bootPage('internships');
    t.eq($$('.intern-card').filter(c => !c.hidden).length, 14,
      'internships: all cards visible initially');
    $('[data-filter-city="Chennai"]').click();
    t.eq($$('.intern-card').filter(c => !c.hidden).length, 4,
      'internships: Chennai filter shows 4');
    $('[data-filter-city="all"]').click();
    $('[data-filter-start="2027-02"]').click();
    const feb = $$('.intern-card').filter(c => !c.hidden);
    t.ok(feb.length > 0 && feb.every(c => c.dataset.start === '2027-02'),
      'internships: February filter shows only Feb starts', `${feb.length} shown`);
    t.ok(!!d.querySelector('.nav-item[data-nav="internships"] .subnav a'),
      'internships: nav dropdown present');

    /* Flash announcement bar: static on key pages, injected site-wide */
    for (const [name, page] of [['home', index], ['internships', html], ['careers', careers]]) {
      t.includes(page, 'class="dv-flash"', `${name}: static flash bar in HTML`);
      t.includes(page, 'Internships Jan–Feb 2027 open', `${name}: flash copy`);
      t.includes(page, 'Apply →', `${name}: flash internships CTA`);
      t.ok(page.indexOf('dv-flash') < page.indexOf('site-nav'), `${name}: flash bar above nav`);
    }
    const navJs = read('js/nav.js');
    const baseCssEarly = read('css/base.css');
    t.includes(navJs, 'initFlashBar', 'flash: shared injector in nav.js');
    t.includes(navJs, 'dv-flash-dismissed', 'flash: dismiss remembered');
    t.includes(navJs, 'prefers-reduced-motion', 'flash: reduced-motion safe');
    t.includes(baseCssEarly, "content:'NEW'", 'flash: NEW badge on Internships tab');
    const baseCss = read('css/base.css');
    t.includes(baseCss, '.dv-flash{position:fixed;top:0', 'flash: fixed at very top');
    t.includes(baseCss, 'body.dv-flash-on .page-wrap', 'flash: content pushed below bar');
    /* Booted page: bar wired, badge present, dismiss works */
    const bar = d.querySelector('.dv-flash');
    t.ok(!!bar, 'flash: present after boot');
    t.eq(bar.querySelectorAll('.dv-flash-links a').length, 2, 'flash: internships + jobs links');
    t.ok(!!d.querySelector('[data-nav="internships"] .nav-new'), 'flash: NEW badge rendered');
    bar.querySelector('.dv-flash-close').click();
    t.ok(!d.querySelector('.dv-flash'), 'flash: dismiss removes bar');
    t.ok(!d.body.classList.contains('dv-flash-on'), 'flash: dismiss restores layout');

    /* SEO keyword strengthening */
    t.includes(careers, 'Remote data, AI &amp; <em>database jobs</em>', 'careers: keyword H1');
    t.includes(careers, 'data engineering jobs, AI jobs, SQL jobs and database jobs in India',
      'careers: meta targets job searches');
    t.includes(html, 'data engineering internship and remote internships in India',
      'internships: meta targets DE + remote internship searches');
    t.includes(index, 'apply for internships starting Jan–Feb 2027 and remote data & AI jobs',
      'home: meta mentions internships + jobs');
    t.includes(read('ai.html'), 'RAG, LLM & AI Agents Guide', 'ai: keyword title');
    t.includes(read('agents.html'), 'Build AI Agents', 'agents: keyword title');
    t.includes(read('data-engineering.html'), 'Data Engineering Roadmap', 'DE: roadmap title');
    t.includes(read('interview.html'), 'SQL &amp; DBMS Interview Questions', 'interview: questions title');
    t.includes(read('database/index.html'), 'Which Database Should You Use?', 'databases: which-database title');
    const keyPages = ['index.html','internships.html','careers.html','ai.html','agents.html',
      'data-engineering.html','interview.html','database/index.html','cheatsheets/index.html','compare/index.html'];
    const titles = keyPages.map(f => (read(f).match(/<title>(.*?)<\/title>/s) || [])[1]);
    t.eq(new Set(titles).size, titles.length, 'seo: key page titles unique');
    const metas = keyPages.map(f => (read(f).match(/name="description" content="(.*?)"/s) || [])[1]);
    t.eq(new Set(metas).size, metas.length, 'seo: key page meta descriptions unique');
    t.includes(read('sitemap.xml'), '<loc>https://databaseverse.com/internships</loc><lastmod>2026-12-24</lastmod>',
      'sitemap: internships lastmod updated');
    /* Flash bar v2: static everywhere, solid, cache-busted, nav offset wins */
    const { readdirSync } = await import('node:fs');
    const htmlFiles = [];
    const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue;
      const fp = dir + '/' + e.name;
      if (e.isDirectory()) walk(fp); else if (e.name.endsWith('.html')) htmlFiles.push(fp); } };
    walk('.');
    const realPages = htmlFiles.filter(f => !/(head|nav|footer)\.html$/.test(f));
    t.ok(realPages.every(f => read(f).includes('class="dv-flash"')),
      'flash: static bar in every page HTML', `${realPages.length} pages`);
    t.ok(realPages.filter(f => !/(city|ride)\.html$/.test(f)).every(f => read(f).includes('base.css?v=20261224d')),
      'flash: base.css cache-busted everywhere');
    t.includes(baseCss, 'body.dv-flash-on .site-nav{top:calc(var(--flash-h) + 10px)',
      'flash: nav offset beats floating-nav CSS');
    t.includes(baseCss, 'background:linear-gradient(100deg,#c6f16d',
      'flash: solid high-contrast background');
    t.includes(navJs, 'dv-flash-dismissed-v2', 'flash: dismiss key versioned');
    /* Indexing: no noindex on key pages, robots, IndexNow, feed */
    for (const f of keyPages) t.ok(!read(f).includes('noindex'), `seo: no noindex on ${f}`);
    t.includes(read('robots.txt'), 'Sitemap: https://databaseverse.com/sitemap.xml', 'robots: sitemap declared');
    t.ok(!/^Disallow:\s*\/$/m.test(read('robots.txt')), 'robots: site not disallowed');
    const keyFiles = readdirSync('.').filter(f => /^[a-f0-9]{32}\.txt$/.test(f));
    t.eq(keyFiles.length, 1, 'indexnow: key file at root');
    t.eq(read(keyFiles[0]).trim(), keyFiles[0].replace('.txt',''), 'indexnow: key file content matches');
    t.includes(read('feed.xml'), 'DatabaseVerse — Internships', 'feed: atom feed present');
    t.includes(index, 'application/atom+xml', 'feed: discovery link on home');
  });
}
