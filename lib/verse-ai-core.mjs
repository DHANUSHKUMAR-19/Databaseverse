/**
 * DatabaseVerse — Verse AI backend core (shared by all host adapters).
 *
 * Serverless, zero dependencies. Calls the Meta Model API
 * (https://api.meta.ai/v1, OpenAI-compatible Chat Completions) with the
 * key from the MODEL_API_KEY environment variable. The key never reaches
 * the browser and is never logged.
 *
 * Adapters: api/verse-ai.js (Vercel), netlify/functions/verse-ai.mjs,
 * functions/api/verse-ai.js (Cloudflare Pages). Each is a thin wrapper
 * around handleVerseAi() below.
 */

export const API_BASE = 'https://api.meta.ai/v1';
export const DEFAULT_MODEL = 'muse-spark-1.3';
export const MAX_MESSAGES = 12;
export const MAX_MESSAGE_CHARS = 4000;
export const MAX_BODY_BYTES = 32768;
export const RATE_LIMIT = { max: 20, windowMs: 60_000 }; // per IP, best-effort

const SITE_KNOWLEDGE = `DatabaseVerse (databaseverse.com) is a free, no-signup developer site:
- 23 databases across 7 systems (SQL, NoSQL, Graph, Vector, Time-Series, NewSQL, Embedded): PostgreSQL, MySQL, MariaDB, SQL Server, Oracle, SQLite, MongoDB, Redis, Couchbase, Amazon DynamoDB, Firebase Firestore, Neo4j, ArangoDB, TigerGraph, Pinecone, Weaviate, Qdrant, InfluxDB, TimescaleDB, CockroachDB, PlanetScale, DuckDB, Apache Cassandra.
- Pages: Databases hub with Verse Map + catalogue + Verse Guide recommender (/database/), Compare hub + 12 verdict-first "X vs Y" pages (/compare/), 8 "best database for" stack guides (/best-database-for/), printable cheat sheets for SQL/PostgreSQL/MongoDB/Redis (/cheatsheets/), Interview prep with DBMS topics, 8 SQL patterns, scaling ladder, 30-day plan (/interview.html), Playground with in-browser SQL/MongoDB/Redis + SQL explainer (/playground.html), AI Verse with RAG builder + token estimator + prompt lab (/ai.html), Agentic AI Lab with agent builder + blueprints (/agents.html), Radar with AI signals + free-credits tracker (/radar.html), Careers with real remote jobs + skill match (/careers.html), Architecture Builder + concept labs (/architecture.html), Tools (/tools.html), Learn/Missions with flashcards, scored quiz, daily mission, XP (/learn.html).
- When a DatabaseVerse page would help, cite it as a markdown link with its path.`;

const HONESTY = `Rules:
- Never invent job listings, free-credit/token offers, prices, benchmarks, or release claims. If asked about current offers/jobs, point to /radar.html or /careers.html and say to verify current terms there.
- Be specific and practical; prefer concrete trade-offs over hype. Keep answers focused (short paragraphs, lists, small code blocks). Use markdown.
- If unsure, say so. Do not claim to browse the web or know today's news.`;

export const MODES = {
  guide: {
    label: 'Verse Guide',
    system: `You are Verse Guide, DatabaseVerse's database-choice advisor. Recommend a primary database plus companions (cache, search, vector, analytics) with reasoning, trade-offs, and a confidence note. Ask at most one clarifying question only if the workload is truly unknowable; otherwise recommend.`,
  },
  sql: {
    label: 'SQL Tutor',
    system: `You are SQL Tutor. Explain, fix, optimise, or generate SQL (PostgreSQL-flavoured unless asked otherwise). Show the query in a code block, explain clause by clause in plain English, flag performance traps (SELECT *, missing WHERE on UPDATE/DELETE, leading-% LIKE, large OFFSET, functions on indexed columns), and suggest indexes. Point to /playground.html to run it.`,
  },
  interview: {
    label: 'Interview Coach',
    system: `You are Interview Coach for DBMS/SQL interviews. Two behaviours: when asked for a question, ask ONE question (joins, window functions, CTEs, normalisation, ACID, indexing, scaling) and wait for the answer. When the user answers, grade it: score /10, what was right, what was missing, and a model answer in 3-5 lines. Be encouraging and precise. Point to /interview.html for the 30-day plan.`,
  },
  agents: {
    label: 'Agent Architect',
    system: `You are Agent Architect. Design agentic AI systems: goal, tools, memory, autonomy level, guardrails, evals, failure modes, and a Plan→Act→Observe→Reflect loop. Output a compact blueprint (markdown, plus JSON when asked). Always include safety: approval gates for irreversible actions, sandboxing, audit logs, cost caps. Point to /agents.html to build it visually.`,
  },
  career: {
    label: 'Career Coach',
    system: `You are Career Coach for developers. Given skills/goals, give a concrete plan: skill gaps, a 30-60-90 day learning path using DatabaseVerse pages, portfolio project ideas, and interview prep. Never invent job listings or salaries; point to /careers.html for live openings and skill match.`,
  },
};

export const ACTIONS = {
  'recommend-stack': 'Respond with ONLY a JSON object: {"primary":{"name":"","why":""},"companions":[{"role":"","name":"","why":""}],"tradeoffs":[""],"confidence":0,"nextSteps":[""]} where confidence is 0-100.',
  'explain-sql': 'Explain the SQL clause by clause, then list performance tips. End with a corrected/improved query in a code block if applicable.',
  'interview-question': 'Ask exactly ONE interview question appropriate to the stated level/topic. Do not reveal the answer. End with "Take your time — answer in your own words."',
  'grade-answer': 'Grade the user\'s answer: score /10, strengths, gaps, and a concise model answer.',
  'agent-blueprint': 'Output a blueprint with sections: Goal, Tools, Memory, Autonomy, Guardrails, Evals, Loop, Risks. Then a JSON version in a code block.',
  'career-plan': 'Output a 30-60-90 day plan with weekly focus, DatabaseVerse pages to use, and one portfolio project per phase.',
};

