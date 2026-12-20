/**
 * js/universe.js — The Developer Verse expansion.
 * Databases remain the core galaxy; these are the worlds around it:
 * new developer worlds, Architecture Builder, CAP + B-tree concept
 * labs, learning paths, and extra daily challenges.
 * Vanilla, progressive enhancement: static text in index.html is
 * replaced/enhanced only when this module runs.
 */
'use strict';
import { DB_META } from './db-data.js';
import { copyText, showToast, updateUrlParams, getUrlParam, shareLink } from './nav.js';
import { builderAdvice, renderAdvice, applyAdviceFix } from './intelligence.js';

function uniEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const uniReduced = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ════════════════════════════════════════════════════════════
   THE WORLDS
   ════════════════════════════════════════════════════════════ */
export const UNI_WORLDS = [
  {
    id: 'system-design', icon: '◈', color: '#f59e0b', name: 'System Design',
    tag: 'Architect at scale',
    desc: 'How big systems actually fit together — load balancers, sharding, replication, and the trade-offs interviews love to probe.',
    concepts: ['Load balancing', 'Sharding', 'Replication', 'CAP theorem', 'Consistent hashing', 'Rate limiting'],
    challenge: 'Design a URL shortener for 100M links a day. Where does the bottleneck appear first?',
    answer: 'Reads dominate (~100:1), so cache hot redirects in Redis, shard the key-value store by short-code hash, and generate codes with a counter + base62 instead of random retries. The write path is rarely the problem — the hot-key read path is.',
    href: 'architecture.html', cta: 'Try the Architecture Builder',
  },
  {
    id: 'apis-backend', icon: '⬡', color: '#2dd4bf', name: 'APIs & Backend',
    tag: 'The engine room',
    desc: 'REST, GraphQL, auth, idempotency and the unglamorous details that decide whether your API survives real users.',
    concepts: ['REST vs GraphQL', 'JWT & sessions', 'Idempotency keys', 'Pagination', 'Webhooks', 'Versioning'],
    challenge: 'A payment POST times out. The client retries. How do you avoid charging twice?',
    answer: 'Idempotency keys: the client sends a unique key per intended charge; the server stores key → result and replays the stored response on retry instead of re-executing. Same key, same outcome, exactly once.',
    href: 'tools.html?tool=connstr', cta: 'Build a connection string',
  },
  {
    id: 'caching-queues', icon: '◉', color: '#f87171', name: 'Caching & Queues',
    tag: 'Speed + decoupling',
    desc: 'Redis patterns, cache invalidation (one of the two hard problems), and queues that turn spikes into smooth work.',
    concepts: ['Cache-aside', 'TTL & eviction', 'Pub/Sub', 'Kafka vs RabbitMQ', 'Backpressure', 'Dead-letter queues'],
    challenge: 'Your cache hit rate is 99% — so why is the database still melting every hour?',
    answer: 'Probably a cache stampede: a hot key expires and thousands of requests rebuild it simultaneously. Fix with request coalescing / a short lock, stale-while-revalidate, or jittered TTLs so keys don’t expire in sync.',
    href: 'playground.html?engine=redis', cta: 'Play with Redis live',
  },
  {
    id: 'ai-vector', icon: '✦', color: '#60a5fa', name: 'AI & Vector Search',
    tag: 'Build with LLMs',
    desc: 'Embeddings, RAG pipelines, chunking and retrieval quality — the data layer behind every serious AI product.',
    concepts: ['Embeddings', 'RAG pipelines', 'Chunking', 'HNSW indexes', 'Hybrid search', 'Re-ranking'],
    challenge: 'Your RAG chatbot answers confidently but wrong. Retrieval or generation — which do you debug first?',
    answer: 'Retrieval, almost always. Log the top-k chunks for failing questions: if the right chunk isn’t retrieved, no prompt will save you. Check chunk size/overlap, embedding model fit, and add hybrid keyword+vector search with a re-ranker.',
    href: 'database/index.html#verse-map', cta: 'Meet the Vector system',
  },
  {
    id: 'data-engineering', icon: '⬢', color: '#a78bfa', name: 'Data Engineering',
    tag: 'Pipelines & lakes',
    desc: 'ETL/ELT, streaming, lakehouses and the plumbing that turns raw events into decisions.',
    concepts: ['ETL vs ELT', 'Kafka streams', 'Parquet & lakehouses', 'dbt models', 'Data quality', 'Exactly-once'],
    challenge: 'A pipeline re-runs yesterday’s batch and revenue doubles in the dashboard. What went wrong?',
    answer: 'The load wasn’t idempotent. Use merge/upsert on a natural key (or delete-then-insert per partition) so reprocessing the same window produces the same result — pipelines must be safe to replay.',
    href: 'data-engineering.html', cta: 'Enter Data Engineering',
  },
  {
    id: 'devops-cloud', icon: '☁', color: '#38bdf8', name: 'DevOps & Cloud',
    tag: 'Ship & scale',
    desc: 'Containers, CI/CD, observability and cost control — everything between “works on my machine” and production.',
    concepts: ['Docker & Kubernetes', 'CI/CD', 'Observability', 'Blue-green deploys', 'IaC', 'FinOps'],
    challenge: 'Deploys take 40 minutes and everyone’s afraid to ship on Fridays. First move?',
    answer: 'Shrink the blast radius and the feedback loop: smaller, more frequent deploys behind feature flags with automated rollback on error-rate alerts. Fear comes from big batches, not from Fridays.',
    href: 'tools.html', cta: 'Open developer tools',
  },
  {
    id: 'interview-arena', icon: '⚔', color: '#f472b6', name: 'Interview Arena',
    tag: 'Get the offer',
    desc: 'SQL drills, system-design frameworks and the database questions that separate senior answers from junior ones.',
    concepts: ['SQL window functions', 'Index deep-dives', 'Design frameworks', 'Trade-off talk', 'Estimation', 'Behavioural stories'],
    challenge: '“When would you NOT add an index?” — the question behind the question.',
    answer: 'When writes dominate, the table is small, selectivity is low (e.g. a boolean), or the column is rarely filtered. Every index taxes inserts/updates and storage; a good answer names the cost, not just the benefit.',
    href: 'learn.html?tab=interview', cta: 'Enter the scored quiz',
  },
];

