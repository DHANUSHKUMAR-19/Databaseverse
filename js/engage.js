/**
 * js/engage.js — Cmd+K global search across databases, glossary,
 * interview questions, tools and pages. Vanilla, no dependencies.
 */
'use strict';
import { DB_META } from './db-data.js';
import { GLOSSARY, IQA } from './learn.js';
import { UNI_INDEX } from './universe.js';
import { AI_INDEX } from './ai.js';
import { AGENT_INDEX } from './agents.js';
import { RADAR_INDEX } from './radar.js';
import { CAREERS_INDEX } from './careers.js';
import { LAB_INDEX } from './labs.js';
import { searchScore, loadRecentSearches, recordRecentSearch, recordSignal } from './intelligence.js';

const TOOLS = [
  ['Schema Designer', 'Generate CREATE TABLE DDL', 'schema'],
  ['Connection Builder', 'Connection strings + snippets', 'connstr'],
  ['Regex Tester', 'Test regular expressions live', 'regex'],
  ['JSON Path', 'Evaluate JSONPath expressions', 'jsonpath'],
  ['Data Types', 'Type cheatsheet by dialect', 'datatypes'],
  ['Index Advisor', 'Suggest indexes from a query', 'indexadv'],
];

const ROOT_PREFIX = /\/(database|compare|best-database-for|cheatsheets)\//.test(location.pathname) ? '../' : '';
const rootHref = h => ROOT_PREFIX && !/^(https?:|#|\.\.\/)/.test(h) ? ROOT_PREFIX + h : h;
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildIndex() {
  const items = [];
  Object.entries(DB_META).forEach(([name, m]) => items.push({
    group: 'Databases', title: name,
    sub: `${m.cat} · ${m.useCase}`,
    hay: `${name} ${m.cat} ${m.useCase} ${m.query} ${m.pros}`.toLowerCase(),
    href: `database/index.html?db=${encodeURIComponent(name)}#databases`,
  }));
  GLOSSARY.forEach(g => items.push({
    group: 'Glossary', title: g.term, sub: g.def,
    hay: `${g.term} ${g.def} ${g.tags.join(' ')}`.toLowerCase(),
    href: `learn.html?tab=glossary&q=${encodeURIComponent(g.term)}`,
  }));
  IQA.forEach(i => items.push({
    group: 'Interview Q&A', title: i.q, sub: `${i.diff} · ${i.tags.join(', ')}`,
    hay: `${i.q} ${i.a} ${i.tags.join(' ')}`.toLowerCase(),
    href: `learn.html?tab=interview&q=${encodeURIComponent(i.q)}`,
  }));
  TOOLS.forEach(([title, sub, tool]) => items.push({
    group: 'Tools', title, sub,
    hay: `${title} ${sub}`.toLowerCase(),
    href: `tools.html?tool=${tool}`,
  }));
  [
    ['Playground', 'Run SQL, MongoDB and Redis in the browser', 'playground.html'],
    ['AI Verse', 'LLMs, RAG, embeddings, agents and evals', 'ai.html'],
    ['Agentic AI Lab', 'Build your agent blueprint', 'agents.html'],
    ['AI & Market Radar', 'Fresh AI signals and free credits, daily', 'radar.html'],
    ['Careers & Jobs Hub', 'Latest dev, data and AI openings', 'careers.html'],
    ['Developer Worlds', 'System design, APIs, DevOps and paths', 'worlds.html'],
    ['Architecture Builder', 'Design your stack + concept labs', 'architecture.html'],
    ['Comparator', 'Compare any two databases head-to-head', 'database/index.html#comparator'],
    ['Decision quiz', 'Which database fits your project?', 'database/index.html?quiz=start#quiz'],
    ['Benchmarks', 'Illustrative performance comparisons', 'learn.html?tab=benchmarks'],
    ['Migration guides', 'Step-by-step migration playbooks', 'learn.html?tab=migrations'],
    ['Interview Prep', 'DBMS topics, SQL patterns, scaling ladder, 30-day plan', 'interview.html'],
    ['SQL Cheat Sheet', 'Printable SQL one-pager with runnable examples', 'cheatsheets/sql.html'],
    ['PostgreSQL Cheat Sheet', 'JSONB, upserts, full-text search, psql essentials', 'cheatsheets/postgresql.html'],
    ['MongoDB Cheat Sheet', 'Find, aggregation pipeline, indexes — printable', 'cheatsheets/mongodb.html'],
    ['Redis Cheat Sheet', 'Data structures, cache-aside, rate limiting — printable', 'cheatsheets/redis.html'],
    ['All comparisons', 'PostgreSQL vs MySQL and 11 more verdict-first head-to-heads', 'compare/index.html'],
    ['All 23 databases', 'When to use each database, with verdicts', 'database/index.html'],
    ['Best database for…', 'Recommended stacks for SaaS, AI/RAG, chat, fintech and more', 'best-database-for/index.html'],
  ].forEach(([title, sub, href]) => items.push({
    group: 'Pages', title, sub, hay: `${title} ${sub}`.toLowerCase(), href,
  }));
  [...UNI_INDEX, ...AI_INDEX, ...AGENT_INDEX, ...RADAR_INDEX, ...CAREERS_INDEX, ...LAB_INDEX].forEach(it => items.push(it));
  return items;
}

export function initGlobalSearch() {
  if (document.getElementById('gsOverlay')) return;
  const index = buildIndex();

  // Nav search button (injected so every page gets it from one place)
  const navRight = document.querySelector('.nav-right');
  if (navRight) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-search-btn';
    btn.setAttribute('aria-label', 'Search everything (Ctrl+K)');
    btn.innerHTML = '<span aria-hidden="true">&#9740;</span><span class="nav-search-label">Search</span><kbd class="nav-search-kbd">Ctrl K</kbd>';
    btn.addEventListener('click', open);
    navRight.insertBefore(btn, navRight.firstChild);
  }

  const overlay = document.createElement('div');
  overlay.id = 'gsOverlay';
  overlay.className = 'gs-overlay hidden';
  overlay.innerHTML = `
    <div class="gs-dialog" role="dialog" aria-modal="true" aria-label="Search DatabaseVerse">
      <div class="gs-input-row">
        <span aria-hidden="true">&#9740;</span>
        <input id="gsInput" type="search" placeholder="Search anything — try “cheap cache”, “free credits”, “jobs”, “rag”..."
               aria-label="Search databases, glossary, questions and tools" autocomplete="off" />
        <kbd>esc</kbd>
      </div>
      <div class="gs-results" id="gsResults" role="listbox" aria-label="Search results"></div>
      <div class="gs-foot"><span>&uarr;&darr; navigate</span><span>&crarr; open</span><span>esc close</span></div>
    </div>`;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('#gsInput');
  const resultsEl = overlay.querySelector('#gsResults');
  let results = [];
  let active = 0;
  let lastFocus = null;

  const SUGGESTED = [
    { group: 'Suggested actions', title: 'Ask the Verse Guide', sub: 'Describe your app, get a ranked database pick', hay: 'verse guide recommend database', href: 'database/index.html#verse-guide' },
    { group: 'Suggested actions', title: 'Find my database — 60s quiz', sub: 'Four questions, one verdict', hay: 'quiz recommend database', href: 'database/index.html#quiz' },
    { group: 'Suggested actions', title: 'Free tokens & credits', sub: 'Official free-tier tracker', hay: 'free credits tokens', href: 'radar.html#free-credits' },
    { group: 'Suggested actions', title: 'Latest jobs', sub: 'Backend, data, AI and DevOps openings', hay: 'jobs careers openings', href: 'careers.html' },
    { group: 'Suggested actions', title: 'Build an agent', sub: 'Agent blueprint with guardrails', hay: 'agent builder blueprint', href: 'agents.html' },
    { group: 'Suggested actions', title: 'RAG Pipeline Builder', sub: 'Chunk, embed, retrieve, re-rank', hay: 'rag pipeline builder', href: 'ai.html#rag-builder' },
  ];

  function highlight(text, q) {
    let out = esc(text);
    const terms = q.trim().toLowerCase().split(/\s+/).filter(t => t.length >= 2);
    for (const t of terms) {
      const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      out = out.replace(re, '<mark>$1</mark>');
    }
    return out;
  }

  function render(q) {
    const query = q.trim().toLowerCase();
    if (!query) {
      const recents = loadRecentSearches().map(r => ({
        group: 'Recent searches', title: r, sub: 'Search again', hay: r.toLowerCase(), href: '#', recent: r,
      }));
      results = [...recents, ...SUGGESTED,
        ...index.filter(it => it.group === 'Pages').slice(0, 6)];
    } else {
      const scored = index
        .map(it => ({ it, score: searchScore(query, it) }))
        .filter(x => x.score >= 40)
        .sort((a, b) => b.score - a.score);
      // Group by best-scoring group first, items ranked within group.
      const groupOrder = [];
      scored.forEach(x => { if (!groupOrder.includes(x.it.group)) groupOrder.push(x.it.group); });
      results = groupOrder.flatMap(g => scored.filter(x => x.it.group === g).map(x => x.it)).slice(0, 30);
    }
    active = 0;
    if (!results.length) {
      resultsEl.innerHTML = `<div class="gs-empty">No matches for &ldquo;${esc(q)}&rdquo;. Try “cheap cache”, “free credits”, a database name, or ask the <a href="${ROOT_PREFIX}database/index.html#verse-guide">Verse Guide</a>.</div>`;
      return;
    }
    let lastGroup = '';
    resultsEl.innerHTML = results.map((it, i) => {
      const head = it.group !== lastGroup ? `<div class="gs-group">${esc(it.group)}</div>` : '';
      lastGroup = it.group;
      return `${head}<a class="gs-item${i === active ? ' active' : ''}" role="option" aria-selected="${i === active}"
        data-i="${i}" href="${esc(rootHref(it.href))}"${it.recent ? ` data-recent="${esc(it.recent)}"` : ''}>
        <span class="gs-item-title">${highlight(it.title, q)}</span>
        <span class="gs-item-sub">${highlight(it.sub, q)}</span></a>`;
    }).join('');
    resultsEl.querySelectorAll('.gs-item').forEach(el => {
      el.addEventListener('mouseenter', () => setActive(parseInt(el.dataset.i, 10)));
      el.addEventListener('click', e => {
        if (el.dataset.recent) {
          e.preventDefault();
          input.value = el.dataset.recent;
          render(input.value);
          input.focus();
          return;
        }
        if (input.value.trim()) {
          recordRecentSearch(input.value);
          try { recordSignal('search', input.value.trim()); } catch { /* optional */ }
        }
      });
    });
  }

  function setActive(i) {
    active = Math.max(0, Math.min(i, results.length - 1));
    resultsEl.querySelectorAll('.gs-item').forEach(el => {
      const on = parseInt(el.dataset.i, 10) === active;
      el.classList.toggle('active', on);
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function open() {
    lastFocus = document.activeElement;
    overlay.classList.remove('hidden');
    input.value = '';
    render('');
    input.focus();
  }
  function close() {
    overlay.classList.add('hidden');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  const isOpen = () => !overlay.classList.contains('hidden');

  input.addEventListener('input', () => render(input.value));
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  overlay.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') {
      const it = results[active];
      if (it && it.recent) { e.preventDefault(); input.value = it.recent; render(input.value); }
      else if (it) {
        e.preventDefault();
        if (input.value.trim()) recordRecentSearch(input.value);
        location.href = rootHref(it.href);
      }
    } else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });

  document.addEventListener('keydown', e => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select'
      || document.activeElement?.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      isOpen() ? close() : open();
    } else if (e.key === '/' && !typing && !isOpen()) {
      e.preventDefault();
      open();
    }
  });
}
