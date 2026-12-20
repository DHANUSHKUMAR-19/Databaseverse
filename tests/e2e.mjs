/** E2E user journey in the single-file preview bundle (how Dhanush tests):
 *  every internal link routes to a visible section with content, Data
 *  Engineering path works, theme pill is static-visible and switches all
 *  four themes, key interactives respond. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JSDOM, VirtualConsole } from './helpers.mjs';

export async function e2eSuite(t) {
  await t.section('e2e-bundle-journey', async () => {
    const preview = path.join(os.homedir(), 'workspace/your_files/databaseverse-preview/databaseverse-dev.html');
    if (!fs.existsSync(preview)) { t.skip('preview bundle present', 'bundle not built in this environment'); return; }
    const html = fs.readFileSync(preview, 'utf8');
    /* Theme pill ships in static markup — visible before/without JS */
    t.includes(html, 'dv-theme-name">Obsidian', 'theme pill static in bundle nav (Obsidian label)');
    t.includes(html, '.nav-search-label,.nav-search-kbd{display:none}', 'nav compaction CSS in bundle');
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', e => { if (e.detail?.message) errors.push(e.detail.message); });
    const dom = new JSDOM(html, { url: 'https://databaseverse.com/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
    const w = dom.window, d = w.document;
    await new Promise(r => setTimeout(r, 900));
    const click = el => el?.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
    const visible = () => [...d.querySelectorAll('[data-dv-page]')].find(s => s.style.display !== 'none');
    t.eq(visible()?.dataset.dvPage, 'index', 'bundle opens on homepage');
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'obsidian', 'dark Obsidian default');
    t.eq(d.querySelector('.dv-theme-name')?.textContent, 'Obsidian', 'theme pill labelled Obsidian');

    /* Every unique internal link routes to a visible, contentful section */
    const hrefs = [...new Set([...d.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))]
      .filter(h => h && !/^(https?:|mailto:)/.test(h));
    let routed = 0; const bad = [];
    for (const href of hrefs) {
      const a = [...d.querySelectorAll('a')].find(x => x.getAttribute('href') === href);
      click(a);
      const sec = visible();
      if (sec && sec.textContent.trim().length > 300) routed++;
      else bad.push(href);
    }
    t.eq(bad.length, 0, `all ${hrefs.length} internal links route to visible content`, bad.slice(0, 8).join(', '));
    t.ok(routed >= 180, 'link tour covered 180+ internal routes', routed);

    /* Data Engineering path end-to-end */
    click([...d.querySelectorAll('a')].find(a => a.getAttribute('href') === 'data-engineering.html#de-path'));
    t.eq(visible()?.dataset.dvPage, 'data-engineering', 'DE path link routes to Data Engineering');
    for (const term of ['CDC', 'Reverse ETL', 'Semantic layer', 'Spark internals', 'ClickHouse', 'Feature stores', 'Cost optimisation'])
      t.includes(visible().textContent, term, `DE covers ${term}`);
    click(d.querySelector('[data-de="freshness:seconds"]'));
    t.eq(d.querySelector('#deChooser .de-verdict h3')?.textContent, 'Streaming-first', 'DE chooser verdict reacts');
    const steps = d.querySelectorAll('#dePath [data-de-step]');
    t.eq(steps.length, 12, 'DE path has 12 steps in bundle');
    steps[0].checked = true;
    steps[0].dispatchEvent(new w.Event('change', { bubbles: true }));
    t.includes(d.querySelector('[data-de-xp]')?.textContent, '40 /', 'DE XP awarded in bundle');
    t.ok(JSON.parse(w.localStorage.getItem('dv-de-path')).includes(0), 'DE progress persists in bundle');

    /* Theme switcher: all four, persisted, label updates */
    for (const theme of ['ember', 'lagoon', 'pearl', 'obsidian']) {
      click(d.querySelector('.dv-theme-btn'));
      t.eq(d.querySelector('.dv-theme-menu')?.hidden, false, `theme menu opens (${theme})`);
      click(d.querySelector(`[data-theme="${theme}"]`));
      t.eq(d.documentElement.getAttribute('data-dv-theme'), theme, `${theme} applies`);
      t.eq(w.localStorage.getItem('dv-theme'), theme, `${theme} persists`);
    }
    t.eq(d.querySelector('.dv-theme-name')?.textContent, 'Obsidian', 'theme label back to Obsidian');

    /* Key interactives per surface */
    click([...d.querySelectorAll('a')].find(a => a.getAttribute('href') === 'careers.html'));
    t.eq(d.querySelectorAll('#jobsApp article').length, 36, 'jobs render after tour');
    click([...d.querySelectorAll('a')].find(a => a.getAttribute('href') === 'agents.html#agent-builder'));
    t.ok(d.querySelectorAll('#agentBuilder button, #agentBuilder select, #agentBuilder input').length >= 5,
      'agent builder controls respond');
    click([...d.querySelectorAll('a')].find(a => a.getAttribute('href') === 'playground.html'));
    click(d.querySelector('.eng-tab[data-engine="mongo"]'));
    t.ok(d.querySelector('[data-engine-panel="mongo"]'), 'playground Mongo panel present');
    click([...d.querySelectorAll('a')].find(a => a.getAttribute('href') === 'tools.html'));
    t.ok(d.querySelectorAll('.tool-nav-btn').length >= 6, 'all tools listed');
    click(d.querySelectorAll('.tool-nav-btn')[1]);
    click([...d.querySelectorAll('a')].find(a => a.getAttribute('href') === 'learn.html'));
    t.ok(d.querySelectorAll('.learn-tab').length >= 3, 'learn tabs present');
    /* Cmd+K search opens */
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    await new Promise(r => setTimeout(r, 80));
    t.ok(d.getElementById('gsOverlay'), 'Cmd+K overlay exists');
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    /* Verse AI launcher opens panel */
    const vai = d.querySelector('.vai-launcher, .verse-ai-launcher, [class*="vai-launch"]');
    t.ok(vai, 'Verse AI launcher present');
    click(vai);
    await new Promise(r => setTimeout(r, 80));
    t.ok(d.querySelector('#vaiMessages, .vai-panel, [class*="vai-panel"]'), 'Verse AI panel opens');
    /* Mobile menu toggle */
    click(d.getElementById('navToggle'));
    t.ok(d.getElementById('navLinks')?.classList.contains('open'), 'mobile menu opens');
    t.eq(errors.length, 0, 'no bundle script errors during E2E tour', errors.join(' | '));
    dom.window.close();
  });
}
