/**
 * DatabaseVerse — Verse AI assistant (frontend).
 *
 * Floating Apple-Glass launcher + panel, sitewide. Talks to /api/verse-ai
 * (serverless backend powered by Muse via the Meta Model API) when the
 * backend reports configured:true. Otherwise runs fully on-device using
 * the intelligence layer — labelled honestly either way.
 */
import { recommendDatabases, explainSql } from './intelligence.js';

export const VERSE_AI_MODES = {
  guide: {
    label: 'Verse Guide', icon: '◎',
    blurb: 'Which database should you choose?',
    prompts: ['Realtime chat for 1M users, low budget', 'AI chatbot over my documents (RAG)', 'Fintech ledger, strict consistency', 'IoT sensor data, time-series queries'],
    action: 'recommend-stack',
  },
  sql: {
    label: 'SQL Tutor', icon: '⌘',
    blurb: 'Explain, fix or write SQL.',
    prompts: ['Explain: SELECT u.name, COUNT(*) FROM users u JOIN orders o ON o.user_id=u.id GROUP BY u.name', 'Write a query: top 5 customers by revenue this month', 'Why is my LIKE %search% query slow?'],
    action: 'explain-sql',
  },
  interview: {
    label: 'Interview Coach', icon: '◆',
    blurb: 'Practice DBMS/SQL interviews.',
    prompts: ['Ask me a SQL joins question', 'Ask me a normalisation question', 'Ask me a hard window-functions question'],
    action: 'interview-question',
  },
  agents: {
    label: 'Agent Architect', icon: '✦',
    blurb: 'Design an agentic AI system.',
    prompts: ['Design a support agent with guardrails', 'Multi-agent research system blueprint', 'Agent that books meetings safely'],
    action: 'agent-blueprint',
  },
  career: {
    label: 'Career Coach', icon: '↗',
    blurb: 'Skills, roadmap, job readiness.',
    prompts: ['I know JavaScript — plan to backend + databases', '30-60-90 plan for SQL interview prep', 'What should I learn after PostgreSQL?'],
    action: 'career-plan',
  },
};

