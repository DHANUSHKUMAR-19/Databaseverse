/**
 * js/intelligence.js — the DatabaseVerse intelligence layer.
 *
 * Deterministic, explainable, on-device logic (no backend, no model
 * calls, nothing leaves the browser):
 *  - Verse Guide: natural-language intent parsing -> ranked database
 *    + stack recommendation with reasoning and confidence.
 *  - Fuzzy + synonym search scoring for Cmd+K.
 *  - A privacy-respecting local profile ("For you") in localStorage.
 *  - Explained compare verdicts, SQL explainer, careers match scoring,
 *    radar relevance ranking and builder advice with one-click fixes.
 */
'use strict';
const IN_DB = typeof location !== 'undefined' && location.pathname.includes('/database/');
const HUB = IN_DB ? 'index.html' : 'database/index.html';
const ROOT = IN_DB ? '../' : '';
import { DB_META } from './db-data.js';

/* ════════════════════════════════════════════════════════════
   PROFILE — local, resettable, never leaves the device
   ════════════════════════════════════════════════════════════ */
export const PROFILE_KEY = 'dv-profile';
const RECENT_KEY = 'dv-recent-searches';

function storage() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; }
  catch { return null; }
}
function readJSON(key, fallback) {
  try {
    const raw = storage()?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function writeJSON(key, value) {
  try { storage()?.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
}

const EMPTY_PROFILE = () => ({
  viewed: {},        // db name -> count
  compares: [],      // "A vs B"
  searches: [],      // recent guide/search queries
  quizDb: null,      // last quiz recommendation
  interests: {},     // topic -> count (ai, agents, radar, careers, ...)
  skills: [],        // careers skill chips
  lastPage: null,
  visits: 0,
  updated: null,
});

export function loadProfile() {
  const p = readJSON(PROFILE_KEY, null);
  return p && typeof p === 'object' ? { ...EMPTY_PROFILE(), ...p } : EMPTY_PROFILE();
}
export function saveProfile(p) {
  p.updated = new Date().toISOString();
  writeJSON(PROFILE_KEY, p);
  return p;
}
export function resetProfile() {
  try { storage()?.removeItem(PROFILE_KEY); storage()?.removeItem(RECENT_KEY); } catch { /* noop */ }
  return EMPTY_PROFILE();
}

/** Record one interaction signal. Types: view, compare, search, quiz,
 *  interest, skill, page. Values are capped so storage stays tiny. */
export function recordSignal(type, value) {
  if (!value && type !== 'page') return loadProfile();
  const p = loadProfile();
  if (type === 'view') p.viewed[value] = Math.min(99, (p.viewed[value] || 0) + 1);
  else if (type === 'compare') {
    p.compares = [value, ...p.compares.filter(c => c !== value)].slice(0, 6);
  } else if (type === 'search') {
    p.searches = [value, ...p.searches.filter(s => s !== value)].slice(0, 8);
  } else if (type === 'quiz') p.quizDb = value;
  else if (type === 'interest') p.interests[value] = Math.min(99, (p.interests[value] || 0) + 1);
  else if (type === 'skill') {
    p.skills = p.skills.includes(value)
      ? p.skills.filter(s => s !== value)
      : [...p.skills, value].slice(0, 16);
  } else if (type === 'page') { p.lastPage = value; p.visits = (p.visits || 0) + 1; }
  return saveProfile(p);
}

export function loadRecentSearches() {
  const r = readJSON(RECENT_KEY, []);
  return Array.isArray(r) ? r.slice(0, 6) : [];
}
export function recordRecentSearch(q) {
  const query = String(q || '').trim();
  if (query.length < 2) return loadRecentSearches();
  const next = [query, ...loadRecentSearches().filter(s => s.toLowerCase() !== query.toLowerCase())].slice(0, 6);
  writeJSON(RECENT_KEY, next);
  return next;
}

/* ════════════════════════════════════════════════════════════
   INTENT PARSING — workload signals from plain English
   ════════════════════════════════════════════════════════════ */
const SIGNALS = [
  ['realtime', 'Real-time', /\b(real[- ]?time|live|websocket|presence|typing|streaming updates?|pub\/?sub|instant)\b/i],
  ['chat', 'Chat / messaging', /\b(chat|messaging|messages?|inbox|notifications?|feed|social app)\b/i],
  ['semantic', 'AI / semantic search', /\b(semantic|embeddings?|vector|rag|llm|chatbot|ai app|similarity|recommendations? engine)\b/i],
  ['search', 'Search', /\b(search|autocomplete|full[- ]?text|facets?|ranking|discovery)\b/i],
  ['analytics', 'Analytics / OLAP', /\b(analytics|dashboard|reporting|olap|bi\b|aggregations?|group by|data science|parquet|reports?)\b/i],
  ['acid', 'Strong consistency / ACID', /\b(acid|transactions?|ledger|banking|fintech|payments?|money|inventory|orders?|zero data loss|strong consistency)\b/i],
  ['graph', 'Graph / relationships', /\b(graph|fraud|social network|followers?|friends?|recommendation graph|knowledge graph|relationships?|traversal)\b/i],
  ['timeseries', 'Time-series / IoT', /\b(iot|sensors?|telemetry|metrics|time[- ]?series|monitoring|events per|timestamped)\b/i],
  ['cache', 'Cache / sessions', /\b(cache|caching|sessions?|leaderboards?|rate limit|hot reads?|key[- ]?value|kv\b|queues?)\b/i],
  ['mobile', 'Mobile / offline', /\b(mobile|ios|android|offline|sync|push notifications?)\b/i],
  ['ecommerce', 'E-commerce', /\b(e[- ]?commerce|shop|store|checkout|catalog|products?|cart)\b/i],
  ['gaming', 'Gaming', /\b(gaming|game|leaderboards?|matchmaking|player state)\b/i],
  ['content', 'Flexible content', /\b(cms|content|blog|articles?|flexible schema|json|documents?|nested|varying fields?)\b/i],
  ['relational', 'Relational / SQL', /\b(relational|sql|joins?|tables?|foreign keys?|structured|schema)\b/i],
  ['serverless', 'Serverless / zero-ops', /\b(serverless|zero ops|managed|no ops|lambda|edge)\b/i],
  ['global', 'Global / multi-region', /\b(global|multi[- ]?region|worldwide|across regions|geo|distributed)\b/i],
  ['embedded', 'Embedded / local', /\b(embedded|local storage|on[- ]?device|desktop app|single file|in[- ]?process|prototype|tests?)\b/i],
  ['scaleExtreme', 'Extreme scale', /\b(billions?|extreme|massive scale|100m|millions of (writes|requests)|huge scale|write[- ]heavy)\b/i],
  ['scaleSmall', 'Small / MVP', /\b(mvp|side project|small|startup|prototype|weekend|few users|hobby|simple app|crud)\b/i],
  ['budgetLow', 'Low budget', /\b(cheap|low budget|free|budget|low cost|cost[- ]sensitive|save money|affordable)\b/i],
  ['eventual', 'Eventual consistency OK', /\b(eventual|availability first|always available|speed over consistency)\b/i],
];

export function parseIntent(text) {
  const raw = String(text || '');
  const signals = [];
  for (const [id, label, re] of SIGNALS) {
    const matches = raw.match(new RegExp(re.source, 'gi'));
    if (matches) {
      signals.push({
        id, label,
        weight: Math.min(3, matches.length),
        matched: [...new Set(matches.map(m => m.toLowerCase()))].slice(0, 3),
      });
    }
  }
  // "1M users" style scale hints
  const users = raw.match(/([\d.]+)\s*(k|m|b|million|billion)?\s*(users|requests|rows|writes)/i);
  let scaleHint = null;
  if (users) {
    const n = parseFloat(users[1]);
    const mult = { k: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9 }[(users[2] || '').toLowerCase()] || 1;
    const total = n * mult;
    scaleHint = total >= 1e8 ? 'extreme' : total >= 1e6 ? 'large' : total >= 1e4 ? 'medium' : 'small';
    if (scaleHint === 'extreme' && !signals.some(s => s.id === 'scaleExtreme')) {
      signals.push({ id: 'scaleExtreme', label: 'Extreme scale', weight: 2, matched: [users[0].toLowerCase()] });
    }
    if (scaleHint === 'small' && !signals.some(s => s.id === 'scaleSmall')) {
      signals.push({ id: 'scaleSmall', label: 'Small / MVP', weight: 1, matched: [users[0].toLowerCase()] });
    }
  }
  return { text: raw, signals, scaleHint };
}

/* Per-database strengths per signal (0-10). Deterministic + auditable. */
const TRAITS = {
  MySQL:               { relational: 9, ecommerce: 9, acid: 8, content: 5, scaleSmall: 8, budgetLow: 8, search: 4, analytics: 5 },
  PostgreSQL:          { relational: 10, acid: 10, ecommerce: 9, analytics: 8, search: 7, semantic: 7, content: 7, graph: 4, timeseries: 6, scaleSmall: 9, budgetLow: 9, realtime: 4, chat: 5 },
  'SQL Server':        { relational: 9, acid: 9, analytics: 8, ecommerce: 7 },
  Oracle:              { relational: 9, acid: 10, analytics: 7, scaleExtreme: 8, global: 7 },
  MariaDB:             { relational: 8, ecommerce: 8, acid: 8, scaleSmall: 8, budgetLow: 9 },
  SQLite:              { embedded: 10, scaleSmall: 10, budgetLow: 10, mobile: 7, relational: 7, acid: 7, analytics: 4 },
  MongoDB:             { content: 10, mobile: 7, ecommerce: 7, chat: 6, scaleExtreme: 8, search: 6, analytics: 5, gaming: 6, budgetLow: 6, realtime: 5 },
  Redis:               { cache: 10, realtime: 9, chat: 8, gaming: 9, search: 4, semantic: 5, scaleSmall: 7, budgetLow: 7 },
  'Apache Cassandra':  { scaleExtreme: 10, timeseries: 8, chat: 8, eventual: 10, global: 9, realtime: 6 },
  'Amazon DynamoDB':   { serverless: 10, scaleExtreme: 10, gaming: 9, mobile: 8, chat: 7, eventual: 8, cache: 7, global: 8 },
  'Firebase Firestore':{ realtime: 10, chat: 10, mobile: 10, serverless: 9, scaleSmall: 9, content: 7, budgetLow: 6 },
  Couchbase:           { mobile: 9, cache: 8, content: 8, realtime: 6 },
  Neo4j:               { graph: 10, search: 5, analytics: 5 },
  ArangoDB:            { graph: 8, content: 8, search: 6 },
  TigerGraph:          { graph: 10, analytics: 8, scaleExtreme: 8 },
  Pinecone:            { semantic: 10, search: 9, serverless: 9, scaleExtreme: 8 },
  Weaviate:            { semantic: 9, search: 10, budgetLow: 7 },
  Qdrant:              { semantic: 9, search: 9, budgetLow: 8 },
  InfluxDB:            { timeseries: 10, analytics: 7, scaleExtreme: 8 },
  TimescaleDB:         { timeseries: 9, analytics: 8, relational: 8, acid: 8 },
  CockroachDB:         { acid: 10, global: 10, relational: 9, scaleExtreme: 9, ecommerce: 8 },
  PlanetScale:         { relational: 8, serverless: 9, scaleExtreme: 8, ecommerce: 8 },
  DuckDB:              { analytics: 10, embedded: 9, budgetLow: 9, scaleSmall: 7 },
};
const SCALE_RANK = { Low: 1, Medium: 2, High: 3, 'Very High': 4, Extreme: 5 };
const COMMERCIAL = /commercial|proprietary/i;
const REASON_TEMPLATES = {
  realtime: n => `${n} is built for live, push-style updates`,
  chat: n => `${n} fits message/feed access patterns`,
  semantic: n => `${n} handles embeddings and similarity search natively`,
  search: n => `${n} gives you real search (ranking/filters), not LIKE queries`,
  analytics: n => `${n} crunches aggregations over large data efficiently`,
  acid: n => `${n} protects transactions with ACID guarantees`,
  graph: n => `${n} traverses relationships without join explosions`,
  timeseries: n => `${n} is purpose-built for timestamped, append-heavy data`,
  cache: n => `${n} serves hot data in sub-millisecond time`,
  mobile: n => `${n} syncs mobile clients, including offline`,
  ecommerce: n => `${n} is a proven storefront/catalogue backbone`,
  gaming: n => `${n} handles leaderboards and player state at speed`,
  content: n => `${n} flexes with nested, evolving documents`,
  relational: n => `${n} gives you proper relational modelling and JOINs`,
  serverless: n => `${n} removes most database operations from your plate`,
  global: n => `${n} replicates/distributes across regions`,
  embedded: n => `${n} runs in-process — zero server to operate`,
  scaleExtreme: n => `${n} scales horizontally to extreme write/read volume`,
  scaleSmall: n => `${n} is simple to start and cheap to run small`,
  budgetLow: n => `${n} keeps cost low (open source / generous managed tiers)`,
  eventual: n => `${n} favours availability with eventual consistency`,
};

export function recommendDatabases(text, { limit = 4 } = {}) {
  const intent = parseIntent(text);
  const sigMap = Object.fromEntries(intent.signals.map(s => [s.id, s.weight]));
  const names = Object.keys(DB_META);
  const scored = names.map(name => {
    const meta = DB_META[name];
    const traits = TRAITS[name] || {};
    let score = (meta.stars.match(/★/g) || []).length * 1.2; // popularity prior
    const reasons = [];
    const tradeoffs = [];
    for (const [id, weight] of Object.entries(sigMap)) {
      const t = traits[id] || 0;
      if (t > 0) {
        const primary = ['realtime','chat','semantic','graph','timeseries','cache','acid','analytics'].includes(id) ? 1.35 : 1;
        score += t * weight * 1.6 * primary;
        if (t >= 7) reasons.push(REASON_TEMPLATES[id] ? REASON_TEMPLATES[id](name) : `${name} fits ${id}`);
      }
    }
    // Penalties: mismatches a senior engineer would flag.
    if (sigMap.budgetLow && COMMERCIAL.test(meta.license)) {
      score -= 6; tradeoffs.push(`Licensing/hosting cost works against a low budget (${meta.license})`);
    }
    if (sigMap.scaleSmall && SCALE_RANK[meta.scale] >= 5) {
      score -= 7; tradeoffs.push('Extreme-scale machinery is overkill for an MVP');
    }
    if (sigMap.chat && name === 'Redis' && !sigMap.cache) {
      score -= 13; tradeoffs.push('Superb for presence/pub-sub, but chat history usually lives in a primary store beside it');
    }
    if (sigMap.acid && ['Apache Cassandra', 'Firebase Firestore'].includes(name)) {
      score -= 12; tradeoffs.push('Eventual consistency is risky for money/ledger data');
    }
    if (sigMap.scaleExtreme) score += (SCALE_RANK[meta.scale] - 2) * 3;
    if (sigMap.semantic && meta.cat === 'Vector') score += 6;
    if (sigMap.graph && meta.cat === 'Graph') score += 6;
    if (sigMap.timeseries && meta.cat === 'Time-Series') score += 6;
    if (!tradeoffs.length) tradeoffs.push(meta.cons);
    if (!reasons.length) reasons.push(`${meta.pros} — ${meta.useCase.toLowerCase()}`);
    return { name, meta, score: Math.round(score * 10) / 10, reasons: reasons.slice(0, 3), tradeoffs: tradeoffs.slice(0, 2) };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0];
  const margin = top && scored[1] ? top.score - scored[1].score : 0;
  const topConfidence = Math.max(45, Math.min(96,
    Math.round(58 + intent.signals.length * 5 + margin * 1.2)));
  const results = scored.slice(0, limit).map((r, i) => ({
    ...r,
    confidence: i === 0
      ? topConfidence
      : Math.max(28, Math.min(topConfidence - 4 - i * 3,
          Math.round((r.score / (top.score || 1)) * topConfidence))),
  }));

  // Suggested stack: primary + companions a real architecture would add.
  const stack = [{ role: 'Primary database', name: top.name, why: top.reasons[0] }];
  const has = id => Boolean(sigMap[id]);
  if ((has('realtime') || has('chat') || has('ecommerce') || has('gaming')) && top.name !== 'Redis') {
    stack.push({ role: 'Cache / presence / pub-sub', name: 'Redis', why: 'Hot reads, sessions, presence and fan-out stay off the primary store' });
  }
  if (has('semantic') && DB_META[top.name].cat !== 'Vector') {
    stack.push({ role: 'Vector search', name: top.name === 'PostgreSQL' ? 'PostgreSQL + pgvector' : 'Qdrant', why: 'Embeddings beside your app data; split out only when retrieval scale demands it' });
  }
  if (has('analytics') && !['DuckDB', 'TimescaleDB', 'InfluxDB'].includes(top.name) && has('acid')) {
    stack.push({ role: 'Analytics sidecar', name: 'DuckDB', why: 'Keep heavy OLAP scans off the transactional primary' });
  }
  if (has('search') && !has('semantic') && DB_META[top.name].cat === 'SQL') {
    stack.push({ role: 'Search', name: `${top.name} full-text first`, why: 'Start with built-in FTS; add a dedicated engine when ranking/facets outgrow it' });
  }
  return { intent, signals: intent.signals, results, stack };
}

/* ════════════════════════════════════════════════════════════
   COMPARE VERDICT — explained, dimension-scored
   ════════════════════════════════════════════════════════════ */
const CONSISTENCY = {
  PostgreSQL: 10, MySQL: 9, MariaDB: 9, 'SQL Server': 9, Oracle: 10, SQLite: 8,
  CockroachDB: 10, PlanetScale: 8, TimescaleDB: 9, Neo4j: 9, MongoDB: 7,
  Redis: 6, Couchbase: 7, ArangoDB: 8, TigerGraph: 8, DuckDB: 8,
  'Amazon DynamoDB': 7, 'Firebase Firestore': 6, 'Apache Cassandra': 4,
  Pinecone: 6, Weaviate: 6, Qdrant: 6, InfluxDB: 7,
};
const FLEXIBILITY = { SQL: 5, NoSQL: 9, Graph: 7, Vector: 6, 'Time-Series': 5, NewSQL: 5, Embedded: 4 };

export function compareVerdict(a, b) {
  const mA = DB_META[a], mB = DB_META[b];
  if (!mA || !mB) return null;
  const dims = [
    ['Scale ceiling', SCALE_RANK[mA.scale] * 2, SCALE_RANK[mB.scale] * 2],
    ['Consistency', CONSISTENCY[a] ?? 6, CONSISTENCY[b] ?? 6],
    ['Schema flexibility', FLEXIBILITY[mA.cat] ?? 5, FLEXIBILITY[mB.cat] ?? 5],
    ['Popularity', (mA.stars.match(/★/g) || []).length * 2, (mB.stars.match(/★/g) || []).length * 2],
    ['Cost friendliness', COMMERCIAL.test(mA.license) ? 4 : 9, COMMERCIAL.test(mB.license) ? 4 : 9],
    ['Category rank', Math.max(1, 11 - mA.soRank), Math.max(1, 11 - mB.soRank)],
  ].map(([label, av, bv]) => ({
    label, a: av, b: bv,
    winner: av === bv ? 'tie' : av > bv ? a : b,
  }));
  const wins = n => dims.filter(d => d.winner === n).length;
  return {
    a, b,
    dimensions: dims,
    scores: { [a]: wins(a), [b]: wins(b) },
    chooseA: `Choose ${a} if your workload looks like: ${mA.useCase.toLowerCase()}. ${mA.pros}. Watch out: ${mA.cons.toLowerCase()}.`,
    chooseB: `Choose ${b} if your workload looks like: ${mB.useCase.toLowerCase()}. ${mB.pros}. Watch out: ${mB.cons.toLowerCase()}.`,
    summary: wins(a) === wins(b)
      ? `${a} and ${b} split the dimensions — your access pattern, not the scoreboard, should decide.`
      : `${wins(a) > wins(b) ? a : b} edges more dimensions here, but the right pick still follows your workload below.`,
  };
}

/** Quiz explanation: why the winner, plus the runner-up to consider. */
export function quizExplanation(db, answersText = '') {
  const meta = DB_META[db];
  if (!meta) return null;
  const text = `${answersText} ${meta.useCase}`.toLowerCase();
  const rec = recommendDatabases(text, { limit: 4 });
  const runnerUp = rec.results.find(r => r.name !== db) || rec.results[1];
  return {
    db,
    why: `${db} matches your answers: ${meta.pros.toLowerCase()}, built for ${meta.useCase.toLowerCase()}. Trade-off to accept: ${meta.cons.toLowerCase()}.`,
    runnerUp: runnerUp ? { name: runnerUp.name, why: runnerUp.reasons[0] } : null,
  };
}

/* ════════════════════════════════════════════════════════════
   FUZZY + SYNONYM SEARCH (Cmd+K)
   ════════════════════════════════════════════════════════════ */
export const SYNONYMS = {
  cheap: ['free', 'budget', 'cache', 'redis', 'sqlite'],
  cache: ['redis', 'caching', 'sessions'],
  jobs: ['careers', 'openings', 'hiring', 'roles'],
  job: ['careers', 'openings', 'hiring'],
  credits: ['free', 'tokens', 'tier', 'quota'],
  free: ['credits', 'tokens', 'tier'],
  rag: ['retrieval', 'embeddings', 'vector', 'pipeline'],
  agent: ['agents', 'agentic', 'autonomy', 'guardrails'],
  ai: ['llm', 'rag', 'embeddings', 'agents'],
  sql: ['postgresql', 'mysql', 'relational', 'query'],
  nosql: ['mongodb', 'document', 'dynamodb'],
  graph: ['neo4j', 'traversal', 'fraud'],
  vector: ['pinecone', 'qdrant', 'weaviate', 'embeddings'],
  interview: ['quiz', 'questions', 'prep'],
  learn: ['missions', 'glossary', 'paths', 'quiz'],
  realtime: ['firestore', 'redis', 'live', 'chat'],
  chat: ['firestore', 'redis', 'realtime'],
  analytics: ['duckdb', 'olap', 'dashboard'],
  scale: ['cassandra', 'dynamodb', 'cockroachdb', 'architecture'],
  money: ['fintech', 'acid', 'cockroachdb', 'postgresql'],
  resume: ['careers', 'checklist', 'interview'],
};

function levenshtein(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/** 0-100 fuzzy score of a query against a text (title-weighted by caller). */
export function fuzzyScore(query, text) {
  const q = String(query || '').trim().toLowerCase();
  const t = String(text || '').toLowerCase();
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 92;
  if (t.includes(q)) return 84;
  const words = t.split(/[^a-z0-9+#.]+/).filter(Boolean);
  let best = 0;
  for (const w of words) {
    if (w.startsWith(q)) best = Math.max(best, 78);
    else if (q.length >= 4) {
      const d = levenshtein(q, w.slice(0, q.length + 2));
      if (d === 1) best = Math.max(best, 70);
      else if (d === 2 && q.length >= 5) best = Math.max(best, 56);
    }
  }
  // subsequence match ("pg" -> "postgresql", "rdsi" -> redis-ish)
  let qi = 0;
  for (const ch of t) { if (ch === q[qi]) qi++; if (qi === q.length) break; }
  if (qi === q.length && q.length >= 3) best = Math.max(best, 46);
  return best;
}

export function expandQuery(query) {
  const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  const expanded = new Set(terms);
  terms.forEach(t => (SYNONYMS[t] || []).forEach(s => expanded.add(s)));
  return [...expanded];
}

/** Score one search index item {title, sub, hay} for a query. */
export function searchScore(query, item) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return 0;
  const terms = q.split(/\s+/).filter(Boolean);
  let score = fuzzyScore(q, item.title) * 1.6 + fuzzyScore(q, item.hay || '') * 0.5;
  for (const term of terms) {
    score += fuzzyScore(term, item.title) * 0.9;
    if ((item.hay || '').includes(term)) score += 22;
    for (const syn of SYNONYMS[term] || []) {
      if ((item.hay || '').includes(syn) || item.title.toLowerCase().includes(syn)) score += 13;
    }
  }
  // Intent boosts: whole-query meaning beats literal words.
  const intentBoosts = [
    [/free (credits|tokens|tier)/, /free tokens|credits tracker/i, 90],
    [/\b(jobs?|careers?|hiring|openings?)\b/, /careers|jobs hub/i, 80],
    [/cheap cache|cache/, /^redis$/i, 70],
    [/\brag\b/, /rag pipeline/i, 80],
    [/build (an )?agent/, /agentic ai lab/i, 80],
  ];
  for (const [re, titleRe, boost] of intentBoosts) {
    if (re.test(q) && titleRe.test(item.title)) score += boost;
  }
  return Math.round(score);
}

/* ════════════════════════════════════════════════════════════
   SQL EXPLAINER — plain English, clause by clause
   ════════════════════════════════════════════════════════════ */
export function explainSql(sql) {
  const raw = String(sql || '').trim();
  if (!raw) return { summary: 'Write a query first — or pick an example — then ask for an explanation.', clauses: [], tips: [] };
  const clean = raw.replace(/--.*$/gm, '').replace(/\s+/g, ' ').trim();
  const upper = clean.toUpperCase();
  const clauses = [];
  const tips = [];
  const grab = re => { const m = clean.match(re); return m ? m[1].trim().replace(/;$/, '') : null; };

  if (/^WITH\b/i.test(clean)) {
    clauses.push({ clause: 'WITH (CTE)', meaning: 'Defines a named sub-result first, so the main query reads like steps in a recipe.' });
  }
  const verb = (upper.match(/^(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)\b/) || [])[1] || 'SELECT';
  if (verb === 'SELECT' || /^WITH/i.test(clean)) {
    const cols = grab(/SELECT\s+(?:DISTINCT\s+)?(.+?)\s+FROM\b/i);
    if (cols) {
      clauses.push({ clause: 'SELECT', meaning: cols === '*'
        ? 'Returns every column. Convenient for exploring, wasteful in production.'
        : `Returns these columns/expressions: ${cols}.` });
      if (cols === '*') tips.push('Name the columns you need instead of SELECT * — less I/O, and your code won’t break when the schema grows.');
      if (/COUNT|SUM|AVG|MIN|MAX/i.test(cols)) clauses.push({ clause: 'Aggregates', meaning: 'COUNT/SUM/AVG collapse many rows into summary numbers (per GROUP BY bucket, if present).' });
      if (/OVER\s*\(/i.test(cols)) clauses.push({ clause: 'Window function', meaning: 'OVER (...) computes across related rows (rank, running average) without collapsing them.' });
    }
    const from = grab(/\bFROM\s+([a-zA-Z_][\w]*(?:\s+(?:AS\s+)?[a-zA-Z_][\w]*)?)/i);
    if (from) clauses.push({ clause: 'FROM', meaning: `Reads from the ${from} table — the starting set of rows.` });
    const joins = [...clean.matchAll(/\b(LEFT|RIGHT|INNER|FULL|CROSS)?\s*JOIN\s+([a-zA-Z_][\w]*(?:\s+(?:AS\s+)?[a-zA-Z_][\w]*)?)(?:\s+ON\s+(.+?))?(?=\s+(?:LEFT|RIGHT|INNER|FULL|CROSS)?\s*JOIN\b|\s+WHERE\b|\s+GROUP\b|\s+ORDER\b|\s+LIMIT\b|;|$)/gi)];
    for (const j of joins) {
      const kind = (j[1] || 'INNER').toUpperCase();
      clauses.push({ clause: `${kind} JOIN`, meaning: kind === 'LEFT'
        ? `Keeps every row from the left table and attaches matching ${j[2]} rows where they exist (NULLs where they don’t)${j[3] ? `, matching on ${j[3].trim()}` : ''}.`
        : `Combines rows with ${j[2]} only where the match condition holds${j[3] ? ` (${j[3].trim()})` : ''} — unmatched rows disappear.` });
      if (!j[3] && kind !== 'CROSS') tips.push(`A JOIN without ON is a cross join in disguise — row counts multiply. Add the match condition.`);
    }
    const where = grab(/\bWHERE\s+(.+?)(?=\s+GROUP\b|\s+ORDER\b|\s+LIMIT\b|\s+HAVING\b|;|$)/i);
    if (where) {
      clauses.push({ clause: 'WHERE', meaning: `Filters rows before grouping: only rows where ${where} survive.` });
      if (/LIKE\s+'%/i.test(where)) tips.push('LIKE with a leading % can’t use a normal B-tree index — consider full-text search for “contains” queries.');
      if (/\b(LOWER|UPPER|DATE|CAST)\s*\(/i.test(where)) tips.push('Wrapping an indexed column in a function usually disables the index — use an expression index or rewrite the predicate.');
    }
    const group = grab(/\bGROUP BY\s+(.+?)(?=\s+HAVING\b|\s+ORDER\b|\s+LIMIT\b|;|$)/i);
    if (group) clauses.push({ clause: 'GROUP BY', meaning: `Buckets rows by ${group}; aggregates are computed once per bucket.` });
    const having = grab(/\bHAVING\s+(.+?)(?=\s+ORDER\b|\s+LIMIT\b|;|$)/i);
    if (having) clauses.push({ clause: 'HAVING', meaning: `Filters after grouping (unlike WHERE): keeps buckets where ${having}.` });
    const order = grab(/\bORDER BY\s+(.+?)(?=\s+LIMIT\b|;|$)/i);
    if (order) clauses.push({ clause: 'ORDER BY', meaning: `Sorts the final result by ${order}. Without it, row order is not guaranteed.` });
    const limit = grab(/\bLIMIT\s+(\d+)/i);
    if (limit) clauses.push({ clause: 'LIMIT', meaning: `Returns at most ${limit} rows — your safety valve against runaway result sets.` });
    else if (!group) tips.push('No LIMIT: fine for exploration, risky in apps. Add LIMIT (and cursor pagination for deep pages).');
    if (/\bOFFSET\s+(\d{4,})/i.test(clean)) tips.push('Large OFFSET still scans discarded rows — keyset/cursor pagination (WHERE id > last_seen) stays fast at any depth.');
  } else if (verb === 'INSERT') {
    const table = grab(/INSERT INTO\s+([a-zA-Z_][\w]*)/i);
    clauses.push({ clause: 'INSERT', meaning: `Adds new row(s) to ${table || 'the table'}. Constraints (NOT NULL, UNIQUE, FK) are checked as rows land.` });
    if (!/\(/.test(clean.split(/VALUES/i)[0] || '')) tips.push('List target columns explicitly — positional INSERTs break when columns are added.');
  } else if (verb === 'UPDATE' || verb === 'DELETE') {
    const table = grab(new RegExp(`${verb === 'UPDATE' ? 'UPDATE' : 'DELETE FROM'}\\s+([a-zA-Z_][\\w]*)`, 'i'));
    const where = grab(/\bWHERE\s+(.+?)(?=;|$)/i);
    clauses.push({ clause: verb, meaning: `${verb === 'UPDATE' ? 'Modifies' : 'Removes'} rows in ${table || 'the table'}${where ? ` where ${where}` : ''}.` });
    if (!where) tips.push(`⚠ No WHERE clause — this ${verb} hits EVERY row in the table. Run it as a SELECT first to preview the blast radius.`);
  } else if (verb === 'CREATE') {
    const table = grab(/CREATE TABLE(?:\s+IF NOT EXISTS)?\s+([a-zA-Z_][\w]*)/i);
    clauses.push({ clause: 'CREATE TABLE', meaning: `Defines the ${table || ''} table: columns, types and constraints. PRIMARY KEY gives every row a stable identity and a clustered index.` });
    if (!/PRIMARY KEY/i.test(clean)) tips.push('No PRIMARY KEY declared — add one; identity, joins and replication all depend on it.');
  }
  const summary = clauses.length
    ? `This ${verb} query ${verb === 'SELECT' || /^WITH/i.test(clean) ? 'reads data' : verb === 'DELETE' ? 'removes data' : verb.toLowerCase() + 's data'} in ${clauses.length} step${clauses.length === 1 ? '' : 's'}: ${clauses.map(c => c.clause).join(' → ')}.`
    : 'Could not recognise the query shape — try a SELECT with FROM/WHERE/GROUP BY.';
  return { summary, clauses, tips };
}

/* ════════════════════════════════════════════════════════════
   CAREERS MATCH + RADAR RELEVANCE
   ════════════════════════════════════════════════════════════ */
const SKILL_ALIASES = {
  js: 'javascript', javascript: 'javascript', ts: 'typescript', typescript: 'typescript',
  postgres: 'postgresql', postgresql: 'postgresql', pg: 'postgresql',
  k8s: 'kubernetes', kubernetes: 'kubernetes', ml: 'machine learning',
  'machine learning': 'machine learning', ai: 'ai', llm: 'llm', llms: 'llm',
  node: 'node.js', nodejs: 'node.js', 'node.js': 'node.js',
  golang: 'go', go: 'go', py: 'python', python: 'python',
  aws: 'aws', gcp: 'gcp', azure: 'azure', sql: 'sql', nosql: 'nosql',
  react: 'react', java: 'java', rust: 'rust', docker: 'docker',
  kafka: 'kafka', redis: 'redis', mongodb: 'mongodb', mongo: 'mongodb',
  'data engineering': 'data engineering', etl: 'etl', spark: 'spark',
  devops: 'devops', sre: 'sre', backend: 'backend', frontend: 'frontend',
  'full-stack': 'full-stack', fullstack: 'full-stack', rag: 'rag',
  embeddings: 'embeddings', agents: 'agents', 'system design': 'system design',
};
export const normSkill = s => SKILL_ALIASES[String(s || '').trim().toLowerCase()] || String(s || '').trim().toLowerCase();

export function jobMatch(job, skills) {
  const mine = [...new Set((skills || []).map(normSkill).filter(Boolean))];
  if (!mine.length) return { score: null, matched: [], missing: [], reasons: [] };
  const hay = `${job.title} ${job.category} ${(job.tags || []).join(' ')}`.toLowerCase();
  const matched = mine.filter(s => hay.includes(s) || (job.tags || []).some(t => normSkill(t) === s));
  const missing = (job.tags || []).filter(t => !mine.includes(normSkill(t))).slice(0, 4);
  const coverage = matched.length / mine.length;
  const tagFit = (job.tags || []).length
    ? (job.tags || []).filter(t => mine.includes(normSkill(t))).length / job.tags.length
    : 0;
  const score = Math.round(Math.min(100, coverage * 70 + tagFit * 30));
  return {
    score, matched, missing,
    reasons: matched.length
      ? [`Matches your ${matched.join(', ')}`]
      : ['No overlap with your selected skills yet'],
  };
}

/** Skill gaps across a job list: most-wanted skills the user lacks. */
export function skillGaps(jobs, skills, limit = 5) {
  const mine = new Set((skills || []).map(normSkill));
  const counts = {};
  (jobs || []).forEach(j => (j.tags || []).forEach(t => {
    const n = normSkill(t);
    if (n && !mine.has(n)) counts[t] = (counts[t] || 0) + 1;
  }));
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([skill, count]) => ({ skill, count }));
}

export function radarRelevance(entry, interests) {
  const topics = [...new Set((interests || []).map(s => String(s).toLowerCase()).filter(Boolean))];
  const hay = `${entry.title} ${entry.category} ${entry.summary} ${(entry.tags || []).join(' ')}`.toLowerCase();
  let score = (entry.signal || 3) * 9; // editorial signal strength
  const reasons = [`Signal ${entry.signal || 3}/5`];
  for (const t of topics) {
    const terms = [t, ...(SYNONYMS[t] || [])];
    if (terms.some(term => hay.includes(term))) {
      score += 22;
      reasons.push(`Matches your interest in ${t}`);
    }
  }
  if (entry.category === 'Free credits' && topics.some(t => ['free', 'credits', 'tokens', 'budget'].includes(t))) {
    score += 18; reasons.push('Free-tier watch you follow');
  }
  const ageDays = Math.max(0, (Date.now() - Date.parse(entry.date || '')) / 86400000);
  if (Number.isFinite(ageDays)) {
    if (ageDays <= 7) { score += 12; reasons.push('Fresh this week'); }
    else if (ageDays <= 30) score += 6;
    else if (!entry.evergreen && ageDays > 120) score -= 8;
  }
  if (entry.evergreen) reasons.push('Evergreen watchlist');
  return { score: Math.max(0, Math.min(100, Math.round(score))), reasons: reasons.slice(0, 3) };
}

/* ════════════════════════════════════════════════════════════
   BUILDER ADVICE — warnings + one-click fixes
   fix: {label, target, action} interpreted by the host page.
   ════════════════════════════════════════════════════════════ */
export function builderAdvice(kind, state = {}) {
  const out = [];
  if (kind === 'rag') {
    const { chunk = 600, k = 6, hybrid, rerank, cite, source } = state;
    const ctx = chunk * k;
    if (k >= 10 && !rerank) out.push({ level: 'warn', text: `Top-${k} without a re-ranker floods the context with near-misses — precision drops and cost climbs.`, fix: { label: 'Enable re-ranker', target: 'ragRerank', action: 'check' } });
    if (ctx > 12000) out.push({ level: 'warn', text: `Context budget is ~${ctx.toLocaleString()} tokens per answer — slow and pricey. Trim top-k or chunk size.`, fix: { label: 'Set top-k to 6', target: 'ragK', action: 'value:6' } });
    if (chunk > 1200) out.push({ level: 'warn', text: 'Chunks over ~1,200 tokens blur multiple topics into one embedding — retrieval gets fuzzy.', fix: { label: 'Set chunk to 700', target: 'ragChunk', action: 'value:700' } });
    if (chunk < 250) out.push({ level: 'tip', text: 'Very small chunks retrieve precisely but lose surrounding context — add overlap or parent-document expansion.', fix: { label: 'Set chunk to 500', target: 'ragChunk', action: 'value:500' } });
    if (!hybrid) out.push({ level: 'tip', text: 'Pure vector search misses exact terms (SKUs, error codes, names). Hybrid keyword+vector is the usual production default.', fix: { label: 'Enable hybrid search', target: 'ragHybrid', action: 'check' } });
    if (!cite) out.push({ level: 'tip', text: 'Without required citations, wrong answers look identical to right ones. Citations make grounding auditable.', fix: { label: 'Require citations', target: 'ragCite', action: 'check' } });
    if (source === 'Codebase' && chunk > 900) out.push({ level: 'tip', text: 'Code chunks better by function/class boundaries than fixed token windows — try smaller chunks for codebases.' });
    if (!out.length) out.push({ level: 'good', text: 'Balanced pipeline: hybrid retrieval, re-ranked, cited, sane context budget. Next lever is an eval set, not more knobs.' });
  } else if (kind === 'agent') {
    const { tools = [], guards = [], autonomy = '', memory = '', goal = '' } = state;
    const risky = tools.filter(t => /Shell|Repo|Email|CRM|Ticket/.test(t));
    const hasGuard = re => guards.some(g => re.test(g));
    if (/^Full/.test(autonomy)) out.push({ level: 'warn', text: 'Full autonomy with real tools is how agents send the wrong email at 3am. Supervised or guarded autonomy keeps a human on irreversible steps.', fix: { label: 'Set Supervised', target: 'agentAutonomy', action: 'value:Supervised' } });
    if (risky.length && !hasGuard(/sandbox|read-only/i)) out.push({ level: 'warn', text: `Powerful tools selected (${risky.join(', ')}) without sandbox/read-only guardrails. Least privilege first.`, fix: { label: 'Add “Sandbox only”', target: 'guard:Sandbox only', action: 'check' } });
    if (risky.length && !hasGuard(/human approves|ask/i)) out.push({ level: 'warn', text: 'No human-approval guardrail on irreversible actions (send, spend, delete, deploy).', fix: { label: 'Add human approval', target: 'guard:Human approves irreversible actions', action: 'check' } });
    if (!tools.length) out.push({ level: 'warn', text: 'An agent with no tools is just a chatbot with a plan. Give it at least one way to observe or act.' });
    if (tools.length > 8) out.push({ level: 'tip', text: `${tools.length} tools is a lot — tool-choice accuracy drops as the menu grows. Split into specialist agents or trim.` });
    if (/Long-term/.test(memory) && !hasGuard(/audit|show work/i)) out.push({ level: 'tip', text: 'Long-term memory without an audit log makes “why did it do that?” unanswerable. Add show-work/audit logging.', fix: { label: 'Add audit log', target: 'guard:Show work / audit log', action: 'check' } });
    if (goal.trim().length < 12) out.push({ level: 'tip', text: 'The goal is vague — agents plan better against a concrete, verifiable outcome (“produce a cited brief”, not “help with research”).' });
    if (!out.length) out.push({ level: 'good', text: 'Sensible shape: least-privilege tools, real guardrails, human on irreversible steps. Build the eval set before widening autonomy.' });
  } else if (kind === 'arch') {
    const { app, scale, priority } = state;
    if (scale === 'global' && priority === 'cost') out.push({ level: 'warn', text: 'Global scale at lowest cost is the classic trap: multi-region data is the expensive part. Consider single-region + CDN until users prove otherwise.', fix: { label: 'Try Growth scale', target: 'scale:growth', action: 'click' } });
    if (app === 'fintech' && priority === 'speed') out.push({ level: 'warn', text: 'Optimising a ledger for raw speed invites double-spend bugs. Correctness (ACID, idempotency) first; cache reads around it.', fix: { label: 'Prioritise consistency', target: 'priority:consistency', action: 'click' } });
    if (scale === 'startup' && priority === 'realtime' && app !== 'chat') out.push({ level: 'tip', text: 'Real-time everything at startup scale usually means WebSocket infra before product-market fit. Poll/SSE first, upgrade when users feel it.' });
    if (app === 'ai' && priority === 'cost') out.push({ level: 'tip', text: 'For AI at low cost: PostgreSQL + pgvector and a small model with caching beat a dedicated vector cluster until retrieval volume proves otherwise.' });
    if (scale === 'global' && priority === 'consistency') out.push({ level: 'tip', text: 'Global strong consistency costs latency on every write (speed of light). Keep it on the money path only; let feeds/profiles be eventually consistent.' });
    if (!out.length) out.push({ level: 'good', text: 'Coherent trade-offs for this app, scale and priority. The diagram is a starting point — load-test the hot path before committing.' });
  }
  return out;
}

/* ════════════════════════════════════════════════════════════
   DOM: Verse Guide + For You (homepage), interaction tracking
   ════════════════════════════════════════════════════════════ */
const escI = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const GUIDE_EXAMPLES = [
  'Realtime chat for 1M users, low budget',
  'AI chatbot with semantic search over our docs',
  'Fintech ledger, global, zero data loss',
  'IoT sensors, millions of metrics, dashboards',
  'Social app with followers and fraud detection',
  'Side project MVP, simple CRUD, cheap',
];

function guideResultHTML(rec, query) {
  if (!rec.results.length) return '<p class="note">Describe your workload and the Guide will rank the verse for you.</p>';
  const signals = rec.signals.length
    ? `<div class="guide-signals" aria-label="Detected signals">${rec.signals.map(s =>
        `<span class="chip chip-signal" title="Matched: ${escI(s.matched.join(', '))}">${escI(s.label)}</span>`).join('')}</div>`
    : '<p class="note">No strong workload signals detected — showing versatile defaults. Add words like “realtime”, “analytics”, “low budget” or a scale (“1M users”).</p>';
  const cards = rec.results.map((r, i) => `
    <article class="guide-card glass${i === 0 ? ' guide-card-top' : ''}">
      <div class="guide-card-head">
        <span class="guide-rank">${i === 0 ? '01 — Top pick' : `0${i + 1}`}</span>
        <span class="guide-conf" style="--fit:${r.confidence}" title="Confidence from signal strength and margin" role="img" aria-label="${r.confidence}% fit"><span><b>${r.confidence}%</b><small>fit</small></span></span>
      </div>
      <h3>${escI(r.name)}</h3>
      <p class="guide-meta">${escI(r.meta.cat)} · ${escI(r.meta.scale)} scale · ${escI(r.meta.license)}</p>
      <ul class="guide-reasons">${r.reasons.map(x => `<li>${escI(x)}</li>`).join('')}</ul>
      <p class="guide-tradeoff"><b>Trade-off:</b> ${escI(r.tradeoffs[0] || r.meta.cons)}</p>
      <div class="guide-actions">
        <a class="btn btn-sm btn-ghost" href="${HUB}?db=${encodeURIComponent(r.name)}#databases">View card</a>
        ${i > 0 ? `<a class="btn btn-sm btn-ghost" href="${HUB}?a=${encodeURIComponent(rec.results[0].name)}&b=${encodeURIComponent(r.name)}#comparator">vs top pick</a>` : `<a class="btn btn-sm btn-amber" href="${ROOT}playground.html">Try queries</a>`}
      </div>
    </article>`).join('');
  const stack = rec.stack.length > 1 ? `
    <div class="guide-stack glass">
      <h3>Suggested stack</h3>
      ${rec.stack.map(s => `<p><b>${escI(s.role)}:</b> ${escI(s.name)} <span class="note">— ${escI(s.why)}</span></p>`).join('')}
      <p style="margin-top:.6rem"><a class="pv-link" href="${ROOT}architecture.html">Design the full architecture →</a></p>
    </div>` : '';
  return `${signals}<div class="guide-grid">${cards}</div>${stack}
    <p class="note" style="margin-top:.8rem">On-device logic, not a model: signals in your words are scored against each database’s known strengths. Query: “${escI(query)}”.</p>`;
}

export function initVerseGuide() {
  const host = document.getElementById('verseGuide');
  if (!host || host.dataset.ready) return;
  host.dataset.ready = '1';
  host.innerHTML = `
    <form class="guide-form" id="verseGuideForm">
      <label class="guide-label" for="verseGuideInput">Describe what you’re building</label>
      <div class="guide-input-row">
        <input id="verseGuideInput" type="text" autocomplete="off"
          placeholder="e.g. realtime chat with search for 1M users, low budget"
          aria-label="Describe your app and the Verse Guide recommends a database" />
        <button type="submit" class="btn btn-amber" id="verseGuideBtn">Ask the Guide</button>
      </div>
      <div class="chip-row guide-examples" role="group" aria-label="Example prompts">
        ${GUIDE_EXAMPLES.map(e => `<button type="button" class="chip" data-guide-example="${escI(e)}">${escI(e)}</button>`).join('')}
      </div>
    </form>
    <div id="verseGuideResult" aria-live="polite"></div>`;
  const input = host.querySelector('#verseGuideInput');
  const result = host.querySelector('#verseGuideResult');
  const run = q => {
    const query = String(q || '').trim();
    if (!query) { result.innerHTML = '<p class="note">Tell the Guide about your workload first — app type, scale, budget, must-haves.</p>'; return; }
    const rec = recommendDatabases(query);
    result.innerHTML = guideResultHTML(rec, query);
    recordSignal('search', query);
    recordSignal('view', rec.results[0]?.name);
    renderForYou();
  };
  host.querySelector('#verseGuideForm').addEventListener('submit', e => { e.preventDefault(); run(input.value); });
  host.querySelectorAll('[data-guide-example]').forEach(btn =>
    btn.addEventListener('click', () => { input.value = btn.dataset.guideExample; run(input.value); }));
}

function forYouCards(p) {
  const cards = [];
  const topViewed = Object.entries(p.viewed || {}).sort((a, b) => b[1] - a[1])[0];
  if (p.quizDb) cards.push({
    kicker: 'Your quiz verdict', title: p.quizDb,
    text: `Your 60-second verdict pointed at ${p.quizDb}. Compare it against the runner-up or try its queries live.`,
    href: `${HUB}?db=${encodeURIComponent(p.quizDb)}#databases`, cta: 'Open its card →',
  });
  if (topViewed) cards.push({
    kicker: 'Continue exploring', title: topViewed[0],
    text: `You keep coming back to ${topViewed[0]} (${topViewed[1]} views). Settle it head-to-head in the Compare Arena.`,
    href: `${HUB}?a=${encodeURIComponent(topViewed[0])}&b=PostgreSQL#comparator`, cta: 'Compare it →',
  });
  if (p.compares?.length) cards.push({
    kicker: 'Recent comparison', title: p.compares[0],
    text: 'Pick the comparison back up, or share the verdict link with your team.',
    href: `${HUB}#comparator`, cta: 'Back to the Arena →',
  });
  let savedJobs = 0;
  try { savedJobs = JSON.parse(storage()?.getItem('dv-saved-jobs') || '[]').length; } catch { /* noop */ }
  if (savedJobs) cards.push({
    kicker: 'Careers', title: `${savedJobs} saved job${savedJobs === 1 ? '' : 's'}`,
    text: 'Your shortlist is waiting — check match scores against your skills.',
    href: 'careers.html#jobs', cta: 'View shortlist →',
  });
  const topInterest = Object.entries(p.interests || {}).sort((a, b) => b[1] - a[1])[0];
  const interestCards = {
    ai: ['AI Verse', 'RAG builder, token lab and prompt patterns — pick up where you left off.', 'ai.html'],
    agents: ['Agentic AI Lab', 'Your agent blueprint is one guardrail away from shippable.', 'agents.html'],
    radar: ['AI & Market Radar', 'Fresh signals and free-credit changes since your last visit.', 'radar.html'],
    careers: ['Careers & Jobs', 'New openings land daily — see what matches your skills.', 'careers.html'],
    architecture: ['Architecture Builder', 'Keep designing: stacks, CAP and concept labs.', 'architecture.html'],
    learn: ['Missions', 'Flashcards, scored quiz and today’s daily challenge.', 'learn.html'],
  };
  if (topInterest && interestCards[topInterest[0]]) {
    const [title, text, href] = interestCards[topInterest[0]];
    cards.push({ kicker: 'Based on your exploring', title, text, href, cta: 'Continue →' });
  }
  if (p.searches?.length) cards.push({
    kicker: 'Last Guide question', title: '“' + p.searches[0].slice(0, 48) + (p.searches[0].length > 48 ? '…' : '') + '”',
    text: 'Re-run it in the Verse Guide or refine the constraints for a sharper pick.',
    href: `${HUB}#verse-guide`, cta: 'Ask again →',
  });
  return cards.slice(0, 4);
}

export function renderForYou() {
  const host = document.getElementById('forYouStrip');
  if (!host) return;
  const p = loadProfile();
  const cards = forYouCards(p);
  if (!cards.length) {
    host.innerHTML = `
      <div class="foryou-empty glass">
        <p><b>Your verse, personalised — privately.</b> Explore planets, take the quiz or ask the Guide and this strip learns what to surface next. Everything stays in your browser; nothing is sent anywhere.</p>
        <div class="chip-row">
          <a class="chip" href="${HUB}#verse-guide">Ask the Verse Guide</a>
          <a class="chip" href="${HUB}#quiz">60-second quiz</a>
          <a class="chip" href="${ROOT}careers.html">Latest jobs</a>
          <a class="chip" href="${ROOT}radar.html#free-credits">Free credits</a>
        </div>
      </div>`;
    return;
  }
  host.innerHTML = `
    <div class="foryou-grid">
      ${cards.map(c => `<a class="today-card glass" href="${escI(c.href)}">
        <span class="today-kicker">${escI(c.kicker)}</span><b>${escI(c.title)}</b>
        <span>${escI(c.text)}</span><span class="today-more">${escI(c.cta)}</span></a>`).join('')}
    </div>
    <p class="note" style="margin-top:.7rem">Personalised on-device from your exploring. <button type="button" class="link-btn" data-profile-reset>Reset my profile</button></p>`;
  host.querySelector('[data-profile-reset]')?.addEventListener('click', () => {
    resetProfile();
    renderForYou();
  });
}

const PAGE_INTERESTS = {
  'ai.html': 'ai', 'agents.html': 'agents', 'radar.html': 'radar',
  'careers.html': 'careers', 'architecture.html': 'architecture',
  'learn.html': 'learn', 'worlds.html': 'learn',
};

/** Track lightweight signals + render homepage intelligence surfaces. */
export function initIntelligence() {
  try {
    const page = (typeof location !== 'undefined' ? location.pathname.split('/').pop() : '') || 'index.html';
    if (PAGE_INTERESTS[page]) recordSignal('interest', PAGE_INTERESTS[page]);
    recordSignal('page', page);
    initVerseGuide();
    renderForYou();
    // Planet / card exploration signals (delegated, cheap).
    document.addEventListener('click', e => {
      const planet = e.target.closest?.('.galaxy-planet');
      if (planet?.dataset?.name) { recordSignal('view', planet.dataset.name); renderForYou(); }
    });
    const selA = document.getElementById('compareA');
    const selB = document.getElementById('compareB');
    if (selA && selB) {
      const track = () => {
        if (selA.value && selB.value && selA.value !== selB.value) {
          recordSignal('compare', `${selA.value} vs ${selB.value}`);
          recordSignal('view', selA.value);
          renderForYou();
        }
      };
      selA.addEventListener('change', track);
      selB.addEventListener('change', track);
    }
  } catch { /* intelligence must never break the site */ }
}

/** Render builder advice into a host element with fix buttons.
 *  onFix(fix) is supplied by the page to apply the change. */
export function renderAdvice(host, advice, onFix) {
  if (!host) return;
  host.innerHTML = `
    <div class="advice-panel" aria-live="polite">
      <h3 class="advice-title">Smart check</h3>
      ${advice.map((a, i) => `
        <div class="advice-item advice-${a.level}">
          <span class="advice-icon" aria-hidden="true">${a.level === 'warn' ? '⚠' : a.level === 'good' ? '✓' : '💡'}</span>
          <p>${escI(a.text)}${a.fix ? ` <button type="button" class="btn btn-sm btn-ghost" data-advice-fix="${i}">${escI(a.fix.label)}</button>` : ''}</p>
        </div>`).join('')}
    </div>`;
  host.querySelectorAll('[data-advice-fix]').forEach(btn =>
    btn.addEventListener('click', () => onFix?.(advice[+btn.dataset.adviceFix].fix)));
}

/** Apply a builder-advice one-click fix inside a root element.
 *  Targets: element id (check / value:X), "guard:<checkbox value>",
 *  or "<data-arch-key>:<value>" option buttons. */
export function applyAdviceFix(root, fix) {
  if (!root || !fix) return false;
  const fire = el => {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  if (fix.target.startsWith('guard:')) {
    const val = fix.target.slice(6);
    const box = [...root.querySelectorAll('input[type="checkbox"]')]
      .find(i => i.value === val);
    if (box) { box.checked = true; fire(box); return true; }
    return false;
  }
  if (fix.action === 'click' && fix.target.includes(':')) {
    const [key, val] = fix.target.split(':');
    const btn = root.querySelector(`[data-arch-key="${key}"][data-arch-val="${val}"]`);
    if (btn) { btn.click(); return true; }
    return false;
  }
  const el = root.querySelector('#' + fix.target) || document.getElementById(fix.target);
  if (!el) return false;
  if (fix.action === 'check') el.checked = true;
  else if (fix.action.startsWith('value:')) el.value = fix.action.slice(6);
  fire(el);
  return true;
}