export const UNI_PATHS = [
  {
    id: 'backend', name: 'Backend Engineer', color: '#2dd4bf',
    blurb: 'From first API to systems that survive traffic spikes.',
    steps: [
      ['SQL fluency', 'Joins, indexes, transactions — run them live.', 'playground.html'],
      ['Pick your database', 'Compare PostgreSQL, MySQL and MongoDB head-to-head.', 'database/index.html#comparator'],
      ['API design', 'REST, auth, pagination, idempotency, versioning.', 'worlds.html'],
      ['Caching with Redis', 'Cache-aside, TTLs, sessions, rate limiting.', 'playground.html?engine=redis'],
      ['Queues & async work', 'Background jobs, retries, dead-letter queues.', 'worlds.html'],
      ['System design basics', 'Load balancing, sharding, replication, CAP.', 'architecture.html#concept-labs'],
      ['Interview drill', 'Scored database + backend questions.', 'learn.html?tab=interview'],
    ],
  },
  {
    id: 'data', name: 'Data Engineer', color: '#a78bfa',
    blurb: 'Pipelines, streaming and analytics at serious scale.',
    steps: [
      ['Analytical SQL', 'Window functions, CTEs, aggregation patterns.', 'playground.html'],
      ['Columnar thinking', 'Why DuckDB/Parquet crush row stores for analytics.', 'database/index.html#databases'],
      ['ETL vs ELT', 'Where transformation should live, and why.', 'data-engineering.html#etl-elt'],
      ['Streaming ingestion', 'Kafka, exactly-once, late-arriving data.', 'data-engineering.html#streaming'],
      ['Time-series data', 'InfluxDB vs TimescaleDB for metrics at scale.', 'database/index.html#comparator'],
      ['Data quality', 'Idempotent loads, contracts, freshness checks.', 'learn.html?tab=glossary'],
      ['Migration playbooks', 'Move systems without downtime or data loss.', 'learn.html?tab=migrations'],
    ],
  },
  {
    id: 'ai', name: 'AI Engineer', color: '#60a5fa',
    blurb: 'The data layer behind products people call “AI”.',
    steps: [
      ['Embeddings 101', 'What vectors are and why distance means meaning.', 'learn.html?tab=glossary'],
      ['Vector databases', 'Pinecone vs Weaviate vs Qdrant, compared.', 'database/index.html#comparator'],
      ['RAG architecture', 'Chunk → embed → retrieve → re-rank → generate.', 'architecture.html'],
      ['Hybrid search', 'BM25 + vectors beats either alone.', 'worlds.html'],
      ['Evaluation', 'Measure retrieval quality before prompt-tweaking.', 'worlds.html'],
      ['Cost & latency', 'Caching, smaller models, batching, streaming.', 'worlds.html'],
      ['Ship it', 'Guardrails, observability, feedback loops.', 'tools.html'],
    ],
  },
  {
    id: 'interview', name: 'System Design Interview', color: '#f472b6',
    blurb: 'A repeatable framework for the hardest 45 minutes.',
    steps: [
      ['The framework', 'Requirements → estimates → API → data → scale.', 'worlds.html'],
      ['Estimation drills', 'QPS, storage, bandwidth — back-of-envelope fast.', 'learn.html?tab=interview'],
      ['Database choice', 'Justify SQL vs NoSQL with access patterns.', 'database/index.html#quiz'],
      ['CAP & consistency', 'Drag the triangle, feel the trade-off.', 'architecture.html#concept-labs'],
      ['Caching & queues', 'Where they sit in every great answer.', 'playground.html?engine=redis'],
      ['Architecture reps', 'Build stacks for chat, video, fintech, AI.', 'architecture.html'],
      ['Mock quiz', 'Scored questions under mild pressure.', 'learn.html?tab=interview'],
    ],
  },
];

