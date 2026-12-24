#!/usr/bin/env node
/**
 * update-verse.mjs — DatabaseVerse auto-update bot (no dependencies, Node 18+).
 *
 * Fetches fresh Jobs + Radar signals from public APIs intended for reuse,
 * normalizes/dedupes/expires, validates, and rewrites:
 *   js/jobs-data.js   (Careers & Jobs Hub)
 *   js/radar-data.js  (AI & Market Radar — curated entries preserved)
 *
 * Safety: never wipes good data. If every job source fails, exits non-zero
 * and writes nothing. Free-credit/token offers are NEVER invented or scraped:
 * curated radar entries (curated/evergreen) are preserved untouched for human
 * review; the bot only adds dated news signals with source links.
 *
 * Usage: node scripts/update-verse.mjs [--dry-run]
 */
import { writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRY = process.argv.includes('--dry-run');
const TODAY = new Date().toISOString().slice(0, 10);
const UA = { 'user-agent': 'DatabaseVerse-UpdateBot/1.0 (+https://databaseverse.com)' };

async function fetchJson(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function fetchText(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}
const clean = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const slug = s => clean(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const isUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch { return false; } };
const daysOld = d => (Date.now() - new Date(d).getTime()) / 864e5;

function jobCategory(title, tags = []) {
  const t = `${title} ${tags.join(' ')}`.toLowerCase();
  if (/\b(ai|ml|machine learning|llm|nlp|data scientist)\b/.test(t)) return 'AI/ML';
  if (/data engineer|analytics|etl|warehouse|spark|kafka/.test(t)) return 'Data';
  if (/database|postgres|mysql|sql|dba/.test(t)) return 'Database';
  if (/devops|sre|platform|infrastructure|cloud|kubernetes/.test(t)) return 'DevOps';
  if (/full.?stack|frontend|front-end|react|vue|angular/.test(t)) return 'Full-stack';
  return 'Backend';
}
function jobLevel(title) {
  const t = title.toLowerCase();
  if (/intern|junior|entry|graduate|associate/.test(t)) return 'Entry';
  if (/principal|staff|architect|lead|manager|head/.test(t)) return 'Senior+';
  if (/senior|sr\./.test(t)) return 'Senior';
  return 'Mid';
}
const RELEVANT = /engineer|developer|backend|full.?stack|data|ai|ml|devops|sre|platform|database|software|architect/i;

async function fetchJobs() {
  const out = []; const errors = [];
  // Remotive — public remote-jobs API (attribution: source shown on every card)
  for (const q of ['category=software-dev&limit=60', 'search=data%20engineer&limit=30', 'search=ai%20engineer&limit=30']) {
    try {
      const j = await fetchJson(`https://remotive.com/api/remote-jobs?${q}`);
      for (const job of j.jobs || []) {
        if (!RELEVANT.test(job.title)) continue;
        out.push({
          id: `remotive-${job.id}`, title: clean(job.title), company: clean(job.company_name),
          location: clean(job.candidate_required_location) || 'Remote', workType: 'Remote',
          level: jobLevel(job.title), category: jobCategory(job.title, job.tags),
          tags: (job.tags || []).slice(0, 6).map(clean).filter(Boolean),
          posted: String(job.publication_date || '').slice(0, 10),
          source: 'Remotive', applyUrl: job.url,
        });
      }
    } catch (e) { errors.push(`Remotive ${q}: ${e.message}`); }
  }
  // Arbeitnow — public job-board API
  try {
    const j = await fetchJson('https://www.arbeitnow.com/api/job-board-api');
    for (const job of j.data || []) {
      if (!job.remote || !RELEVANT.test(job.title)) continue;
      out.push({
        id: `arbeitnow-${slug(job.slug)}`, title: clean(job.title), company: clean(job.company_name),
        location: clean(job.location) || 'Remote', workType: 'Remote',
        level: jobLevel(job.title), category: jobCategory(job.title, job.tags || []),
        tags: (job.tags || []).slice(0, 6).map(clean).filter(Boolean),
        posted: new Date((job.created_at || 0) * 1000).toISOString().slice(0, 10),
        source: 'Arbeitnow', applyUrl: job.url,
      });
    }
  } catch (e) { errors.push(`Arbeitnow: ${e.message}`); }

  // Remote OK — public API; terms require link-back + source mention (done on cards)
  try {
    const j = await fetchJson('https://remoteok.com/api');
    for (const job of Array.isArray(j) ? j.slice(1) : []) {
      if (!RELEVANT.test(job.position || '')) continue;
      out.push({
        id: `remoteok-${job.id}`, title: clean(job.position), company: clean(job.company),
        location: clean(job.location) || 'Remote', workType: 'Remote',
        level: jobLevel(job.position), category: jobCategory(job.position, job.tags || []),
        tags: (job.tags || []).slice(0, 6).map(clean).filter(Boolean),
        posted: String(job.date || '').slice(0, 10),
        source: 'Remote OK', applyUrl: job.url,
      });
    }
  } catch (e) { errors.push(`Remote OK: ${e.message}`); }

  const seen = new Set();
  const jobs = out
    .filter(j => j.title && j.company && isUrl(j.applyUrl) && j.posted && daysOld(j.posted) <= 45 && daysOld(j.posted) >= -2)
    .filter(j => { const k = j.applyUrl; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => {
      const score = j => (/india|apac|worldwide|anywhere|asia/i.test(j.location) ? 2 : 0) + (daysOld(j.posted) < 7 ? 1 : 0);
      return score(b) - score(a) || b.posted.localeCompare(a.posted);
    })
    .slice(0, 36)
    .sort((a, b) => b.posted.localeCompare(a.posted));
  return { jobs, errors };
}

async function fetchRadarSignals() {
  const out = []; const errors = [];
  // Hacker News (Algolia) — community signal, always linked to primary source/HN
  try {
    const since = Math.floor(Date.now() / 1000) - 14 * 86400;
    const j = await fetchJson(`https://hn.algolia.com/api/v1/search?tags=story&query=${encodeURIComponent('AI agent OR LLM OR open source model')}&numericFilters=created_at_i>${since},points>25&hitsPerPage=30`);
    for (const h of j.hits || []) {
      const title = clean(h.title);
      if (!title || !/\b(ai|llm|agent|model|openai|anthropic|claude|gemini|rag)\b/i.test(title)) continue;
      const cat = /agent/i.test(title) ? 'Agents' : /open.source|open weights|github/i.test(title) ? 'Open source' : 'Models';
      out.push({
        id: `hn-${h.objectID}`, date: String(h.created_at || '').slice(0, 10), category: cat,
        signal: Math.min(5, 2 + Math.floor((h.points || 0) / 120)), curated: false,
        title, tags: ['hacker news', 'community signal'],
        summary: `Trending on Hacker News (${h.points || 0} points, ${h.num_comments || 0} comments). Read the primary source and verify claims before acting.`,
        source: { name: 'Hacker News discussion', url: `https://news.ycombinator.com/item?id=${h.objectID}` },
      });
      if (out.length >= 8) break;
    }
  } catch (e) { errors.push(`HN Algolia: ${e.message}`); }
  // arXiv cs.AI — primary research
  try {
    const xml = await fetchText('https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=5');
    for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
      const title = clean((m[1].match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
      const id = clean((m[1].match(/<id>([\s\S]*?)<\/id>/) || [])[1]);
      const published = clean((m[1].match(/<published>([\s\S]*?)<\/published>/) || [])[1]).slice(0, 10);
      if (!title || !isUrl(id)) continue;
      out.push({
        id: `arxiv-${slug(id.split('/abs/')[1] || title)}`, date: published || TODAY, category: 'Research',
        signal: 3, curated: false, title, tags: ['arxiv', 'cs.AI', 'paper'],
        summary: 'New arXiv cs.AI paper. Skim the abstract and method before believing benchmark claims.',
        source: { name: 'arXiv', url: id.replace(/^http:/, 'https:') },
      });
    }
  } catch (e) { errors.push(`arXiv: ${e.message}`); }
  return { signals: out.filter(e => e.title && isUrl(e.source.url)), errors };
}

async function loadExisting(rel) {
  const p = path.join(ROOT, rel);
  if (!existsSync(p)) return null;
  try { return await import(pathToFileURL(p).href + `?t=${Date.now()}`); } catch { return null; }
}

function jobsFile(jobs) {
  return `/**
 * js/jobs-data.js — Careers & Jobs Hub data.
 * AUTO-GENERATED by scripts/update-verse.mjs — do not hand-edit listings;
 * edit the script/sources instead. Sources: Remotive + Arbeitnow public APIs,
 * attributed on every card. Listings change fast: verify on the official posting.
 */
'use strict';

export const JOBS_META = ${JSON.stringify({
    lastUpdated: TODAY, fetchedAt: new Date().toISOString(),
    sources: ['Remotive (remotive.com/api)', 'Arbeitnow (arbeitnow.com/api)', 'Remote OK (remoteok.com/api — linked back per API terms)'],
    note: 'Listings change fast — verify details and apply on the official posting.',
  }, null, 2)};

export const JOB_CATEGORIES = ['Backend', 'Data', 'AI/ML', 'DevOps', 'Full-stack', 'Database'];

export const JOBS = ${JSON.stringify(jobs, null, 2)};
`;
}

function radarFile(meta, categories, entries) {
  return `/**
 * js/radar-data.js — AI & Market Radar data (single source of truth).
 * Curated/evergreen entries are human-reviewed and PRESERVED by the update
 * bot; bot-added signals carry curated:false and are refreshed daily.
 * HOW TO UPDATE MANUALLY: edit an entry, keep the official source URL, never
 * state a price/token amount you have not just read on that page, bump
 * lastUpdated and add an updateLog line. Or run: node scripts/update-verse.mjs
 */
'use strict';

export const RADAR_META = ${JSON.stringify(meta, null, 2)};

export const RADAR_CATEGORIES = ${JSON.stringify(categories)};

export const RADAR_ENTRIES = ${JSON.stringify(entries, null, 2)};
`;
}

async function main() {
  const [{ jobs, errors: jobErr }, { signals, errors: radarErr }] = await Promise.all([fetchJobs(), fetchRadarSignals()]);
  [...jobErr, ...radarErr].forEach(e => console.warn('WARN', e));
  if (!jobs.length) { console.error('ERROR: no jobs fetched from any source — leaving existing data untouched.'); process.exit(1); }

  const existingRadar = await loadExisting('js/radar-data.js');
  const curated = (existingRadar?.RADAR_ENTRIES || []).filter(e => e.curated !== false);
  const categories = existingRadar?.RADAR_CATEGORIES || ['Models', 'Agents', 'Tools', 'Free credits', 'Markets', 'Research', 'Open source'];
  const meta = existingRadar?.RADAR_META || { cadence: 'Reviewed weekly.', updateLog: [] };
  const seen = new Set(curated.map(e => e.id));
  const fresh = signals.filter(e => !seen.has(e.id) && daysOld(e.date) <= 30);
  const entries = [...fresh, ...curated];
  const newMeta = {
    ...meta, lastUpdated: TODAY,
    updateLog: [{ date: TODAY, note: `Auto-update bot: ${jobs.length} job listings refreshed; ${fresh.length} new radar signals added; ${curated.length} curated entries preserved.` },
      ...(meta.updateLog || []).filter(u => u.date !== TODAY)].slice(0, 12),
  };

  console.log(`Jobs: ${jobs.length} listings (${[...new Set(jobs.map(j => j.source))].join(', ')})`);
  console.log(`Radar: ${fresh.length} new signals + ${curated.length} curated preserved`);
  if (DRY) { console.log('Dry run — no files written.'); return; }
  await writeFile(path.join(ROOT, 'js/jobs-data.js'), jobsFile(jobs));
  await writeFile(path.join(ROOT, 'js/radar-data.js'), radarFile(newMeta, categories, entries));
  console.log('Wrote js/jobs-data.js and js/radar-data.js');

  // Internships: prune listings past their apply-by date (curated data in
  // data/internships.json — never invented here), then re-render the static
  // cards/structured data so expired roles disappear from the page and
  // search results. A failure here must not lose the jobs/radar refresh.
  try {
    const internPath = path.join(ROOT, 'data/internships.json');
    const data = JSON.parse(await readFile(internPath, 'utf8'));
    if (Array.isArray(data.listings)) {
      const open = data.listings.filter(l => !l.applyBy || l.applyBy >= TODAY);
      if (open.length !== data.listings.length) {
        await writeFile(internPath, JSON.stringify({ ...data, listings: open }, null, 2) + '\n');
        console.log(`Internships: pruned ${data.listings.length - open.length} expired, ${open.length} open remain`);
      } else {
        console.log(`Internships: ${open.length} open, none expired`);
      }
    }
    const { buildInternships } = await import(pathToFileURL(path.join(ROOT, 'scripts/build-internships.mjs')).href);
    const { count } = await buildInternships();
    console.log(`Internships: re-rendered ${count} listings + jobs structured data`);
  } catch (e) {
    console.warn('WARN internships refresh skipped:', e.message);
  }
}

main().catch(e => { console.error('ERROR', e.message, '— existing data untouched.'); process.exit(1); });
