import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
export async function speedSuite(t) {
  await t.section('speed test', async () => {
    const html = read('speed.html');
    t.includes(html, 'Internet Speed Test', 'speed: title/hero');
    t.includes(html, 'rel="canonical" href="https://databaseverse.com/speed"', 'speed: canonical');
    t.includes(html, 'dv-flash', 'speed: flash bar');
    t.includes(html, 'data-dv-theme="nebula"', 'speed: Nebula default');
    t.includes(html, 'adobedtm.com', 'speed: Adobe Tags');
    t.includes(html, 'css/speed.css', 'speed: scoped css');
    t.includes(html, 'js/speed.js', 'speed: js');
    t.includes(html, 'WebApplication', 'speed: schema');
    t.includes(html, 'spStart', 'speed: start button');
    t.includes(html, 'spDown', 'speed: download stat');
    t.includes(html, 'spUp', 'speed: upload stat');
    t.includes(html, 'spPing', 'speed: ping stat');
    t.includes(html, 'spJitter', 'speed: jitter stat');
    t.includes(html, 'How this test works', 'speed: honest methodology');
    t.includes(read('sitemap.xml'), '<loc>https://databaseverse.com/speed</loc>', 'speed: sitemap');
    t.includes(read('scripts/generate-seo.mjs'), "'/speed'", 'speed: generator sitemap');
    t.includes(read('tools.html'), 'speed.html', 'tools links speed');
    t.includes(read('play.html'), 'speed.html', 'play links speed');
    t.includes(read('nav.html'), 'speed.html', 'nav links speed');
    const js = read('js/speed.js');
    t.includes(js, '__down', 'speed js download endpoint');
    t.includes(js, '__up', 'speed js upload endpoint');
    t.includes(js, 'speedTestCompleted', 'speed js completion event');
    t.includes(js, 'localStorage', 'speed history local only');
    t.ok(!js.includes('cf-meta-ip'), 'speed js never reads IP header');
    const dl = read('js/datalayer.js');
    t.includes(dl, "'speed.html'", 'datalayer MAP speed');
    t.includes(dl, 'speedDetails', 'datalayer speed events');
    const css = read('css/speed.css');
    t.includes(css, '#dv-speed', 'speed css scoped');
  });
}