/* Extra daily challenges beyond databases (rotated into Daily Mission) */
export const UNI_DAILY = [
  { kind: 'System design', q: 'Your API is read-heavy and global. Name two layers you add before touching the database.',
    a: 'A CDN/edge cache for static and cacheable responses, and a Redis cache-aside layer for hot reads — plus read replicas near users. Most “database problems” are actually missing-cache problems.', href: 'worlds.html' },
  { kind: 'API design', q: 'Why is offset pagination (LIMIT 20 OFFSET 10000) slow, and what replaces it?',
    a: 'The database still scans and discards 10,000 rows. Cursor (keyset) pagination seeks directly: WHERE id > last_seen ORDER BY id LIMIT 20 — constant time at any depth, and stable under inserts.', href: 'playground.html' },
  { kind: 'Caching', q: 'What is a cache stampede and one way to prevent it?',
    a: 'A hot key expires and thousands of concurrent requests all miss and rebuild it at once, crushing the origin. Prevent with request coalescing (one rebuild, others wait/serve stale), locks, or jittered TTLs.', href: 'playground.html?engine=redis' },
  { kind: 'AI engineering', q: 'In RAG, why chunk documents instead of embedding whole pages?',
    a: 'Embeddings average meaning over the text — whole pages blur topics together and exceed context limits. Smaller overlapping chunks retrieve precisely; you can still expand context around the winning chunk.', href: 'worlds.html' },
  { kind: 'Queues', q: 'At-least-once delivery is the queue default. What must your consumer therefore be?',
    a: 'Idempotent. Assume every message may arrive twice: dedupe on a message/business key, make writes upserts, and design side effects to be safely repeatable.', href: 'worlds.html' },
  { kind: 'SQL', q: 'A query filters on (user_id, created_at) and sorts by created_at. What index serves it best?',
    a: 'A composite index on (user_id, created_at): equality column first, then the range/sort column — the index returns rows already in order, no extra sort step.', href: 'tools.html?tool=indexadv' },
  { kind: 'DevOps', q: 'What makes a deploy “safe” enough to do on a Friday?',
    a: 'Small batches, feature flags, automated health checks with instant rollback, and observability that proves the new version is healthy. Safety is a property of the pipeline, not the calendar.', href: 'worlds.html' },
  { kind: 'Data engineering', q: 'Why do lakehouses store data in Parquet instead of CSV or JSON?',
    a: 'Columnar storage + compression + predicate pushdown: queries read only needed columns and skip row groups via statistics — often 10–100× less I/O than row formats.', href: 'database/index.html#databases' },
];

/* Search index entries for Cmd+K */
export const UNI_INDEX = [
  ...UNI_WORLDS.map(w => ({
    group: 'Developer Verse', title: w.name, sub: `${w.tag} — ${w.desc}`,
    hay: `${w.name} ${w.tag} ${w.desc} ${w.concepts.join(' ')}`.toLowerCase(),
    href: w.href.startsWith('#') ? `index.html${w.href}` : w.href,
  })),
  ...UNI_PATHS.map(p => ({
    group: 'Learning paths', title: `${p.name} path`, sub: p.blurb,
    hay: `${p.name} roadmap path ${p.blurb} ${p.steps.map(s => s[0]).join(' ')}`.toLowerCase(),
    href: 'worlds.html#learning-paths',
  })),
  { group: 'Developer Verse', title: 'Architecture Builder', sub: 'Design a stack for chat, e-commerce, AI, video or fintech',
    hay: 'architecture builder system design stack diagram scale cache queue', href: 'architecture.html' },
  { group: 'Developer Verse', title: 'CAP Triangle Explorer', sub: 'Consistency vs availability, felt with your cursor',
    hay: 'cap theorem consistency availability partition tolerance explorer', href: 'architecture.html#concept-labs' },
  { group: 'Developer Verse', title: 'B-tree Index Visualizer', sub: 'See why indexes make searches logarithmic',
    hay: 'b-tree index visualizer search insert logarithmic', href: 'architecture.html#concept-labs' },
];

/* ════════════════════════════════════════════════════════════
   WORLDS GRID
   ════════════════════════════════════════════════════════════ */