const escVai = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Minimal safe markdown: code blocks, inline code, bold, links, lists, headings. */
export function renderMarkdown(text) {
  const blocks = String(text || '').split(/```(\w*)\n?([\s\S]*?)```/g);
  let html = '';
  for (let i = 0; i < blocks.length; i += 3) {
    html += renderText(blocks[i] || '');
    if (blocks[i + 2] !== undefined) html += `<pre class="vai-code"><code>${escVai(blocks[i + 2].replace(/\n$/, ''))}</code></pre>`;
  }
  return html;
}
function inline(s) {
  return escVai(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[^\s)]+|https:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
}
function renderText(text) {
  const lines = text.split('\n');
  let html = '', inList = false;
  for (const line of lines) {
    const li = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
    const h = line.match(/^#{1,3}\s+(.*)/);
    if (li) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inline(li[1])}</li>`; continue; }
    if (inList) { html += '</ul>'; inList = false; }
    if (h) html += `<h4>${inline(h[1])}</h4>`;
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  if (inList) html += '</ul>';
  return html;
}

/* ── On-device fallback answers (no backend / no key) ── */
const INTERVIEW_BANK = [
  'Explain the difference between WHERE and HAVING, with an example where swapping them changes the result.',
  'A table has 10M orders. Write a query for the second-highest order value per customer. Which window function helps, and why not LIMIT/OFFSET?',
  'What is normalisation? When would you deliberately denormalise, and what do you pay for it?',
  'Explain ACID with a bank-transfer example. Which property does eventual consistency relax?',
  'Your query filters on LOWER(email) and got slow after adding an index on email. Why, and how do you fix it?',
];
let interviewIdx = 0;

export function onDeviceAnswer(mode, text, context = {}) {
  const t = String(text || '').trim();
  if (mode === 'sql') {
    const sqlMatch = t.match(/(SELECT|INSERT|UPDATE|DELETE|CREATE|WITH)\b[\s\S]*/i);
    if (sqlMatch) {
      const ex = explainSql(sqlMatch[0]);
      const clauses = ex.clauses.map(c => `- **${c.clause}** — ${c.meaning}`).join('\n');
      const tips = ex.tips.length ? `\n\n**Tips**\n${ex.tips.map(x => `- ${x}`).join('\n')}` : '';
      return `${ex.summary}\n\n${clauses}${tips}\n\nRun it in the [Playground](/playground.html).`;
    }
    if (/like/i.test(t)) return 'A `LIKE` pattern with a leading `%` (e.g. `LIKE \'%search%\'`) cannot use a normal B-tree index, because the index is sorted by the first characters and yours are unknown — so the database scans every row. Fixes: prefix search (`LIKE \'search%\'`) if that fits, a trigram index (PostgreSQL `pg_trgm`), or full-text search. Try it in the [Playground](/playground.html).';
    if (/top \d+|revenue|customers/i.test(t)) return 'Here is a solid starting point:\n\n```sql\nSELECT c.id, c.name, SUM(o.amount) AS revenue\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nWHERE o.created_at >= date_trunc(\'month\', now())\nGROUP BY c.id, c.name\nORDER BY revenue DESC\nLIMIT 5;\n```\n\n`WHERE` filters before grouping, `SUM` aggregates per customer, `ORDER BY … DESC LIMIT 5` keeps the top five. Add an index on `orders(customer_id, created_at)` as data grows. Run it in the [Playground](/playground.html).';
    return 'Paste a query and I will explain it clause by clause on-device — or ask me to write one (e.g. “top 5 customers by revenue”). For deeper tutoring, the Muse backend adds full SQL coaching once configured.';
  }
  if (mode === 'interview') {
    if (/ask|question|quiz/i.test(t) || t.length < 25) {
      const q = INTERVIEW_BANK[interviewIdx++ % INTERVIEW_BANK.length];
      return `**Interview question**\n\n${q}\n\nTake your time — answer in your own words, then ask me to grade it. More in [Interview prep](/interview.html).`;
    }
    return 'Good attempt. On-device grading is limited, so self-check against this rubric: **correctness** (right mechanism named), **example** (concrete query/scenario), **trade-off** (when it breaks or costs). A strong answer hits all three in under two minutes. Compare with the model answers in [Interview prep](/interview.html), or ask me another question.';
  }
  if (mode === 'agents') {
    return `**Agent blueprint (on-device starter)** for: ${t || 'your agent'}\n\n- **Goal** — one measurable outcome, with a stop condition.\n- **Tools** — smallest set that can do the job; read-only by default, write tools behind approval.\n- **Memory** — short-term context + a durable store (PostgreSQL for state, vector store for retrieval).\n- **Autonomy** — start supervised; raise only with eval evidence.\n- **Guardrails** — sandbox, audit log, cost cap, human approval for irreversible actions.\n- **Loop** — Plan → Act → Observe → Reflect, max steps enforced.\n- **Evals** — golden tasks run on every prompt/tool change.\n\nBuild it visually in the [Agentic AI Lab](/agents.html).`;
  }
  if (mode === 'career') {
    return `**30-60-90 starter plan (on-device)**\n\n- **Days 1-30** — SQL fluency: joins, aggregation, window functions. Use [Interview prep](/interview.html) + daily [Playground](/playground.html) reps. Ship one project on PostgreSQL.\n- **Days 31-60** — Depth: indexing, transactions, one NoSQL/cache (Redis or MongoDB) via [Compare](/compare/). Add the [SQL cheat sheet](/cheatsheets/sql.html) to your desk.\n- **Days 61-90** — System design + portfolio: [Architecture](/architecture.html) labs, a public write-up, then match skills to live roles in [Careers](/careers.html).\n\nTell me your current skills for a tighter plan once the Muse backend is live.`;
  }
  // guide (default): real recommender from the intelligence layer
  const rec = recommendDatabases(t || 'general web app');
  const top = rec.results[0];
  const lines = rec.results.map((r, i) =>
    `${i + 1}. **${r.name}** — ${r.confidence}% fit. ${r.reasons[0] || ''} Trade-off: ${r.tradeoffs[0] || ''}`);
  const stack = rec.stack.map(s => `- **${s.role}: ${s.name}** — ${s.why}`).join('\n');
  return `For “${t || 'a general web app'}”, my pick is **${top.name}**.\n\n${lines.join('\n')}\n\n**Suggested stack**\n${stack}\n\nExplore the [Verse Map](/database/) or compare finalists in the [Compare Arena](/compare/).`;
}

