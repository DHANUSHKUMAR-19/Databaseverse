/**
 * js/flagship.js — flagship layer behaviour.
 * 1) Hero decision demo: workload chips → instant, honest recommendation.
 *    Deterministic curated data (same spirit as the Verse Guide): no fake AI,
 *    every pick names its trade-off and links to proof (compare / playground /
 *    database page). Static fallback for the default workload lives in HTML.
 * 2) Reveal-once for .flag-reveal (skipped under prefers-reduced-motion).
 */
'use strict';

export const DEMO_PICKS = {
  transactions: {
    label: 'Transactions',
    db: 'PostgreSQL',
    why: 'Orders, payments and accounts need ACID guarantees and joins you can trust. PostgreSQL is the consensus default: feature-rich open-source SQL, JSONB when you need flexibility, and hosted everywhere (Supabase, Neon, RDS).',
    trade: 'Higher memory baseline than MySQL, and you will add Redis later if hot reads need a cache.',
    links: [
      ['PostgreSQL deep dive', 'database/postgresql.html'],
      ['PostgreSQL vs MySQL', 'compare/postgresql-vs-mysql.html'],
      ['Run SQL live', 'playground.html'],
    ],
  },
  realtime: {
    label: 'Realtime chat',
    db: 'Firebase Firestore + Redis',
    why: 'Chat needs live sync, presence and offline support more than joins. Firestore streams updates to clients out of the box; Redis pub/sub covers presence, typing indicators and fan-out when you outgrow it.',
    trade: 'Firestore queries are limited and pricing is per-operation — model your access patterns before you commit.',
    links: [
      ['Firestore deep dive', 'database/firebase-firestore.html'],
      ['Best database for realtime chat', 'best-database-for/realtime-chat.html'],
      ['Try Redis commands', 'playground.html?engine=redis'],
    ],
  },
  'ai-search': {
    label: 'AI search',
    db: 'PostgreSQL + pgvector',
    why: 'For most RAG apps, vectors belong next to your source data: one database, one backup, joins between embeddings and rows. Reach for a dedicated vector store (Pinecone, Qdrant) when vector volume or latency demands it.',
    trade: 'At very large vector counts, a purpose-built ANN engine will beat pgvector on raw recall-per-millisecond.',
    links: [
      ['Pinecone vs Qdrant', 'compare/pinecone-vs-qdrant.html'],
      ['Best database for an AI / RAG app', 'best-database-for/ai-rag-app.html'],
      ['Build a RAG pipeline', 'ai.html#rag-builder'],
    ],
  },
  analytics: {
    label: 'Analytics',
    db: 'DuckDB',
    why: 'Dashboards and ad-hoc analysis are columnar work: scan millions of rows, aggregate fast, read Parquet/CSV directly. DuckDB does OLAP in-process with zero setup — and you can try it in this browser.',
    trade: 'OLAP only. Keep transactions in PostgreSQL and analyse a copy; do not run your app on DuckDB.',
    links: [
      ['DuckDB deep dive', 'database/duckdb.html'],
      ['DuckDB vs PostgreSQL', 'compare/duckdb-vs-postgresql.html'],
      ['Run analytics SQL', 'playground.html'],
    ],
  },
  cache: {
    label: 'Cache',
    db: 'Redis',
    why: 'Sessions, rate limits, leaderboards and hot reads want sub-millisecond answers. Redis gives you five data structures in RAM with persistence options — the default cache for a reason.',
    trade: 'Data must fit in RAM, so Redis complements your primary database; it rarely replaces it.',
    links: [
      ['Redis deep dive', 'database/redis.html'],
      ['Redis cheat sheet', 'cheatsheets/redis.html'],
      ['Try 60+ Redis commands', 'playground.html?engine=redis'],
    ],
  },
};

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderDemoPick(key) {
  const pick = DEMO_PICKS[key] || DEMO_PICKS.transactions;
  return `<p class="flag-demo-kicker">Start with</p>
    <p class="flag-demo-db">${esc(pick.db)}</p>
    <p class="flag-demo-why">${esc(pick.why)}</p>
    <p class="flag-demo-trade"><b>Trade-off:</b> ${esc(pick.trade)}</p>
    <p class="flag-demo-links">${pick.links.map(([t, h]) => `<a href="${esc(h)}">${esc(t)} →</a>`).join('')}</p>`;
}

export function initFlagship() {
  /* ── Hero demo ── */
  const chips = [...document.querySelectorAll('[data-demo-workload]')];
  const card = document.getElementById('flagDemoCard');
  if (chips.length && card) {
    const select = (chip, focus = false) => {
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
      card.innerHTML = renderDemoPick(chip.dataset.demoWorkload);
      if (focus) chip.focus();
    };
    chips.forEach((chip, i) => {
      chip.addEventListener('click', () => select(chip));
      chip.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = chips[(i + (e.key === 'ArrowRight' ? 1 : chips.length - 1)) % chips.length];
        select(next, true);
      });
    });
  }

  /* ── Reveal once ── */
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const targets = document.querySelectorAll('.flag-reveal');
  if (!targets.length) return;
  if (reduced || !('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('flag-in'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('flag-in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 });
  targets.forEach(el => { if (el.getClientRects().length) io.observe(el); else el.classList.add('flag-in'); });
  setTimeout(() => targets.forEach(el => el.classList.add('flag-in')), 2500); // never leave content hidden
}
