/** Bundle-level regression: live content must render in the single-file preview. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JSDOM, VirtualConsole } from './helpers.mjs';

export async function bundleSuite(t) {
  await t.section('bundle-live-content', async () => {
    const preview = path.join(os.homedir(), 'workspace/your_files/databaseverse-preview/databaseverse-dev.html');
    if (!fs.existsSync(preview)) { t.skip('preview bundle present', 'bundle not built in this environment'); return; }
    const html = fs.readFileSync(preview, 'utf8');
    t.ok(!html.includes('Loading latest openings') && !html.includes('Loading tracked signals'),
      'no Loading… placeholders in bundle');
    t.ok(html.includes('live-fallback') && html.includes('live-rail'), 'static fallbacks + live rail in bundle');
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', e => { if (e.detail?.message) errors.push(e.detail.message); });
    const dom = new JSDOM(html, { url: 'https://databaseverse.com/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
    await new Promise(r => setTimeout(r, 900));
    const d = dom.window.document;
    const q = s => d.querySelectorAll(s).length;
    t.ok(q('#galaxyStage circle') >= 90, 'Verse Map planets render in bundle', q('#galaxyStage circle'));
    t.ok(q('#galaxyStage text') >= 23, 'Verse Map labels render in bundle', q('#galaxyStage text'));
    t.eq(q('#jobsApp article'), 36, '36 job cards render in bundle');
    t.ok(q('#radarApp article') >= 20, 'Radar cards render in bundle', q('#radarApp article'));
    t.eq(q('#aiGalaxy article'), 12, '12 AI topics render in bundle');
    t.ok(q('.today-card') >= 4, 'Today cards render in bundle', q('.today-card'));
    t.eq(q('.db-card'), 23, '23 catalogue cards render in bundle');
    t.ok(q('#compareA option') >= 23, 'Compare options render in bundle');
    t.ok(q('.verse-ai-launcher, #verseAiLauncher, .vai-launcher') >= 1 || !!d.querySelector('[class*="vai"]'),
      'Verse AI launcher present in bundle');
    // Navigation: each top link shows its section with content
    for (const [href, page] of [['database/index.html#verse-map', 'gen-database'], ['careers.html', 'careers'],
      ['ai.html', 'ai'], ['radar.html', 'radar'], ['compare/index.html', 'gen-compare-hub']]) {
      const a = [...d.querySelectorAll('a')].find(x => x.getAttribute('href') === href);
      a?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 60));
      const vis = [...d.querySelectorAll('[data-dv-page]')].find(s => s.style.display !== 'none');
      t.eq(vis?.dataset.dvPage, page, `nav ${href} shows ${page}`);
      t.ok((vis?.textContent.trim().length || 0) > 500, `${page} section has live text`);
      t.eq(vis?.querySelectorAll('.reveal:not(.in),.glass-reveal:not(.glass-in),.flag-reveal:not(.flag-in)').length, 0,
        `${page} has no reveal-hidden content`);
    }
    /* Restored surfaces in bundle */
    t.ok(q('[data-trending-grid] .trend-card') >= 6, 'Trending cards render in bundle', q('[data-trending-grid] .trend-card'));
    t.eq(q('.vm-planet'), 23, 'homepage Verse Map planets render in bundle');
    t.ok(q('.vm-label') >= 23, 'homepage Verse Map labels render in bundle');
    t.ok(q('.explore-tile') >= 14, 'Explore tiles render in bundle', q('.explore-tile'));
    t.ok(q('.dv-theme-btn') >= 1, 'theme changer present in bundle');
    t.ok(html.includes('.nav-item:hover .subnav-wrap'), 'pure-CSS nav hover in bundle');
    for (const [href, page] of [['data-engineering.html', 'data-engineering'],
      ['agents.html#agent-builder', 'agents'], ['careers.html', 'careers']]) {
      const a = [...d.querySelectorAll('a')].find(x => x.getAttribute('href') === href);
      t.ok(a, `bundle link ${href} exists`);
      a?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 60));
      const vis = [...d.querySelectorAll('[data-dv-page]')].find(x => x.style.display !== 'none');
      t.eq(vis?.dataset.dvPage, page, `bundle ${href} shows ${page}`);
    }
    t.ok(q('#deChooser .de-verdict') >= 1, 'pipeline chooser renders in bundle');
    t.ok(q('#agentBuilder button, #agentBuilder select, #agentBuilder input') >= 5,
      'agent builder controls render in bundle', q('#agentBuilder button'));
    t.eq(q('#jobsApp article'), 36, '36 job cards still render after nav tour');
    /* theme switch works in bundle */
    d.querySelector('.dv-theme-btn')?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    d.querySelector('[data-theme="pearl"]')?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'pearl', 'Pearl theme applies in bundle');
    t.eq(errors.length, 0, 'no bundle script errors', errors.join(' | '));
    dom.window.close();
  });
}