function uniInitWorlds() {
  const host = document.getElementById('worldsGrid');
  if (!host) return;
  host.innerHTML = UNI_WORLDS.map((w, i) => `
    <article class="world-card" style="--wc:${w.color};--wd:${(i % 4) * 0.08}s">
      <div class="world-orb" aria-hidden="true"><span>${w.icon}</span></div>
      <div class="world-tag">${uniEsc(w.tag)}</div>
      <h3 class="world-name">${uniEsc(w.name)}</h3>
      <p class="world-desc">${uniEsc(w.desc)}</p>
      <ul class="world-concepts">${w.concepts.map(c => `<li>${uniEsc(c)}</li>`).join('')}</ul>
      <div class="world-challenge">
        <button type="button" class="world-challenge-btn" aria-expanded="false">
          <span>Mini challenge</span><span class="world-challenge-plus" aria-hidden="true">+</span>
        </button>
        <div class="world-challenge-body" hidden>
          <p class="world-q">${uniEsc(w.challenge)}</p>
          <p class="world-a">${uniEsc(w.answer)}</p>
        </div>
      </div>
      <a class="world-cta" href="${uniEsc(w.href)}">${uniEsc(w.cta)} <span aria-hidden="true">→</span></a>
    </article>`).join('');
  host.querySelectorAll('.world-challenge-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const body = btn.nextElementSibling;
      const open = body.hidden;
      body.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.closest('.world-card').classList.toggle('world-open', open);
    });
  });
}

/* ════════════════════════════════════════════════════════════
   ARCHITECTURE BUILDER
   ════════════════════════════════════════════════════════════ */
const UNI_APPS = {
  chat:      { label: 'Chat app',        primary: 'Apache Cassandra', alt: 'Firebase Firestore', cache: 'Redis', queue: 'Kafka',
               why: 'Messages are append-only, time-ordered and write-heavy — a wide-column store partitions by conversation and scales linearly, while Redis carries presence, typing indicators and hot recent history.' },
  ecommerce: { label: 'E-commerce',      primary: 'PostgreSQL', alt: 'MySQL', cache: 'Redis', queue: 'RabbitMQ',
               why: 'Orders and payments demand ACID transactions and joins across products, inventory and users — relational is non-negotiable for the money path; Redis absorbs catalogue reads and sessions.' },
  ai:        { label: 'AI chatbot (RAG)', primary: 'PostgreSQL', alt: 'Qdrant', cache: 'Redis', queue: 'Kafka',
               why: 'You need two stores: a relational source of truth for users/documents, and a vector index for semantic retrieval. Start with Postgres + pgvector, split to a dedicated vector DB when retrieval outgrows it.' },
  video:     { label: 'Video platform',  primary: 'Amazon DynamoDB', alt: 'Apache Cassandra', cache: 'Redis', queue: 'Kafka',
               why: 'Metadata and view events are key-value shaped and astronomically read-heavy; the video bytes live in object storage behind a CDN, never in the database. Queues drive transcoding pipelines.' },
  fintech:   { label: 'Fintech / ledger', primary: 'CockroachDB', alt: 'PostgreSQL', cache: 'Redis', queue: 'Kafka',
               why: 'A ledger can never lose or double-apply a transaction. Distributed ACID (or rock-solid single-region Postgres first) plus an append-only event log gives auditability and exactly-once money movement.' },
};
const UNI_SCALES = {
  startup: { label: 'Startup · <10k users', edge: 'Single region', services: 'Modular monolith', note: 'Keep it boring: one deployable, one database, managed everything. Speed of iteration beats theoretical scale.' },
  growth:  { label: 'Growth · 10k–1M users', edge: 'CDN + regional cache', services: 'Services split by domain', note: 'Add read replicas and a cache before sharding anything; extract only the hot paths into services.' },
  global:  { label: 'Global · 1M+ users', edge: 'Multi-region edge', services: 'Microservices + event bus', note: 'Data gravity rules: replicate reads to users, partition writes by key, and design every flow for partial failure.' },
};
const UNI_PRIORITIES = {
  speed:       { label: 'Raw speed', note: 'Cache aggressively (CDN → Redis → in-process), denormalize read models, and keep the hot path off the primary database.' },
  consistency: { label: 'Strong consistency', note: 'Favour CP choices and synchronous replication on the money/critical path; accept higher write latency as the price of correctness.' },
  cost:        { label: 'Lowest cost', note: 'Managed/serverless tiers, aggressive TTLs, object storage for cold data, and one multi-purpose database before adding specialists.' },
  realtime:    { label: 'Real-time everything', note: 'WebSockets/SSE fan-out via pub/sub, stream processing on the event bus, and presence/ephemeral state in Redis — not the primary store.' },
};

function uniArchResult(app, scale, priority) {
  const a = UNI_APPS[app], s = UNI_SCALES[scale], p = UNI_PRIORITIES[priority];
  let primary = a.primary, alt = a.alt;
  if (priority === 'consistency' && (app === 'chat' || app === 'video')) { primary = 'PostgreSQL'; alt = a.primary; }
  if (priority === 'cost' && scale === 'startup') { primary = app === 'ai' ? 'PostgreSQL' : primary; }
  if (scale === 'global' && app === 'ecommerce' && priority !== 'cost') { primary = 'CockroachDB'; alt = 'PostgreSQL'; }
  const nodes = [
    ['Client', 'Web · iOS · Android'],
    ['Edge', s.edge],
    ['API', 'Gateway · auth · rate limits'],
    ['Services', s.services],
    ['Cache', `${a.cache} · hot reads`],
    ['Queue', `${a.queue} · async work`],
    ['Primary DB', primary],
    ['Companion', alt],
  ];
  const rationale = [a.why, s.note, p.note];
  if (DB_META[primary]) rationale.push(`${primary}: ${DB_META[primary].pros}. Watch out: ${DB_META[primary].cons}.`);
  return { a, s, p, primary, alt, nodes, rationale };
}

