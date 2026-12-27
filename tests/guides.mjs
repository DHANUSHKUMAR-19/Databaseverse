import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
export async function guidesSuite(t) {
  await t.section('guides', async () => {
    const slugs = ['index','internships-jan-feb-2027-bengaluru','internships-jan-feb-2027-chennai-remote','data-engineering-internship-roadmap','apply-internships-safely-no-fee','sql-vs-nosql-2027'];
    const sm = read('sitemap.xml');
    for (const s of slugs) {
      const html = read(`guides/${s}.html`);
      t.includes(html, 'dv-flash', `guides/${s}: flash bar`);
      t.includes(html, 'data-dv-theme="nebula"', `guides/${s}: Nebula default`);
      t.includes(html, 'adobedtm.com', `guides/${s}: Adobe Tags`);
      t.includes(html, 'FAQPage', `guides/${s}: FAQ schema`);
      t.includes(html, '../internships.html', `guides/${s}: links internships`);
      const url = 'https://databaseverse.com/guides' + (s === 'index' ? '/' : '/' + s);
      t.includes(html, `rel="canonical" href="${url}"`, `guides/${s}: canonical`);
      t.includes(sm, `<loc>${url}</loc>`, `guides/${s}: in sitemap`);
    }
    t.includes(read('index.html'), 'guides/index.html', 'home links guides');
    t.includes(read('play.html'), 'data-verse-lab="database-city"', 'play hub lab structure');
    t.includes(read('game.html'), 'whatsapp-btn', 'game whatsapp share');
    t.includes(read('internships.html'), 'guides/index.html', 'internships links guides');
    t.includes(read('careers.html'), 'guides/index.html', 'careers links guides');
    t.includes(read('guides/apply-internships-safely-no-fee.html'), 'never pay', 'safety guide no-fee');
  });
}