function pageContext() {
  const ctx = { page: document.title || location.pathname };
  const detail = document.querySelector('.galaxy-detail-name');
  if (detail?.textContent?.trim()) ctx.database = detail.textContent.trim();
  const a = document.getElementById('compareA')?.value;
  const b = document.getElementById('compareB')?.value;
  if (a && b) ctx.compare = `${a} vs ${b}`;
  const q = document.getElementById('editor-sql')?.value;
  if (q?.trim()) ctx.query = q.trim();
  return ctx;
}

let state = null;

export function initVerseAi() {
  if (document.getElementById('verseAiLauncher')) return;
  state = { mode: 'guide', history: [], configured: null, busy: false };

  const wrap = document.createElement('div');
  wrap.className = 'vai';
  wrap.innerHTML = `
    <button id="verseAiLauncher" class="vai-launcher" aria-haspopup="dialog" aria-expanded="false" aria-controls="verseAiPanel">
      <span class="vai-orb" aria-hidden="true">✦</span><span class="vai-launcher-label">Verse AI</span>
    </button>
    <section id="verseAiPanel" class="vai-panel" role="dialog" aria-modal="false" aria-label="Verse AI assistant" hidden>
      <header class="vai-head">
        <div>
          <strong>Verse AI</strong>
          <span id="vaiStatus" class="vai-status">Checking backend…</span>
        </div>
        <div class="vai-head-actions">
          <button type="button" id="vaiClear" class="vai-icon-btn" aria-label="Clear chat" title="Clear chat">↺</button>
          <button type="button" id="vaiClose" class="vai-icon-btn" aria-label="Close Verse AI" title="Close (Esc)">✕</button>
        </div>
      </header>
      <nav class="vai-modes" aria-label="Verse AI agents">
        ${Object.entries(VERSE_AI_MODES).map(([id, m]) =>
          `<button type="button" class="vai-mode" data-vai-mode="${id}" aria-pressed="${id === 'guide'}"><span aria-hidden="true">${m.icon}</span> ${m.label}</button>`).join('')}
      </nav>
      <p id="vaiBlurb" class="vai-blurb"></p>
      <div id="vaiMessages" class="vai-messages" aria-live="polite"></div>
      <div id="vaiPrompts" class="vai-prompts"></div>
      <form id="vaiForm" class="vai-form">
        <label class="sr-only" for="vaiInput">Ask Verse AI</label>
        <textarea id="vaiInput" rows="2" maxlength="4000" placeholder="Ask Verse AI…"></textarea>
        <button type="submit" id="vaiSend" class="vai-send">Send</button>
      </form>
      <p class="vai-foot" id="vaiFoot">On-device answers use DatabaseVerse intelligence. No data leaves your browser in on-device mode.</p>
    </section>`;
  document.body.appendChild(wrap);

  const $ = id => document.getElementById(id);
  const panel = $('verseAiPanel'), launcher = $('verseAiLauncher');

  function setMode(mode) {
    state.mode = mode;
    wrap.querySelectorAll('[data-vai-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vaiMode === mode)));
    $('vaiBlurb').textContent = VERSE_AI_MODES[mode].blurb;
    $('vaiPrompts').innerHTML = VERSE_AI_MODES[mode].prompts
      .map(p => `<button type="button" class="vai-prompt">${escVai(p)}</button>`).join('');
    wrap.querySelectorAll('.vai-prompt').forEach(b => b.addEventListener('click', () => { $('vaiInput').value = b.textContent; send(); }));
  }

  function addMessage(role, text) {
    const el = document.createElement('div');
    el.className = `vai-msg vai-msg-${role}`;
    el.innerHTML = role === 'assistant'
      ? `<div class="vai-msg-body">${renderMarkdown(text)}</div><button type="button" class="vai-copy">Copy</button>`
      : `<div class="vai-msg-body">${escVai(text)}</div>`;
    el.querySelector('.vai-copy')?.addEventListener('click', async e => {
      try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Copy failed'; }
      setTimeout(() => { e.target.textContent = 'Copy'; }, 1600);
    });
    $('vaiMessages').appendChild(el);
    $('vaiMessages').scrollTop = $('vaiMessages').scrollHeight;
    return el;
  }

  async function checkBackend() {
    try {
      const res = await fetch('/api/verse-ai', { method: 'GET' });
      const data = await res.json();
      state.configured = Boolean(data.configured);
      state.model = data.model || null;
    } catch { state.configured = false; }
    $('vaiStatus').textContent = state.configured ? `Powered by Muse · ${state.model}` : 'On-device mode';
    $('vaiFoot').textContent = state.configured
      ? 'Powered by Muse via the Meta Model API. Answers can be wrong — verify before shipping.'
      : 'On-device mode: answers use DatabaseVerse intelligence in your browser. Connect the Muse backend for full AI (see README).';
  }

  async function send() {
    const input = $('vaiInput');
    const text = input.value.trim();
    if (!text || state.busy) return;
    input.value = '';
    addMessage('user', text);
    state.history.push({ role: 'user', content: text });
    state.busy = true;
    $('vaiSend').disabled = true;
    const typing = addMessage('assistant', '…');
    typing.classList.add('vai-typing');
    let reply = null;
    if (state.configured) {
      try {
        const res = await fetch('/api/verse-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: state.mode,
            action: VERSE_AI_MODES[state.mode].action,
            messages: state.history.slice(-12),
            context: pageContext(),
          }),
        });
        const data = await res.json();
        if (res.ok && data.reply) reply = data.reply;
        else if (data.configured === false) { state.configured = false; checkBackend(); }
      } catch { /* fall through to on-device */ }
    }
    if (!reply) reply = onDeviceAnswer(state.mode, text, pageContext());
    typing.remove();
    addMessage('assistant', reply);
    state.history.push({ role: 'assistant', content: reply });
    state.busy = false;
    $('vaiSend').disabled = false;
    input.focus();
  }

  function open(mode) {
    if (mode && VERSE_AI_MODES[mode]) setMode(mode);
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    if (!state.history.length) {
      addMessage('assistant', `Hi, I'm **Verse AI** — five agents in one panel: Guide, SQL Tutor, Interview Coach, Agent Architect, Career Coach. Pick an agent or just ask.`);
    }
    $('vaiInput').focus();
  }
  function close() {
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  }

  launcher.addEventListener('click', () => (panel.hidden ? open() : close()));
  $('vaiClose').addEventListener('click', close);
  $('vaiClear').addEventListener('click', () => { state.history = []; $('vaiMessages').innerHTML = ''; });
  wrap.querySelectorAll('[data-vai-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.vaiMode)));
  $('vaiForm').addEventListener('submit', e => { e.preventDefault(); send(); });
  $('vaiInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) close();
  });
  document.querySelectorAll('[data-verse-ai-open]').forEach(el =>
    el.addEventListener('click', () => open(el.dataset.verseAiOpen || 'guide')));

  setMode('guide');
  checkBackend();
  return { open, close, setMode };
}
