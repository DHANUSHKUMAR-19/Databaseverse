/**
 * tests/home-v2.mjs — Home V2 command deck + overlap-fix regressions.
 * Hero pathways/stats present, inventory preserved, no duplicate ids,
 * CSS guards against the button/text overlap root causes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, JSDOM } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

export async function homeV2Suite(t) {
  await t.section('home-v2', async () => {
    const index = read('index.html');
    const css = read('css/restore.css');
    const dom = new JSDOM(index, { url: 'https://databaseverse.com/' });
    const d = dom.window.document;

    /* New hero */
    t.includes(index, 'hero-live-pill', 'home-v2: live pill present');
    t.includes(d.querySelector('.flag-hero h1').textContent, 'Land the role', 'home-v2: new headline');
    t.eq(d.querySelectorAll('.hero-pathway').length, 3, 'home-v2: 3 pathway cards');
    t.eq(d.querySelectorAll('.hero-stat').length, 6, 'home-v2: 6 live-count stats');
    t.ok(d.querySelector('.hero-deck .flag-demo'), 'home-v2: demo panel inside deck');
    t.ok(d.querySelector('.btn-intern')?.getAttribute('href') === 'internships.html',
      'home-v2: internships CTA in hero');
    t.includes(index, '<title>DatabaseVerse — Choose the right database, internships &amp; data jobs 2027</title>',
      'home-v2: SEO title kept + internships/jobs');
    t.includes(index, 'rel="canonical" href="https://databaseverse.com/"', 'home-v2: canonical kept');
    t.includes(index, 'adobedtm.com', 'home-v2: Adobe Tags kept');

    /* Inventory preserved */
    for (const href of ['internships.html', 'careers.html', 'data-engineering.html',
      'agents.html#agent-builder', 'radar.html', 'database/index.html#verse-map',
      'playground.html', 'ai.html', 'interview.html', 'cheatsheets/index.html',
      'compare/index.html']) {
      t.ok([...d.querySelectorAll('a')].some(a => a.getAttribute('href') === href),
        `home-v2: inventory link ${href}`);
    }
    t.eq(d.querySelectorAll('.vm-planet').length, 23, 'home-v2: Verse Map planets kept');
    t.ok(d.querySelectorAll('.explore-tile').length >= 14, 'home-v2: explore tiles kept');
    t.ok(d.querySelector('.dv-flash'), 'home-v2: flash bar kept');
    t.ok(d.querySelector('.dv-theme-btn'), 'home-v2: theme changer kept');

    /* No duplicate ids on home */
    const ids = [...d.querySelectorAll('[id]')].map(el => el.id);
    t.eq(new Set(ids).size, ids.length, 'home-v2: no duplicate ids');

    /* Overlap root-cause guards in CSS */
    t.includes(css, '.btn{white-space:normal', 'overlap: buttons may wrap');
    t.includes(css, '@media(max-width:1180px)', 'overlap: nav collapses before crowding');
    t.includes(css, '.dv-flash-msg{min-width:0', 'overlap: flash message can shrink');
    t.includes(css, '.site-footer{padding-bottom:104px}', 'overlap: footer clear of Verse AI launcher');
    t.includes(css, '#toast{bottom:96px', 'overlap: toast clear of launcher');
    t.includes(css, '.vm-planet .vm-label{display:none}', 'overlap: map labels thinned on mobile');
    t.includes(css, 'grid-template-columns:minmax(0,1.02fr) minmax(0,.98fr)',
      'overlap: hero grid columns can shrink');
    t.includes(css, '.hero-pathways{grid-template-columns:minmax(0,1fr)}',
      'overlap: pathways stack on mobile');
    t.includes(index, 'css/restore.css?v=20261224d', 'home-v2: restore.css cache-busted');
    t.includes(index, 'css/base.css?v=20261224d', 'home-v2: base.css cache-busted');
  });
}