function uniInitArchBuilder() {
  const host = document.getElementById('archBuilder');
  if (!host) return;
  const state = { app: 'chat', scale: 'growth', priority: 'realtime' };
  const saved = (getUrlParam('arch') || '').split('-');
  if (UNI_APPS[saved[0]]) state.app = saved[0];
  if (UNI_SCALES[saved[1]]) state.scale = saved[1];
  if (UNI_PRIORITIES[saved[2]]) state.priority = saved[2];

  const group = (key, options) => `
    <div class="arch-group" role="group" aria-label="${key}">
      <span class="arch-group-label">${key}</span>
      <div class="arch-options">
        ${Object.entries(options).map(([v, o]) =>
          `<button type="button" class="arch-opt" data-arch-key="${key}" data-arch-val="${v}"
             aria-pressed="${state[key] === v}">${uniEsc(o.label)}</button>`).join('')}
      </div>
    </div>`;

  host.innerHTML = `
    <div class="arch-controls">
      ${group('app', UNI_APPS)}${group('scale', UNI_SCALES)}${group('priority', UNI_PRIORITIES)}
    </div>
    <div class="arch-stage" id="archStage" aria-live="polite"></div>`;

  const stage = host.querySelector('#archStage');
  function render(animate = true) {
    const r = uniArchResult(state.app, state.scale, state.priority);
    host.querySelectorAll('.arch-opt').forEach(b => {
      const on = state[b.dataset.archKey] === b.dataset.archVal;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    stage.innerHTML = `
      <div class="arch-diagram" role="img" aria-label="Recommended architecture: ${r.nodes.map(n => `${n[0]} ${n[1]}`).join(', ')}">
        ${r.nodes.map((n, i) => `
          ${i ? '<span class="arch-flow" aria-hidden="true"><i></i></span>' : ''}
          <div class="arch-node${i >= 6 ? ' arch-node-db' : ''}" style="--ad:${(i * 0.09).toFixed(2)}s">
            <span class="arch-node-kind">${uniEsc(n[0])}</span>
            <span class="arch-node-name">${uniEsc(n[1])}</span>
          </div>`).join('')}
      </div>
      <div class="arch-verdict">
        <h3>${uniEsc(r.a.label)} at ${uniEsc(r.s.label.split('·')[0].trim().toLowerCase())} scale, optimised for ${uniEsc(r.p.label.toLowerCase())}</h3>
        ${r.rationale.map(t => `<p>${uniEsc(t)}</p>`).join('')}
        <div class="arch-actions">
          <button type="button" class="btn btn-md btn-amber" id="archShare">Share this architecture</button>
          <button type="button" class="btn btn-md btn-ghost" id="archCopy">Copy stack summary</button>
          <a class="btn btn-md btn-ghost" href="database/index.html?a=${encodeURIComponent(r.primary)}&b=${encodeURIComponent(r.alt)}#comparator">Compare ${uniEsc(r.primary)} vs ${uniEsc(r.alt)}</a>
        </div>
        <div id="archAdvice"></div>
      </div>`;
    renderAdvice(stage.querySelector('#archAdvice'),
      builderAdvice('arch', state),
      fix => applyAdviceFix(host, fix));
    if (animate && !uniReduced()) {
      stage.classList.remove('arch-in'); void stage.offsetWidth; stage.classList.add('arch-in');
    }
    updateUrlParams({ arch: `${state.app}-${state.scale}-${state.priority}` });
    stage.querySelector('#archShare')?.addEventListener('click', () =>
      shareLink('My DatabaseVerse architecture', `${r.a.label} · ${r.s.label} · ${r.p.label} → ${r.primary} + ${r.alt}`));
    stage.querySelector('#archCopy')?.addEventListener('click', e => {
      const text = `Architecture: ${r.a.label} (${r.s.label}, ${r.p.label})\n` +
        r.nodes.map(n => `${n[0]}: ${n[1]}`).join('\n') + `\n\n${r.rationale.join('\n')}`;
      copyText(text, e.currentTarget);
    });
  }
  host.querySelectorAll('.arch-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      state[btn.dataset.archKey] = btn.dataset.archVal;
      render();
    });
  });
  render(false);
}

/* ════════════════════════════════════════════════════════════
   CONCEPT LABS — CAP triangle + B-tree visualizer
   ════════════════════════════════════════════════════════════ */
