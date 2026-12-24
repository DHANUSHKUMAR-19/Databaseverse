/**
 * tests/verse3d.mjs — Verse 3D animated redesign regressions.
 * 3D hero scene present but aria-hidden, static crawlable headline/CTA,
 * motion layer on every page, reduced-motion + pause guards, inventory.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, JSDOM } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

export async function verse3dSuite(t) {
  await t.section('verse3d', async () => {
    const index = read('index.html');
    const css = read('css/verse3d.css');
    const js = read('js/verse3d.js');
    const dom = new JSDOM(index, { url: 'https://databaseverse.com/' });
    const d = dom.window.document;

    /* 3D hero scene */
    const scene = d.querySelector('.dv3d-scene');
    t.ok(scene, 'verse3d: hero 3D scene present');
    t.eq(scene?.getAttribute('aria-hidden'), 'true', 'verse3d: scene aria-hidden (decorative)');
    t.eq(d.querySelectorAll('.dv3d-orbit').length, 3, 'verse3d: 3 orbit rings');
    t.eq(d.querySelectorAll('.dv3d-planet').length, 8, 'verse3d: 8 orbiting planets');
    t.ok(d.querySelector('.dv3d-core'), 'verse3d: glowing core present');
    t.ok(d.querySelector('.dv3d-aurora'), 'verse3d: aurora layer present');
    t.eq(d.querySelectorAll('.dv3d-chip').length, 4, 'verse3d: 4 floating glass chips');

    /* Static crawlable content untouched by 3D */
    t.includes(d.querySelector('.flag-hero h1').textContent.replace(/\s+/g, ' '),
      'Choose the right database. Prove it. Land the role.', 'verse3d: headline static text intact');
    t.eq(d.querySelectorAll('.dv3d-word').length, 9, 'verse3d: kinetic headline words');
    t.ok(d.querySelector('.btn-intern')?.getAttribute('href') === 'internships.html',
      'verse3d: internships CTA kept');
    t.ok(d.querySelector('.dv-flash'), 'verse3d: flash bar kept');
    t.eq(d.querySelectorAll('.vm-planet').length, 23, 'verse3d: Verse Map 23 planets kept');
    t.eq(d.querySelectorAll('.hero-pathway').length, 3, 'verse3d: pathways kept');
    t.includes(index, 'adobedtm.com', 'verse3d: Adobe Tags kept');
    t.includes(index, 'rel="canonical" href="https://databaseverse.com/"', 'verse3d: canonical kept');

    /* Motion layer loaded site-wide, cache-busted */
    for (const page of ['index.html', 'internships.html', 'careers.html',
      'database/index.html', 'database/postgresql.html', 'compare/postgresql-vs-mysql.html']) {
      const html = read(page);
      t.includes(html, 'verse3d.css?v=20261224e', `verse3d: css on ${page}`);
      t.includes(html, 'verse3d.js?v=20261224e', `verse3d: js on ${page}`);
    }

    /* CSS guards */
    t.includes(css, 'perspective:1100px', 'verse3d: hero perspective');
    t.includes(css, '@keyframes dv3dOrbit', 'verse3d: orbit animation');
    t.includes(css, 'rotateX(64deg)', 'verse3d: tilted orbit plane');
    t.includes(css, '@media(prefers-reduced-motion:reduce)', 'verse3d: reduced-motion block');
    t.includes(css, '.dv3d-reveal{opacity:1;transform:none', 'verse3d: reveals visible when reduced');
    t.includes(css, '.dv3d-paused', 'verse3d: pause state');
    t.includes(css, '@media(max-width:760px)', 'verse3d: mobile scene rules');
    t.includes(css, 'html[data-dv-theme="pearl"] .dv3d-chip', 'verse3d: Pearl chips readable');
    t.includes(css, 'html[data-dv-theme="ember"]', 'verse3d: Ember theme handled');
    t.includes(css, 'html[data-dv-theme="lagoon"]', 'verse3d: Lagoon theme handled');
    t.ok(!/width:\s*100vw/.test(css), 'verse3d: no 100vw overflow risk');

    /* JS guards */
    t.includes(js, "matchMedia('(prefers-reduced-motion: reduce)')", 'verse3d: JS checks reduced motion');
    t.includes(js, 'visibilitychange', 'verse3d: pauses when tab hidden');
    t.includes(js, 'IntersectionObserver', 'verse3d: reveals/counters via IO');
    t.includes(js, 'dv3d-tilt', 'verse3d: card tilt wired');
    t.ok(js.length < 9000, 'verse3d: motion JS stays lightweight');
    t.ok(css.length < 20000, 'verse3d: motion CSS stays lightweight');
  });
}
