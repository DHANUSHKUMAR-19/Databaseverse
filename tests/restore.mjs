/** restore.mjs — planned surfaces restored to prominence:
 *  Data Engineering, Trending, theme changer, Build Your Agent,
 *  Jobs discoverability, Adobe tracking everywhere, nav hover. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, PAGES, bootPage, bootPath, fire, key } from './helpers.mjs';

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

export async function restoreSuite(t) {
  await t.section('restore-static', async () => {
    /* Adobe tracking on EVERY page (partials excluded) */
    const partials = new Set(['nav.html', 'head.html', 'footer.html']);
    const pages = allHtml().filter(f => !partials.has(f));
    t.ok(pages.length >= 64, 'repo page count incl. generated + data-engineering', pages.length);
    for (const f of pages) {
      const s = read(f);
      t.ok(s.includes('launch-054eefbb1b75.min.js') && s.includes('launch-f305d0022692-development.min.js'),
        `${f}: Adobe Tags prod+dev launch present`);
      t.ok(/js\/datalayer\.js/.test(s), `${f}: Adobe datalayer present`);
      if (f !== 'city.html' && f !== 'ride.html') t.ok(s.includes('restore.css'), `${f}: restore.css loaded`);
    }
    /* Nav hover is pure CSS, not JS-gated */
    const restore = read('css/restore.css');
    t.includes(restore, '.nav-item:hover .subnav-wrap', 'CSS :hover opens dropdown');
    t.includes(restore, '.nav-item:focus-within .subnav-wrap', 'CSS :focus-within opens dropdown');
    t.includes(restore, 'padding-top:22px', 'generous invisible hover bridge');
    t.includes(restore, 'pointer-events:auto', 'dropdown pointer-events on when open');
    t.includes(read('css/calm.css'), '.nav-item:hover .subnav-wrap', 'calm.css hover rule');
    /* Discoverability in nav markup */
    const idx = read('index.html');
    const aiDrop = idx.split('data-nav="ai"')[1].split('data-nav="jobs"')[0];
    t.ok(aiDrop.indexOf('Build Your Agent') < aiDrop.indexOf('AI Verse'),
      'Build Your Agent is first in AI dropdown');
    t.includes(aiDrop, 'data-engineering.html', 'Data Engineering in AI dropdown');
    t.includes(idx, 'href="careers.html"', 'Jobs linked from homepage');
    t.ok(PAGES.includes('data-engineering'), 'data-engineering is a main page');
  });

  await t.section('restore-home', async () => {
    const { document: d, $$, window: w } = await bootPage('index');
    const cards = $$('[data-trending-grid] .trend-card');
    t.ok(cards.length >= 6, 'Trending cards render from data', cards.length);
    const kinds = cards.map(c => c.dataset.trendKind);
    for (const k of ['signal', 'job', 'credits', 'databases', 'data-engineering', 'agent'])
      t.ok(kinds.includes(k), `Trending includes ${k}`);
    t.ok(cards.every(c => c.getAttribute('href')), 'every Trending card links somewhere real');
    t.eq($$('.vm-planet').length, 23, 'homepage Verse Map shows 23 planets');
    t.ok($$('.vm-label').length >= 23, 'homepage Verse Map labels present');
    t.ok($$('.explore-tile').length >= 14, 'Explore tiles render', $$('.explore-tile').length);
    t.ok($$('.explore-tile').some(a => a.getAttribute('href') === 'agents.html#agent-builder'),
      'Explore has Build Your Agent tile');
    t.ok($$('.explore-tile').some(a => a.getAttribute('href') === 'data-engineering.html'),
      'Explore has Data Engineering tile');
    t.ok($$('.explore-tile').some(a => a.getAttribute('href') === 'careers.html'),
      'Explore has Jobs tile');
    /* Theme changer */
    const btn = d.querySelector('.dv-theme-btn');
    t.ok(btn, 'theme button in nav');
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'nebula', 'default theme Nebula Live');
    fire(btn, 'click', w);
    const menu = d.querySelector('.dv-theme-menu');
    t.eq(menu.hidden, false, 'theme menu opens on click');
    t.eq(d.querySelectorAll('.dv-theme-opt').length, 5, 'five themes offered (Nebula Live first)');
    fire(d.querySelector('[data-theme="pearl"]'), 'click', w);
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'pearl', 'Pearl light theme applies');
    t.eq(w.localStorage.getItem('dv-theme-v2'), 'pearl', 'theme persists to versioned localStorage key');
    t.includes(btn.textContent, 'Pearl', 'button label shows current theme');
    key(btn, 'ArrowDown', w);
    t.eq(menu.hidden, false, 'ArrowDown opens theme menu (keyboard)');
    key(d.activeElement, 'Escape', w);
    t.eq(menu.hidden, true, 'Escape closes theme menu');
    /* Nav dropdown JS enhancement + caret */
    const item = d.querySelector('[data-nav="ai"]');
    fire(item, 'mouseenter', w);
    t.ok(item.classList.contains('open'), 'mouseenter opens dropdown (JS enhancement)');
    t.eq(item.querySelector('.nav-caret').getAttribute('aria-expanded'), 'true', 'caret aria-expanded syncs');
    fire(d, 'keydown', w); // noop guard
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    t.ok(!item.classList.contains('open'), 'Escape closes dropdown');
  });

  await t.section('restore-theme-seed', async () => {
    const { document: d } = await bootPage('index', { seed: { 'dv-theme-v2': 'ocean' } });
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'lagoon', 'legacy ocean migrates to Lagoon');
  });

  await t.section('restore-data-engineering', async () => {
    const { document: d, $$, window: w } = await bootPage('data-engineering');
    const text = d.body.textContent;
    for (const term of ['ETL', 'Kafka', 'Flink', 'Airflow', 'dbt', 'Snowflake', 'BigQuery',
      'Databricks', 'Iceberg', 'Delta', 'lineage', 'interview'])
      t.includes(text, term, `Data Engineering covers ${term}`);
    t.ok(d.querySelector('.dv-theme-btn'), 'theme button on Data Engineering page');
    const verdict = () => d.querySelector('.de-verdict h3')?.textContent;
    t.eq(verdict(), 'Batch ELT, keep it simple', 'chooser default verdict');
    fire(d.querySelector('[data-de="freshness:seconds"]'), 'click', w);
    t.eq(verdict(), 'Streaming-first', 'chooser reacts to seconds freshness');
    fire(d.querySelector('[data-de="freshness:daily"]'), 'click', w);
    fire(d.querySelector('[data-de="volume:huge"]'), 'click', w);
    t.eq(verdict(), 'ELT into a lakehouse', 'chooser reacts to huge volume');
    const boxes = $$('[data-de-step]');
    t.eq(boxes.length, 12, 'learning path has 12 steps');
    boxes[0].checked = true; fire(boxes[0], 'change', w);
    t.includes(d.querySelector('[data-de-xp]').textContent, '40 /', 'XP awarded for step');
    t.ok(JSON.parse(w.localStorage.getItem('dv-de-path')).includes(0), 'path progress persists');
  });

  await t.section('restore-radar-agents', async () => {
    const radar = await bootPage('radar');
    t.ok(radar.$$('.trend-card').length >= 6, 'Trending renders on Radar', radar.$$('.trend-card').length);
    const agents = await bootPage('agents');
    t.ok(agents.$$('#agentBuilder [data-agent], #agentBuilder select, #agentBuilder input, #agentBuilder button').length >= 5,
      'agent builder controls render');
    t.includes(agents.document.body.textContent, 'Build your', 'agent builder heading visible');
    const ai = await bootPage('ai');
    const ctas = ai.$$('.hero-ctas a').map(a => a.textContent.trim());
    t.eq(ctas[0], 'Build Your Agent', 'AI hero primary CTA is Build Your Agent');
  });

  await t.section('restore-generated', async () => {
    const gen = await bootPath('database/postgresql.html');
    t.ok(gen.document.querySelector('.dv-theme-btn'), 'theme button on generated page');
    t.ok(gen.document.querySelector('[data-nav="ai"] a[href="../data-engineering.html"]'),
      'Data Engineering in generated nav');
    t.ok(gen.document.querySelector('[data-nav="ai"] a[href="../agents.html#agent-builder"]'),
      'Build Your Agent in generated nav');
  });
}
