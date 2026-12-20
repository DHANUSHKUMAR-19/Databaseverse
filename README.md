# DatabaseVerse

**Choose. Practice. Ship.** DatabaseVerse helps developers and students choose
the right database (23, with verdicts), prove it in the browser (live SQL /
MongoDB / Redis playground), and prepare for DBMS/SQL interviews — free, no
signup. AI, agents, radar and careers are expansion wings around the database
core. Strategy, research and monetisation roadmap: [`STRATEGY.md`](STRATEGY.md).

## Site map (true multipage)

| Page | What it is | Interactive |
|---|---|---|
| `index.html` | Flagship home — 'Choose the right database. Prove it in your browser.' + working workload demo, proof strip, persona paths, Verse Guide, decision pages, Verse Map, catalogue, Compare Arena, quiz, methodology + labelled sponsor slot | Demo chips, Guide, galaxy, comparator, quiz |
| `interview.html` | Interview Prep hub — DBMS core topics, 8 SQL patterns, scaling ladder, 30-day plan | Links into playground/quiz/cheat sheets |
| `database/<slug>.html` ×23 + hub | Per-database verdict pages (generated) | — |
| `compare/<a>-vs-<b>.html` ×12 + hub | Curated verdict-first comparisons (generated) | Deep-links into Compare Arena |
| `best-database-for/<slug>.html` ×8 + hub | Recommended stacks by use case (generated) | — |
| `cheatsheets/*.html` ×4 + hub | Printable SQL/PostgreSQL/MongoDB/Redis one-pagers (generated) | Runnable playground links |
| `ai.html` | AI Verse — LLMs, RAG, embeddings, evals, multimodal | AI galaxy filter, RAG Pipeline Builder, Token & Cost Estimator, Prompt Lab, Model Explorer |
| `agents.html` | Agentic AI Lab | Build-your-agent blueprint generator (Markdown/JSON), 6 recipes, safety & evals checklist |
| `radar.html` | AI & Market Radar | Searchable/filterable signals, free tokens & credits tracker, signal heat, timeline — auto-updated daily |
| `careers.html` | Careers & Jobs Hub | Real listings with search/filters/save shortlist, career kit — auto-updated daily |
| `worlds.html` | Developer Worlds + Learning Paths | 7 worlds with mini-challenges, 4 paths with saved progress + XP |
| `architecture.html` | Architecture Builder & Concept Labs | Stack diagram generator, CAP, B-tree, JOIN and cache simulators |
| `playground.html` | Playground Labs | Real SQLite WASM + MongoDB/Redis simulators |
| `tools.html` | Developer Tools | Schema Designer, Conn Builder, Regex, JSONPath, Data Types, Index Advisor |
| `learn.html` | Missions | Glossary flashcards, scored interview quiz, benchmarks, migrations |

**Obsidian Liquid Light** identity (`css/liquid.css` + `css/tokens.css`):
near-black canvas, pearl editorial type (Inter Tight + Instrument Serif
italic accents), chartreuse/coral/ice liquid accents, specular glass,
floating pill mega-menu nav (Explore / AI / Build / Learn), liquid themes
(Obsidian/Ember/Lagoon/Pearl), cinematic motion with
`prefers-reduced-motion` support, Cmd+K search across every page, shareable
URL state. Vanilla HTML/CSS/JS ES modules, no dependencies.

## ✦ Intelligence layer (on-device, explainable)

`js/intelligence.js` + `css/intelligence.css` make the site smarter with
deterministic client-side logic — no backend, no model calls, nothing
leaves the browser:

- **Verse Guide** (homepage): describe your app in plain English
  (“realtime chat for 1M users, low budget”) → intent signals are parsed
  and scored against each database's known strengths → ranked picks with
  reasoning, trade-offs, confidence and a suggested stack.
- **For You** (homepage): a private localStorage profile (planets viewed,
  compares, quiz verdict, saved jobs, interests) surfaces next steps;
  one-click reset, graceful empty state.
