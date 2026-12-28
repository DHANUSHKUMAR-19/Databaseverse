/** verse-os.mjs — full flagship redesign regressions.
 * New layout/identity everywhere, home restructured (Verse Map
 * planetarium second, internships third), 3D-ness + liveliness
 * kept and enhanced, inventory/SEO preserved, mobile guards. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, JSDOM } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
function allHtml(dir = ROOT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) allHtml(abs, out);
    else if (e.name.endsWith('.html')) out.push(path.relative(ROOT, abs));
  }
  return out;
}

export async function verseOsSuite(t) {
  await t.section('verse-os', async () => {
    const css = read('css/verse-os.css');
    const index = read('index.html');
    const dom = new JSDOM(index, { url: 'https://databaseverse.com/' });
    const d = dom.window.document;

    /* Layout layer on every page, loaded last */
    const partials = new Set(['nav.html', 'head.html', 'footer.html']);
    const standalone = new Set(['city.html', 'ride.html']); // immersive full-screen pages, inline styles by design
    const pages = allHtml().filter(f => !partials.has(f) && !standalone.has(f));
    for (const f of pages) {
      const s = read(f);
      t.includes(s, 'verse-os.css?v=20261224g', `verse-os: layout layer on ${f}`);
      t.ok(s.indexOf('verse-os.css') > s.indexOf('nebula.css'), `verse-os: after nebula on ${f}`);
    }
    t.includes(read('scripts/generate-seo.mjs'), 'verse-os.css?v=20261224g',
      'verse-os: generator emits layout layer');

    /* New home structure + identity */
    t.ok(d.body.classList.contains('verse-os'), 'verse-os: home body class');
    t.includes(index, 'vos-eyebrow', 'verse-os: editorial eyebrow');
    t.includes(index, 'The Live Developer Universe', 'verse-os: new identity line');
    const order = ['verse-map-preview', 'internships', 'trending', 'today', 'explore']
      .map(id => index.indexOf(`id="${id}"`));
    t.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])),
      'verse-os: section order map > internships > trending > today > explore', order.join(','));
    for (const label of ['01 · The Verse Map', '02 · Students', '03 · Choose', '06 · Explore'])
      t.includes(index, label, `verse-os: numbered label ${label}`);

    /* 3D-ness + liveliness kept and enhanced */
    t.eq(d.querySelectorAll('.dv3d-planet').length, 8, 'verse-os: 8 orbiting 3D planets kept');
    t.eq(d.querySelectorAll('.dv3d-orbit').length, 3, 'verse-os: 3 orbit rings kept');
    t.eq(d.querySelectorAll('.dv3d-chip').length, 4, 'verse-os: floating chips kept');
    t.eq(d.querySelectorAll('.dv3d-word').length, 9, 'verse-os: kinetic headline kept');
    t.eq(d.querySelectorAll('.vm-planet').length, 23, 'verse-os: Verse Map 23 planets kept');
    t.includes(css, '@keyframes vosDeckFloat', 'verse-os: demo deck floats in 3D');
    t.includes(css, 'translateZ(24px)', 'verse-os: deck depth retained');
    t.includes(css, '.dv3d-orbits{width:min(1150px,145vw)', 'verse-os: orbit scene enlarged');
    t.includes(css, '@keyframes vosGlyph', 'verse-os: explore glyphs alive');
    t.includes(read('css/verse3d.css'), '.dv3d-tilt', 'verse-os: tilt/glare layer retained');
    t.includes(read('css/nebula.css'), '@keyframes nebAurora', 'verse-os: aurora retained');
    t.includes(read('js/verse3d.js'), 'IntersectionObserver', 'verse-os: reveals/counters retained');

    /* New layout rules */
    t.includes(css, 'body.calm-home .flag-hero-grid{display:grid;grid-template-columns:minmax(0,1fr)',
      'verse-os: centered single-column hero');
    t.includes(css, 'font-size:clamp(3.1rem,8.6vw,7.3rem)', 'verse-os: mega headline');
    t.includes(css, '.explore-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))',
      'verse-os: bento explore grid');
    t.includes(css, '.explore-tile.featured{grid-column:span 2}', 'verse-os: featured tiles span');
    t.includes(css, '.intern-picks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))',
      'verse-os: internship bento');
    t.includes(css, '.vm-stage{height:min(80vh,740px)', 'verse-os: planetarium map');
    t.includes(css, '@media(max-width:760px)', 'verse-os: mobile layout');
    t.includes(css, '@media(max-width:460px)', 'verse-os: small-phone layout');
    t.includes(css, '@media(prefers-reduced-motion:reduce)', 'verse-os: reduced-motion');
    t.ok(!/width:\s*100vw/.test(css), 'verse-os: no 100vw overflow risk');
    t.ok(css.length < 20000, 'verse-os: layout CSS lightweight', css.length);

    /* Inventory + SEO */
    for (const href of ['internships.html', 'careers.html', 'data-engineering.html',
      'agents.html#agent-builder', 'radar.html', 'database/index.html#verse-map',
      'playground.html', 'ai.html', 'interview.html', 'cheatsheets/index.html', 'compare/index.html'])
      t.ok([...d.querySelectorAll('a')].some(a => a.getAttribute('href') === href),
        `verse-os: inventory link ${href}`);
    t.ok(d.querySelector('.dv-flash'), 'verse-os: flash bar kept');
    t.ok(d.querySelector('.dv-theme-btn'), 'verse-os: theme switcher kept');
    t.includes(index, 'adobedtm.com', 'verse-os: Adobe Tags kept');
    t.includes(index, 'rel="canonical" href="https://databaseverse.com/"', 'verse-os: canonical kept');
    const ids = [...d.querySelectorAll('[id]')].map(el => el.id);
    t.eq(new Set(ids).size, ids.length, 'verse-os: no duplicate ids');
  });
}