const UNI_CAP_DBS = [
  ['CockroachDB', 0.86, 0.42], ['PostgreSQL', 0.92, 0.3], ['MongoDB', 0.62, 0.55],
  ['Redis', 0.45, 0.78], ['Apache Cassandra', 0.22, 0.94], ['Amazon DynamoDB', 0.4, 0.88],
  ['Firebase Firestore', 0.55, 0.8], ['Neo4j', 0.8, 0.38], ['PlanetScale', 0.84, 0.5],
  ['Couchbase', 0.5, 0.82],
];
function uniInitCap() {
  const host = document.getElementById('capLab');
  if (!host) return;
  host.innerHTML = `
    <div class="lab-head"><h3>CAP Triangle Explorer</h3>
      <p>When the network partitions, you must choose: stay <b>consistent</b> or stay <b>available</b>.
      Drag the point — or pick a stance — and see which databases live near your choice.</p></div>
    <div class="cap-layout">
      <svg class="cap-svg" viewBox="0 0 320 290" role="img" aria-label="CAP triangle. Drag the glowing point to trade consistency against availability.">
        <defs><radialGradient id="capGrad" cx="35%" cy="30%" r="85%">
          <stop offset="0%" stop-color="#fef3c7"/><stop offset="45%" stop-color="#fbbf24"/>
          <stop offset="100%" stop-color="#ea580c"/></radialGradient></defs>
        <polygon class="cap-tri" points="160,18 300,262 20,262"></polygon>
        <text class="cap-vertex" x="160" y="14" text-anchor="middle">Consistency</text>
        <text class="cap-vertex" x="306" y="282" text-anchor="end">Availability</text>
        <text class="cap-vertex" x="14" y="282">Partition tolerance</text>
        ${UNI_CAP_DBS.map(([n, c, a]) => {
          const x = 160 + (a - c) * 118, y = 262 - ((c + a) / 2) * 205;
          return `<g class="cap-db" data-cap-db="${uniEsc(n)}"><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="5"></circle>
            <text x="${x.toFixed(0)}" y="${(y - 10).toFixed(0)}" text-anchor="middle">${uniEsc(n.replace('Amazon ', '').replace('Apache ', '').replace('Firebase ', ''))}</text></g>`;
        }).join('')}
        <circle class="cap-point-halo" id="capHalo" r="22"></circle>
        <circle class="cap-point" id="capPoint" r="10" tabindex="0" role="slider"
          aria-label="Consistency availability trade-off" aria-valuemin="0" aria-valuemax="100"></circle>
      </svg>
      <div class="cap-side">
        <div class="cap-presets" role="group" aria-label="CAP stance presets">
          <button type="button" class="arch-opt" data-cap-preset="0.88,0.35">CP · Correctness first</button>
          <button type="button" class="arch-opt" data-cap-preset="0.55,0.6">Balanced</button>
          <button type="button" class="arch-opt" data-cap-preset="0.25,0.92">AP · Always up</button>
        </div>
        <p class="cap-verdict" id="capVerdict" aria-live="polite"></p>
        <ul class="cap-nearest" id="capNearest"></ul>
        <p class="lab-note">Partition tolerance isn’t optional in distributed systems — networks fail.
        The real choice is what you sacrifice <em>during</em> the partition. (Single-node “CA” just means
        you’ve chosen not to distribute.)</p>
      </div>
    </div>`;
  const svg = host.querySelector('.cap-svg');
  const point = host.querySelector('#capPoint');
  const halo = host.querySelector('#capHalo');
  const verdict = host.querySelector('#capVerdict');
  const nearest = host.querySelector('#capNearest');
  let pos = { c: 0.62, a: 0.55 };

  function render() {
    const x = 160 + (pos.a - pos.c) * 118;
    const y = 262 - ((pos.c + pos.a) / 2) * 205;
    point.setAttribute('cx', x); point.setAttribute('cy', y);
    halo.setAttribute('cx', x); halo.setAttribute('cy', y);
    point.setAttribute('aria-valuenow', String(Math.round(pos.c * 100)));
    point.setAttribute('aria-valuetext',
      `${Math.round(pos.c * 100)}% consistency, ${Math.round(pos.a * 100)}% availability`);
    const ranked = UNI_CAP_DBS
      .map(([n, c, a]) => [n, Math.hypot(c - pos.c, a - pos.a)])
      .sort((p, q) => p[1] - q[1]).slice(0, 4);
    nearest.innerHTML = ranked.map(([n]) =>
      `<li><a href="database/index.html?db=${encodeURIComponent(n)}#databases">${uniEsc(n)}</a>
       <span>${uniEsc(DB_META[n]?.cat || '')}</span></li>`).join('');
    host.querySelectorAll('.cap-db').forEach(g =>
      g.classList.toggle('near', ranked.some(([n]) => n === g.dataset.capDb)));
    verdict.textContent = pos.c > pos.a + 0.18
      ? 'CP stance: during a partition you reject or stall writes rather than diverge. Banks and ledgers live here.'
      : pos.a > pos.c + 0.18
        ? 'AP stance: every node keeps answering; replicas converge later. Feeds, carts and telemetry live here.'
        : 'Balanced stance: tunable consistency — strong where it matters, eventual where it doesn’t.';
  }
  function fromEvent(e) {
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 320;
    const y = ((e.clientY - r.top) / r.height) * 290;
    const sum = Math.min(1.85, Math.max(0.35, ((262 - y) / 205) * 2));
    const diff = Math.min(0.95, Math.max(-0.95, (x - 160) / 118));
    pos = {
      c: Math.min(0.97, Math.max(0.05, (sum - diff) / 2)),
      a: Math.min(0.97, Math.max(0.05, (sum + diff) / 2)),
    };
    render();
  }
  let dragging = false;
  svg.addEventListener('pointerdown', e => { dragging = true; svg.setPointerCapture?.(e.pointerId); fromEvent(e); });
  svg.addEventListener('pointermove', e => { if (dragging) fromEvent(e); });
  svg.addEventListener('pointerup', () => { dragging = false; });
  point.addEventListener('keydown', e => {
    const step = 0.06;
    if (e.key === 'ArrowLeft') pos.c = Math.min(0.97, pos.c + step);
    else if (e.key === 'ArrowRight') pos.a = Math.min(0.97, pos.a + step);
    else if (e.key === 'ArrowUp') { pos.c = Math.min(0.97, pos.c + step); pos.a = Math.min(0.97, pos.a + step); }
    else if (e.key === 'ArrowDown') { pos.c = Math.max(0.05, pos.c - step); pos.a = Math.max(0.05, pos.a - step); }
    else return;
    e.preventDefault(); render();
  });
  host.querySelectorAll('[data-cap-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [c, a] = btn.dataset.capPreset.split(',').map(Number);
      pos = { c, a }; render();
    });
  });
  render();
}