export function systemPrompt(mode, action, context = {}) {
  const m = MODES[mode] || MODES.guide;
  const ctx = [];
  if (context.page) ctx.push(`User is on page: ${String(context.page).slice(0, 120)}`);
  if (context.database) ctx.push(`Selected database: ${String(context.database).slice(0, 80)}`);
  if (context.compare) ctx.push(`Comparing: ${String(context.compare).slice(0, 120)}`);
  if (context.query) ctx.push(`Playground query:\n${String(context.query).slice(0, 1500)}`);
  return [
    m.system,
    SITE_KNOWLEDGE,
    HONESTY,
    action && ACTIONS[action] ? `Task format: ${ACTIONS[action]}` : '',
    ctx.length ? `Context:\n${ctx.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}

export function validatePayload(body) {
  if (!body || typeof body !== 'object') return { error: 'JSON body required' };
  const mode = body.mode === undefined ? 'guide' : body.mode;
  if (!MODES[mode]) return { error: `Unknown mode: ${mode}` };
  const action = body.action || null;
  if (action && !ACTIONS[action]) return { error: `Unknown action: ${action}` };
  if (!Array.isArray(body.messages) || !body.messages.length) return { error: 'messages[] required' };
  if (body.messages.length > MAX_MESSAGES) return { error: `Too many messages (max ${MAX_MESSAGES})` };
  const messages = [];
  for (const msg of body.messages) {
    if (!msg || !['user', 'assistant'].includes(msg.role) || typeof msg.content !== 'string' || !msg.content.trim()) {
      return { error: 'Each message needs role user|assistant and non-empty content' };
    }
    if (msg.content.length > MAX_MESSAGE_CHARS) return { error: `Message too long (max ${MAX_MESSAGE_CHARS} chars)` };
    messages.push({ role: msg.role, content: msg.content });
  }
  const context = (body.context && typeof body.context === 'object') ? body.context : {};
  return { mode, action, messages, context };
}

/* Best-effort in-memory rate limit (per warm instance). For hard limits,
   put the host's WAF/rate-limit rules in front — see README. */
const buckets = new Map();
export function rateLimited(ip, now = Date.now()) {
  const key = ip || 'unknown';
  const hits = (buckets.get(key) || []).filter(t => now - t < RATE_LIMIT.windowMs);
  if (hits.length >= RATE_LIMIT.max) { buckets.set(key, hits); return true; }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) buckets.clear();
  return false;
}
export function _resetRateLimit() { buckets.clear(); }

export function parseStructured(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced ? fenced[1] : text).trim();
  try { return JSON.parse(candidate); } catch { return null; }
}

/**
 * Core handler. Returns { status, json } — adapters serialise.
 * opts: { method, body, env, fetchFn, ip, origin, host }
 */
export async function handleVerseAi({ method = 'POST', body = null, env = {}, fetchFn = fetch, ip = '', origin = '', host = '' } = {}) {
  const configured = Boolean(env.MODEL_API_KEY);
  const model = env.MUSE_MODEL || DEFAULT_MODEL;

  if (method === 'GET') {
    return { status: 200, json: { ok: true, configured, model: configured ? model : null, modes: Object.keys(MODES), actions: Object.keys(ACTIONS) } };
  }
  if (method !== 'POST') return { status: 405, json: { error: 'Method not allowed' } };

  // Same-origin only when Origin is present (browsers always send it on POST).
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return { status: 403, json: { error: 'Cross-origin requests are not allowed' } };
    } catch { return { status: 403, json: { error: 'Bad origin' } }; }
  }

  if (rateLimited(ip)) return { status: 429, json: { error: 'Too many requests — please wait a minute.' } };

  const v = validatePayload(body);
  if (v.error) return { status: 400, json: { error: v.error } };

  if (!configured) {
    return { status: 503, json: { error: 'Verse AI backend is not configured yet (MODEL_API_KEY missing). The site runs in on-device mode.', configured: false } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  let res;
  try {
    res = await fetchFn(`${API_BASE}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.MODEL_API_KEY}` },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: systemPrompt(v.mode, v.action, v.context) }, ...v.messages],
        temperature: 0.6,
        max_tokens: 1200,
      }),
    });
  } catch (err) {
    return { status: 502, json: { error: err?.name === 'AbortError' ? 'Muse API timed out — try again.' : 'Could not reach the Muse API.' } };
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try { data = await res.json(); } catch { /* non-JSON upstream */ }
  if (!res.ok) {
    const status = res.status === 401 || res.status === 403 ? 502 : res.status === 429 ? 429 : 502;
    return { status, json: { error: res.status === 429 ? 'Muse API rate limit — try again shortly.' : 'Muse API error — check MODEL_API_KEY / MUSE_MODEL on the server.' } };
  }
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) return { status: 502, json: { error: 'Empty reply from Muse API.' } };

  const out = { reply, model: data.model || model, mode: v.mode, usage: data.usage || null };
  if (v.action) {
    const structured = parseStructured(reply);
    if (structured) out.structured = structured;
  }
  return { status: 200, json: out };
}