- **Smart Cmd+K**: fuzzy matching (typos OK), synonyms/intent
  (“cheap cache” → Redis, “free credits”, “jobs”), recent searches,
  suggested actions, grouped results with match highlighting.
- **Explained verdicts**: Compare Arena “Choose X if… / Choose Y if…”
  with dimension scores; quiz result explains why + runner-up.
- **Careers match**: pick skill chips → match % + reasons per opening,
  sort by match, skill-gap suggestions linked to learning paths.
- **Radar relevance**: “For you” ranking with why-this explanations.
- **Builder smart checks**: RAG / Agent / Architecture builders warn on
  risky configs (top-k bloat, autonomy without guardrails, fintech+speed)
  with one-click fixes.
- **SQL explainer** (Playground): clause-by-clause plain English + tips
  (SELECT *, missing WHERE on DELETE, OFFSET pagination…).

## 🤖 The update bot — latest stuff, automatically

So nobody has to babysit freshness:

- **`scripts/update-verse.mjs`** (Node 18+, zero dependencies) fetches:
  - **Jobs** from public APIs: [Remotive](https://remotive.com/api/remote-jobs),
    [Arbeitnow](https://www.arbeitnow.com/api/job-board-api) and
    [Remote OK](https://remoteok.com/api) (linked back + attributed per its API terms).
    Normalizes, dedupes, expires listings older than 45 days, caps at 36.
  - **Radar signals** from [Hacker News (Algolia)](https://hn.algolia.com/api)
    and [arXiv cs.AI](https://arxiv.org/list/cs.AI/recent), dated and source-linked.
  - Writes `js/jobs-data.js` + `js/radar-data.js`, bumps `lastUpdated`, appends
    an update-log line. **Safety:** if every job source fails it exits non-zero
    and leaves existing data untouched — never an empty hub.
  - **Free credits/tokens are never invented or scraped.** Curated radar entries
    (`curated`/`evergreen`) are preserved untouched for human review; an offer
    amount is only published after reading it on the provider's official page.
- **`.github/workflows/update-verse.yml`** runs it daily (03:30 UTC ≈ 09:00 IST)
  plus manual `workflow_dispatch`, committing refreshed data only if changed,
  with least-privilege `contents: write` and a concurrency guard.

### Activate after publish
1. Merge `dev` → `main` and push to GitHub.
2. In the repo: **Settings → Actions → General** → allow Actions (and workflow
   write permissions if prompted).
3. **Actions tab → “Update Verse (Jobs + Radar)” → Run workflow** once to verify.
4. Deploy as usual; the daily commits keep Jobs + Radar fresh automatically.
   (Until merge + Actions are enabled, the bot is ready but not live.)

### Run manually / add curated entries
```bash
node scripts/update-verse.mjs --dry-run   # preview, writes nothing
node scripts/update-verse.mjs             # refresh data files
```
Curated radar entries live in `js/radar-data.js`: add an entry with an official
`source.url`, verification `date`, and `curated: true`; the bot preserves it.
Alternative: a scheduled Muse task can run the same script / review curated
offers weekly if you prefer a human-in-the-loop cadence.

## Structure

```
├── index/ai/agents/radar/careers/worlds/architecture/playground/tools/learn.html
├── 404.html · favicon.svg · robots.txt · sitemap.xml
├── css/  tokens · base · home · playground · tools · learn · engage · motion · universe · pages (glass multipage system)
├── js/   nav · db-data · home · playground · tools · learn · engage (Cmd+K)
│         motion · universe (worlds/builder/labs/paths) · ai · agents · labs
│         radar-data + radar · jobs-data + careers · datalayer
├── scripts/update-verse.mjs          🤖 daily Jobs + Radar refresh
└── .github/workflows/update-verse.yml
```

## Deploy / preview

Any static host (Vercel, Netlify, GitHub Pages, Cloudflare Pages). No build step.

```bash
python3 -m http.server 8000   # local preview → http://localhost:8000/
```

## Testing

Functional test suite (jsdom, no network, ~10s): boots every real page,
simulates clicks/inputs/keys across all interactives, validates the
jobs/radar data contracts and the update-bot workflow, and checks the
intelligence layer contract (skipping with a warning while any part of it
is not yet integrated).

```bash
npm install   # one-time: installs jsdom (devDependency only; site has no deps)
npm test      # = node tests/run.mjs — exit code non-zero on any failure
```

Tests live in `tests/` (`run.mjs` entry point, `helpers.mjs` harness,
per-area suites). Add assertions there when you add a feature.

## Tech

- Space Grotesk + Fira Code (Google Fonts)
- SQLite via sql.js (WebAssembly from cdnjs, Playground only)
- Everything else vanilla HTML/CSS/JS; progress in localStorage, no backend


## 🧭 Flagship layer + SEO generator

- `css/flagship.css` + `js/flagship.js` load last on every main page:
  Obsidian Liquid Light with discipline (neutrals dominate, chartreuse as
  signal, glass only for nav/demo/controls, motion that responds rather than
  performs). The Orbital Atlas (`wow`) layer was removed in the flagship
  rebuild — see `STRATEGY.md` §4.
- `scripts/generate-seo.mjs` (Node, zero dependencies) generates the
  `database/`, `compare/`, `best-database-for/` and `cheatsheets/` pages from
  `js/db-data.js` + curated editorial data, and rewrites `sitemap.xml` so the
  two never drift. Output is committed static HTML; the generator is
  idempotent. Re-run after data changes: `node scripts/generate-seo.mjs`.
- Newsletter is an honest **waitlist** until a provider is connected — the
  form never claims an email was sent. Sponsor slots are labelled empty
  states; rankings are never for sale.

## ✦ Verse AI — Muse backend (optional, enhances everything)

A floating **Verse AI** assistant on every page with five agents — Verse
Guide (database choice), SQL Tutor, Interview Coach, Agent Architect,
Career Coach — plus structured actions (`recommend-stack`, `explain-sql`,
`interview-question`, `grade-answer`, `agent-blueprint`, `career-plan`).

**Two modes, labelled honestly in the UI:**
- **Powered by Muse** — when the serverless backend has a key, answers
  come from the Meta Model API (`https://api.meta.ai/v1`, OpenAI-compatible
  Chat Completions). Default model `muse-spark-1.3` (faster/lower-cost);
  `muse-wonder-1.0` is most capable ($4/M input, $20/M output, $0.20/M
  cached input).
- **On-device mode** — no backend/key: the same panel answers with the
  intelligence layer (recommender, SQL explainer, templates). Nothing
  leaves the browser. This is what the preview and GitHub Pages show.

**Setup (owner, ~5 minutes):**
1. Get an API key at [dev.meta.ai](https://dev.meta.ai). ⚠️ A Muse
   subscription is **not** an API key — the API is separate pay-as-you-go
   billing. Never commit the key; see `.env.example`.
2. Set env vars on your host: `MODEL_API_KEY=<key>` and optionally
   `MUSE_MODEL=muse-spark-1.3`.
3. Deploy on a host with functions — adapters are included for all three:
   - **Vercel**: `api/verse-ai.js` works as-is.
   - **Netlify**: `netlify/functions/verse-ai.mjs` + `netlify.toml`
     (redirects `/api/verse-ai` to the function).
   - **Cloudflare Pages**: `functions/api/verse-ai.js` works as-is.
   Shared logic lives in `lib/verse-ai-core.mjs` (validation, per-mode
   system prompts with site knowledge + honesty rules, same-origin check,
   payload caps, best-effort per-IP rate limit 20/min, timeout, error
   mapping — the key is never sent to the browser or logged).
4. Verify: `GET /api/verse-ai` → `{"configured":true,...}` (never leaks
   the key). The panel header then reads “Powered by Muse”.

**Cost/safety notes:** replies are capped (`max_tokens: 1200`, 12-message
history, 4k chars/message). For hard abuse protection add your host's
WAF/rate-limit rules and a billing alert at dev.meta.ai. Streaming is not
in v1 (non-streaming JSON; the UI shows a typing state) — SSE passthrough
is the documented next step if latency matters.