function uniInitBtree() {
  const host = document.getElementById('btreeLab');
  if (!host) return;
  let keys = [3, 7, 12, 18, 24, 31, 38, 45, 52, 60, 67, 74, 82, 90, 97, 110, 125, 140, 160, 190];
  host.innerHTML = `
    <div class="lab-head"><h3>B-tree Index Visualizer</h3>
      <p>An index is a balanced tree of sorted keys. Search jumps root → leaf in a handful of
      comparisons instead of scanning every row. Try it:</p></div>
    <div class="btree-controls">
      <label>Find key <input type="number" id="btreeTarget" value="67" min="1" max="999"></label>
      <button type="button" class="btn btn-md btn-amber" id="btreeSearch">Search the tree</button>
      <button type="button" class="btn btn-md btn-ghost" id="btreeInsert">Insert random key</button>
      <span class="btree-stats" id="btreeStats" aria-live="polite"></span>
    </div>
    <div class="btree-tree" id="btreeTree" aria-label="B-tree structure"></div>
    <p class="lab-note">Leaf pages hold sorted keys (capacity 5 here; real pages hold hundreds).
    Insertions split full leaves and keep the tree balanced — that’s why lookups stay
    logarithmic even at a billion rows.</p>`;
  const tree = host.querySelector('#btreeTree');
  const stats = host.querySelector('#btreeStats');
  const leaves = () => {
    const out = [];
    for (let i = 0; i < keys.length; i += 5) out.push(keys.slice(i, i + 5));
    return out;
  };
  function render(highlight = {}) {
    const ls = leaves();
    const rootKeys = ls.slice(1).map(l => l[0]);
    tree.innerHTML = `
      <div class="btree-level"><span class="btree-level-label">Root</span>
        <div class="btree-node btree-root ${highlight.root ? 'lit' : ''}">
          ${rootKeys.map(k => `<span class="${highlight.rootKey === k ? 'key-lit' : ''}">${k}</span>`).join('')}
        </div></div>
      <div class="btree-level btree-leaves"><span class="btree-level-label">Leaves</span>
        ${ls.map((leaf, i) => `
          <div class="btree-node ${highlight.leaf === i ? 'lit' : ''}">
            ${leaf.map(k => `<span class="${highlight.key === k ? 'key-found' : ''}">${k}</span>`).join('')}
          </div>`).join('')}
      </div>`;
  }
  function search() {
    const target = parseInt(host.querySelector('#btreeTarget').value, 10);
    if (!Number.isFinite(target)) { stats.textContent = 'Enter a number to search.'; return; }
    const ls = leaves();
    let comparisons = 0, leafIdx = 0;
    for (let i = 1; i < ls.length; i++) { comparisons++; if (target >= ls[i][0]) leafIdx = i; else break; }
    const leaf = ls[leafIdx];
    let found = false;
    for (const k of leaf) { comparisons++; if (k === target) { found = true; break; } if (k > target) break; }
    const linear = keys.findIndex(k => k >= target);
    const linearCount = linear === -1 ? keys.length : linear + 1;
    const finish = () => {
      render({ root: true, leaf: leafIdx, key: found ? target : null });
      stats.textContent = found
        ? `Found ${target} in ${comparisons} comparisons (linear scan: ${linearCount}). At 1B rows: ~30 vs ~500M.`
        : `${target} not present — proven in ${comparisons} comparisons, no full scan needed.`;
    };
    if (uniReduced()) { finish(); return; }
    render({ root: true });
    stats.textContent = 'Descending the tree…';
    setTimeout(() => { render({ root: true, leaf: leafIdx }); }, 420);
    setTimeout(finish, 880);
  }
  host.querySelector('#btreeSearch').addEventListener('click', search);
  host.querySelector('#btreeTarget').addEventListener('keydown', e => { if (e.key === 'Enter') search(); });
  host.querySelector('#btreeInsert').addEventListener('click', () => {
    let k = 1 + Math.floor(Math.random() * 220);
    while (keys.includes(k)) k++;
    keys = [...keys, k].sort((a, b) => a - b);
    host.querySelector('#btreeTarget').value = k;
    render({ key: k, leaf: leaves().findIndex(l => l.includes(k)) });
    stats.textContent = `Inserted ${k} — leaves rebalanced, tree height unchanged. Search it!`;
    showToast(`Key ${k} inserted into the B-tree`);
  });
  render();
}

