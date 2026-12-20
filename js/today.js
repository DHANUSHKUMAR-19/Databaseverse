/* today.js — "Today in the Verse" strip: latest radar signals, jobs, credits.
   Reads the same data files the update bot maintains; invents nothing. */
import { RADAR_ENTRIES, RADAR_META } from './radar-data.js';
import { JOBS, JOBS_META } from './jobs-data.js';

const escT = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initToday() {
  const grid = document.getElementById('todayGrid');
  if (!grid) return;
  const signals = [...RADAR_ENTRIES]
    .filter(e => e.category !== 'Free credits')
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 2);
  const credits = RADAR_ENTRIES.filter(e => e.category === 'Free credits').length;
  const newestJob = [...JOBS].sort((a, b) =>
    String(b.posted || '').localeCompare(String(a.posted || '')))[0];

  const cards = signals.map(e => `
    <a class="today-card glass" href="radar.html">
      <span class="today-kicker">${escT(e.category)} · ${escT(e.date)}</span>
      <b>${escT(e.title)}</b>
      <span>${escT(e.summary)}</span>
      <span class="today-more">Open the Radar →</span>
    </a>`);
  cards.push(`
    <a class="today-card glass today-jobs" href="careers.html">
      <span class="today-kicker">Careers · updated ${escT(JOBS_META.lastUpdated)}</span>
      <b>${JOBS.length} fresh openings</b>
      <span>${newestJob ? `Newest: ${escT(newestJob.title)} at ${escT(newestJob.company)}.` : 'Backend, data, AI and DevOps roles.'}</span>
      <span class="today-more">See openings →</span>
    </a>`);
  cards.push(`
    <a class="today-card glass today-credits" href="radar.html#free-credits">
      <span class="today-kicker">Free tokens &amp; credits</span>
      <b>${credits} official free tiers tracked</b>
      <span>Curated links to provider free tiers — always verify current terms.</span>
      <span class="today-more">Check free credits →</span>
    </a>`);
  grid.innerHTML = cards.join('');
  const upd = document.getElementById('todayUpdated');
  if (upd) upd.textContent = `Radar updated ${RADAR_META.lastUpdated} · auto-refreshed daily`;
}
