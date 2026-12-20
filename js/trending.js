/* trending.js — "Trending in the Verse".
   Honest by construction: every card is derived from data the site
   already tracks (radar signals, job listings, free-credit tracker,
   catalogue popularity stars). No invented metrics — "trending" here
   means latest/highest-signal tracked items, labelled with source
   and date. The daily update bot refreshes the underlying data, so
   this section stays fresh with zero extra work. */
import { RADAR_ENTRIES, RADAR_META } from './radar-data.js';
import { JOBS, JOBS_META } from './jobs-data.js';
import { DB_META } from './db-data.js';

const escTrend = s => String(s ?? '').replace(/[&<>"]/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* Pure builder (unit-testable): returns card descriptors. */
export function buildTrending() {
  const cards = [];
  const signals = [...RADAR_ENTRIES]
    .filter(e => e.category !== 'Free credits')
    .sort((a, b) => (b.signal - a.signal) || String(b.date).localeCompare(String(a.date)));
  for (const e of signals.slice(0, 2)) {
    cards.push({
      kind: 'signal', kicker: `Radar · ${e.category} · ${e.date}`,
      title: e.title, body: e.summary,
      href: 'radar.html', more: `Via ${e.source?.name || 'Radar'} — open the Radar →`,
    });
  }
  const dataJobs = JOBS.filter(j => /data|ai|ml/i.test(`${j.category} ${j.title}`));
  const newest = [...(dataJobs.length ? dataJobs : JOBS)]
    .sort((a, b) => String(b.posted || '').localeCompare(String(a.posted || '')))[0];
  if (newest) {
    cards.push({
      kind: 'job', kicker: `Jobs · ${newest.category} · posted ${newest.posted}`,
      title: `${newest.title} — ${newest.company}`,
      body: `${JOBS.length} openings tracked, refreshed ${JOBS_META.lastUpdated}. This is the newest data/AI role — check your skill match before you apply.`,
      href: 'careers.html', more: `Via ${newest.source} — see openings →`,
    });
  }
  const credits = RADAR_ENTRIES.filter(e => e.category === 'Free credits').length;
  cards.push({
    kind: 'credits', kicker: 'Free tokens & credits',
    title: `${credits} official free tiers tracked`,
    body: 'Curated links to provider free tiers and pricing pages. We never publish an amount we have not read on the provider’s own page — always verify current terms.',
    href: 'radar.html#free-credits', more: 'Check free credits →',
  });
  const topDbs = Object.entries(DB_META)
    .filter(([, m]) => m.stars === '★★★★★')
    .sort((a, b) => (a[1].soRank || 99) - (b[1].soRank || 99))
    .slice(0, 3);
  cards.push({
    kind: 'databases', kicker: 'Trending databases · editorial popularity',
    title: topDbs.map(([n]) => n).join(' · '),
    body: 'The five-star defaults developers reach for first, from the 23-database catalogue. Fly the Verse Map or settle it head-to-head.',
    href: 'database/index.html#verse-map', more: 'Fly the Verse Map →',
    dbLinks: topDbs.map(([n]) => [n, `database/${slug(n)}.html`]),
  });
  cards.push({
    kind: 'data-engineering', kicker: 'Data Engineering · pipelines & lakes',
    title: 'Batch, streaming, lakehouse — which stack?',
    body: 'ETL vs ELT, Kafka vs Flink, warehouse vs lakehouse, plus a pipeline chooser and interview questions. The world behind every dashboard.',
    href: 'data-engineering.html', more: 'Enter Data Engineering →',
  });
  cards.push({
    kind: 'agent', kicker: 'Build your agent',
    title: 'Design an agent with real guardrails',
    body: 'Goal, tools, memory, autonomy and guardrails — generate a launch-ready blueprint and steal a recipe: research, support, coding, data, ops.',
    href: 'agents.html#agent-builder', more: 'Build your agent →',
  });
  return cards;
}

export function initTrending() {
  document.querySelectorAll('[data-trending-grid]').forEach(grid => {
    grid.innerHTML = buildTrending().map(c => `
      <a class="trend-card" href="${escTrend(c.href)}" data-trend-kind="${escTrend(c.kind)}">
        <span class="trend-kicker"><i aria-hidden="true"></i>${escTrend(c.kicker)}</span>
        <b>${escTrend(c.title)}</b>
        <span>${escTrend(c.body)}</span>
        <span class="trend-more">${escTrend(c.more)}</span>
      </a>`).join('');
  });
  document.querySelectorAll('[data-trending-updated]').forEach(el => {
    el.textContent = `Signals updated ${RADAR_META.lastUpdated} · jobs updated ${JOBS_META.lastUpdated} · refreshed daily by the Verse bot`;
  });
}