/* ════════════════════════════════════════════════════════════
   LEARNING PATHS
   ════════════════════════════════════════════════════════════ */
const UNI_PATH_KEY = 'dv-path-progress';
function uniLoadPathProgress() {
  try { return JSON.parse(localStorage.getItem(UNI_PATH_KEY) || '{}'); } catch { return {}; }
}
function uniInitPaths() {
  const host = document.getElementById('pathsHost');
  if (!host) return;
  let active = UNI_PATHS[0].id;
  let progress = uniLoadPathProgress();
  host.innerHTML = `
    <div class="path-tabs" role="tablist" aria-label="Learning paths">
      ${UNI_PATHS.map(p => `<button type="button" role="tab" class="path-tab" data-path="${p.id}"
        style="--pc:${p.color}" aria-selected="${p.id === active}">${uniEsc(p.name)}</button>`).join('')}
    </div>
    <div class="path-body" id="pathBody"></div>`;
  const body = host.querySelector('#pathBody');
  function render() {
    const path = UNI_PATHS.find(p => p.id === active);
    const done = new Set(progress[active] || []);
    const pct = Math.round((done.size / path.steps.length) * 100);
    host.querySelectorAll('.path-tab').forEach(t => {
      const on = t.dataset.path === active;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    body.innerHTML = `
      <div class="path-head" style="--pc:${path.color}">
        <div><h3>${uniEsc(path.name)}</h3><p>${uniEsc(path.blurb)}</p></div>
        <div class="path-progress">
          <div class="progress-track" role="progressbar" aria-label="${uniEsc(path.name)} progress"
               aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <span>${done.size}/${path.steps.length} steps · ${pct}% · +${done.size * 25} XP</span>
        </div>
      </div>
      <ol class="path-steps">
        ${path.steps.map(([title, desc, href], i) => `
          <li class="path-step${done.has(i) ? ' done' : ''}" style="--pd:${(i * 0.06).toFixed(2)}s">
            <label class="path-check">
              <input type="checkbox" data-path-step="${i}" ${done.has(i) ? 'checked' : ''}
                aria-label="Mark step ${i + 1}, ${uniEsc(title)}, complete">
              <span class="path-check-box" aria-hidden="true"></span>
            </label>
            <div class="path-step-main">
              <span class="path-step-num">Step ${i + 1}</span>
              <a class="path-step-title" href="${uniEsc(href)}">${uniEsc(title)}</a>
              <span class="path-step-desc">${uniEsc(desc)}</span>
            </div>
          </li>`).join('')}
      </ol>`;
    body.querySelectorAll('[data-path-step]').forEach(box => {
      box.addEventListener('change', () => {
        const set = new Set(progress[active] || []);
        const i = parseInt(box.dataset.pathStep, 10);
        if (box.checked) { set.add(i); showToast('+25 XP — step complete'); }
        else set.delete(i);
        progress[active] = [...set];
        try { localStorage.setItem(UNI_PATH_KEY, JSON.stringify(progress)); } catch {}
        render();
      });
    });
  }
  host.querySelectorAll('.path-tab').forEach(tab => {
    tab.addEventListener('click', () => { active = tab.dataset.path; render(); });
  });
  render();
}

export function initUniverse() {
  try {
    uniInitWorlds();
    uniInitArchBuilder();
    uniInitCap();
    uniInitBtree();
    uniInitPaths();
  } catch (err) {
    /* Expansion must never break the core site */
  }
}
