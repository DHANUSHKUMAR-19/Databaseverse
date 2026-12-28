/** nebula.mjs — Nebula Live fancy animated default theme regressions.
 * New default actually shows (versioned storage key), old themes still
 * switchable incl. Pearl light, palette layer on every page, live
 * aurora/starfield/shine CSS, reduced-motion + mobile guards,
 * inventory + SEO preserved. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, bootPage, fire } from './helpers.mjs';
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

export async function nebulaSuite(t) {
  await t.section('nebula-static', async () => {
    const css = read('css/nebula.css');
    const nav = read('js/nav.js');
    const partials = new Set(['nav.html', 'head.html', 'footer.html']);
    const standalone = new Set(['city.html', 'ride.html']); // immersive full-screen pages, inline styles by design
    const pages = allHtml().filter(f => !partials.has(f) && !standalone.has(f));
    t.ok(pages.length >= 65, 'nebula: page count incl. generated', pages.length);
    for (const f of pages) {
      const s = read(f);
      t.includes(s, 'nebula.css?v=20261224f', `nebula: palette layer on ${f}`);
      t.includes(s, '<html lang="en" data-dv-theme="nebula">', `nebula: static default attr on ${f}`);
      t.includes(s, 'dv-theme-name">Nebula Live', `nebula: static pill label on ${f}`);
      t.includes(s, 'name="theme-color" content="#150a38"', `nebula: theme-color on ${f}`);
      t.ok(s.indexOf('nebula.css') > s.indexOf('verse3d.css'), `nebula: loads after verse3d on ${f}`);
    }
    /* Generator template keeps future pages on the new theme */
    const gen = read('scripts/generate-seo.mjs');
    t.includes(gen, 'nebula.css?v=20261224f', 'nebula: generator emits palette layer');
    t.includes(gen, 'data-dv-theme="nebula"', 'nebula: generator emits default attr');

    /* Theme registry + versioned key */
    t.includes(nav, "{ id: 'nebula',   name: 'Nebula Live'", 'nebula: first theme in switcher');
    for (const id of ['obsidian', 'ember', 'lagoon', 'pearl'])
      t.includes(nav, `id: '${id}'`, `nebula: ${id} still offered`);
    t.includes(nav, "DV_THEME_KEY = 'dv-theme-v2'", 'nebula: versioned storage key');
    t.includes(nav, "return 'nebula';", 'nebula: default return');
    t.ok(!nav.includes("nebula: 'obsidian'"), 'nebula: legacy alias to Obsidian removed');

    /* Live cosmos CSS */
    t.includes(css, 'html[data-dv-theme="nebula"] body::before', 'nebula: aurora behind every page');
    t.includes(css, '@keyframes nebAurora', 'nebula: aurora flows');
    t.includes(css, '@keyframes nebTwinkle', 'nebula: starfield twinkles');
    t.includes(css, '@keyframes nebShine', 'nebula: button shine sweep');
    t.includes(css, '@keyframes nebLive', 'nebula: live dot pulses');
    t.includes(css, '--neb-grad:linear-gradient(100deg,#c6f16d,#22d3ee', 'nebula: vivid gradient system');
    t.includes(css, 'linear-gradient(180deg,#150a38 0%,#0d0621', 'nebula: indigo-violet base, not flat black');
    t.includes(css, 'html[data-dv-theme="nebula"] .dv-flash', 'nebula: flash bar in new palette');
    t.includes(css, 'html[data-dv-theme="nebula"] .vm-stage', 'nebula: Verse Map in new palette');
    t.includes(css, 'html[data-dv-theme="nebula"] .section-label::after', 'nebula: shimmering eyebrow rule');
    t.includes(css, '.dv3d-paused body::before', 'nebula: cosmos pauses when tab hidden');
    t.includes(css, '@media(prefers-reduced-motion:reduce)', 'nebula: reduced-motion block');
    t.includes(css, '@media(max-width:760px)', 'nebula: mobile rules');
    t.ok(!/width:\s*100vw/.test(css), 'nebula: no 100vw overflow risk');
    t.ok(!css.includes('data-dv-theme="pearl"]'), 'nebula: Pearl rules untouched by this layer');
    t.ok(css.length < 30000, 'nebula: theme CSS stays lightweight', css.length);

    /* Inventory + SEO preserved on home */
    const index = read('index.html');
    for (const marker of ['dv-flash', 'data-nav="internships"', 'Internships', 'careers.html',
      'vm-planet', 'data-engineering.html', 'agents.html#agent-builder', 'radar.html',
      'compare/index.html', 'playground.html', 'ai.html', 'interview.html',
      'cheatsheets/index.html', 'adobedtm.com', 'datalayer.js'])
      t.includes(index, marker, `nebula: inventory kept (${marker})`);
    t.includes(index, 'rel="canonical" href="https://databaseverse.com/"', 'nebula: canonical kept');
    t.includes(read('sitemap.xml'), 'https://databaseverse.com/internships', 'nebula: sitemap kept');
  });

  await t.section('nebula-default-shows', async () => {
    /* Fresh visitor: Nebula Live */
    const fresh = await bootPage('index');
    t.eq(fresh.document.documentElement.getAttribute('data-dv-theme'), 'nebula',
      'nebula: fresh visitor gets Nebula Live');
    t.includes(fresh.document.querySelector('.dv-theme-name')?.textContent || '', 'Nebula Live',
      'nebula: pill labelled Nebula Live');
    t.eq(fresh.document.querySelector('meta[name="theme-color"]')?.getAttribute('content'), '#150a38',
      'nebula: browser chrome tinted indigo');

    /* Pre-Nebula saved Obsidian must NOT hide the new look */
    const returning = await bootPage('index', { seed: { 'dv-theme': 'obsidian' } });
    t.eq(returning.document.documentElement.getAttribute('data-dv-theme'), 'nebula',
      'nebula: old saved Obsidian does not hide new default');

    /* Switch back works and persists under v2 */
    const { document: d, window: w } = returning;
    const btn = d.querySelector('.dv-theme-btn');
    fire(btn, 'click', w);
    const opts = [...d.querySelectorAll('.dv-theme-opt')].map(o => o.dataset.theme);
    t.eq(opts.join(','), 'nebula,obsidian,ember,lagoon,pearl', 'nebula: switcher order');
    fire(d.querySelector('[data-theme="obsidian"]'), 'click', w);
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'obsidian', 'nebula: can switch back to Obsidian');
    t.eq(w.localStorage.getItem('dv-theme-v2'), 'obsidian', 'nebula: switch-back persists in v2');
    fire(btn, 'click', w);
    fire(d.querySelector('[data-theme="pearl"]'), 'click', w);
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'pearl', 'nebula: Pearl light still applies');
    t.eq(d.querySelector('meta[name="theme-color"]')?.getAttribute('content'), '#f5f5f7',
      'nebula: Pearl chrome stays light');
    fire(btn, 'click', w);
    fire(d.querySelector('[data-theme="nebula"]'), 'click', w);
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'nebula', 'nebula: back to Nebula Live');
  });
}
