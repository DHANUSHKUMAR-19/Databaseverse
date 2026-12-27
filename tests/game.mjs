import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
export async function gameSuite(t) {
  await t.section('game', async () => {
    const html = read('game.html');
    t.includes(html, 'Pick the', 'game: title/hero present');
    t.includes(html, 'rel="canonical" href="https://databaseverse.com/game"', 'game: canonical');
    t.includes(html, 'dv-flash', 'game: flash bar');
    t.includes(html, 'data-dv-theme="nebula"', 'game: Nebula default');
    t.includes(html, 'adobedtm.com', 'game: Adobe Tags');
    t.includes(html, 'css/game.css', 'game: scoped css');
    t.includes(html, 'js/game.js', 'game: game js');
    t.includes(html, 'VideoGame', 'game: schema');
    t.includes(html, 'data-nav="play"', 'game: Play nav');
    t.includes(read('sitemap.xml'), '<loc>https://databaseverse.com/game</loc>', 'game: in sitemap');
    t.includes(read('index.html'), 'href="game.html"', 'home promotes game');
    t.includes(read('internships.html'), 'href="game.html"', 'internships links game');
    t.includes(read('guides/index.html'), 'href="../game.html"', 'guides links game');
    t.includes(read('nav.html'), 'data-nav="play"', 'nav template has Play');
    t.includes(read('scripts/generate-seo.mjs'), 'data-nav="play"', 'generator shell has Play');
    const js = read('js/game.js');
    t.includes(js, 'gameStarted', 'game js dispatches gameStarted');
    t.includes(js, 'gameCompleted', 'game js dispatches gameCompleted');
    t.includes(js, 'localStorage', 'leaderboard local only');
    const dl = read('js/datalayer.js');
    t.includes(dl, "'game.html'", 'datalayer MAP has game');
    t.includes(dl, 'gameDetails', 'datalayer game events');
    const css = read('css/game.css');
    t.includes(css, '#dv-game', 'game css scoped');
    t.ok(!/(^|\n)body\{/.test(css), 'game css does not restyle body');
    // 24 scenarios present in game data
    const q = (js.match(/\{ l:[123],/g) || []).length;
    t.ok(q >= 24, 'game has 24 scenarios', `${q} found`);
  });
}
