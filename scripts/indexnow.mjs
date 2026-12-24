#!/usr/bin/env node
/** Submit sitemap URLs to IndexNow (Bing/Yandex/DuckDuckGo family). Run after deploy. */
import { readFileSync, readdirSync } from 'node:fs';
const keyFile = readdirSync(new URL('..', import.meta.url)).find(f => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) { console.error('No IndexNow key file at repo root'); process.exit(1); }
const key = keyFile.replace('.txt', '');
const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const body = { host: 'databaseverse.com', key, keyLocation: `https://databaseverse.com/${keyFile}`, urlList };
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body),
});
console.log(`IndexNow: HTTP ${res.status} for ${urlList.length} URLs`);
console.log(await res.text());
