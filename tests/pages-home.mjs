/**
 * tests/pages-home.mjs — nav/theme/Cmd+K, homepage, AI Verse, Agentic Lab.
 * Every test boots the real page and simulates user interactions.
 */
import { bootPage, bootPath, imp, fire, setValue, key, sleep, visible } from './helpers.mjs';

export async function navSuite(t) {
  await t.section('nav-theme-search', async () => {
    const { window: w, document: d, $, $$ } = await bootPage('index');

    /* direct nav: real top links + caret dropdowns */
    const tops = $$('.nav-top'), carets = $$('.nav-caret');
    t.eq(tops.length, 8, 'eight direct top-level nav links');
    t.eq(tops.map(a => a.textContent.trim()).join(','), 'Databases,Compare,Practice,Play,AI,Jobs,Internships,Tools', 'nav IA labels');
    t.ok(tops.every(a => /\.html$/.test(a.getAttribute('href'))), 'every top item navigates directly');
    t.eq(carets.length, 8, 'eight submenu carets');
    carets[0].click();
    t.eq(carets[0].getAttribute('aria-expanded'), 'true', 'caret click opens subnav');
    t.ok(carets[0].closest('.nav-item').classList.contains('open'), 'subnav item gets .open');
    carets[1].click();
    t.eq(carets[0].getAttribute('aria-expanded'), 'false', 'opening another subnav closes first');
    key(d, 'Escape', w);
    t.eq(carets[1].getAttribute('aria-expanded'), 'false', 'Escape closes subnav');
    carets[0].click();
    d.querySelector('main').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    t.eq(carets[0].getAttribute('aria-expanded'), 'false', 'outside click closes subnav');
    t.ok(!!$('.subnav a[href="careers.html"]'), 'subnav links to careers');
    t.ok(!!$('.subnav a[href="ai.html"]'), 'subnav links to AI Verse');
    t.ok($$('.subnav a').length >= 20, 'subnavs expose depth directly');
    /* keyboard: ArrowDown from caret focuses first subnav link, arrows move */
    carets[2].focus(); key(carets[2], 'ArrowDown', w);
    t.eq(carets[2].getAttribute('aria-expanded'), 'true', 'ArrowDown opens subnav');
    const firstSub = carets[2].closest('.nav-item').querySelector('.subnav a');
    t.eq(d.activeElement, firstSub, 'ArrowDown focuses first subnav link');
    key(firstSub, 'ArrowDown', w);
    t.ok(d.activeElement !== firstSub && d.activeElement.closest('.subnav'), 'ArrowDown moves within subnav');
    key(d.activeElement, 'Escape', w);
    t.eq(carets[2].getAttribute('aria-expanded'), 'false', 'Escape in subnav closes it');
    t.eq(d.activeElement, carets[2], 'Escape returns focus to caret');

    /* mobile toggle */
    const toggle = $('#navToggle'), links = $('#navLinks');
    toggle.click();
    t.ok(links.classList.contains('open'), 'mobile toggle opens nav links');
    t.eq(toggle.getAttribute('aria-expanded'), 'true', 'mobile toggle aria-expanded=true');
    toggle.click();
    t.ok(!links.classList.contains('open'), 'mobile toggle closes nav links');
    t.eq(toggle.getAttribute('aria-expanded'), 'false', 'mobile toggle aria-expanded=false');

    /* active page highlight */
    t.eq($$('#navLinks a.active').length, 0, 'homepage: no top item falsely active');

    /* theme switcher (nav.js initTheme menu) */
    const themeBtn = $('.dv-theme-btn');
    t.ok(!!themeBtn, 'theme switcher injected into nav');
    if (themeBtn) {
      t.includes(themeBtn.textContent, 'Nebula Live', 'default theme label Nebula Live');
      themeBtn.click();
      t.eq($('.dv-theme-menu').hidden, false, 'theme click opens menu');
      $('[data-theme="ember"]').click();
      t.eq(w.localStorage.getItem('dv-theme-v2'), 'ember', 'theme pick persists dv-theme-v2=ember');
      t.eq(d.documentElement.getAttribute('data-dv-theme'), 'ember', 'data-dv-theme applied');
      t.includes(themeBtn.textContent, 'Ember', 'theme label updates to Ember');
      themeBtn.click(); $('[data-theme="pearl"]').click();
      t.eq(d.documentElement.getAttribute('data-dv-theme'), 'pearl', 'Pearl light theme applies');
      themeBtn.click(); $('[data-theme="obsidian"]').click();
      t.eq(d.documentElement.getAttribute('data-dv-theme'), 'obsidian', 'back to Obsidian');
    }

    /* Cmd+K global search (engage.js) */
    const overlay = $('#gsOverlay'), input = $('#gsInput');
    t.ok(!!overlay && !!input, 'Cmd+K overlay + input injected');
    t.ok(overlay.classList.contains('hidden'), 'search overlay starts hidden');
    t.ok(!!$('.nav-search-btn'), 'nav search button injected');
    key(d, 'k', w, { ctrlKey: true });
    t.ok(!overlay.classList.contains('hidden'), 'Ctrl+K opens search');
    t.ok($$('#gsResults .gs-item').length > 0, 'empty query shows default results');
    setValue(input, 'rag builder', w);
    t.includes($('#gsResults').textContent, 'RAG Pipeline Builder', 'typing filters results');
    setValue(input, 'postgresql', w);
    const items = $$('#gsResults .gs-item');
    t.ok(items.length > 0 && items[0].classList.contains('active'), 'first result active');
    t.includes(items[0].getAttribute('href'), 'database/index.html', 'active result href points at Databases hub');
    if (items.length > 1) {
      key(input, 'ArrowDown', w);
      t.ok($$('#gsResults .gs-item')[1].classList.contains('active'), 'ArrowDown moves active result');
      t.eq($$('#gsResults .gs-item')[1].getAttribute('aria-selected'), 'true', 'aria-selected follows active');
      key(input, 'ArrowUp', w);
      t.ok($$('#gsResults .gs-item')[0].classList.contains('active'), 'ArrowUp moves back');
    }
    /* Enter navigates via location.href — jsdom cannot navigate, so assert the
       target the handler would use and that Enter does not throw. */
    const target = $('#gsResults .gs-item.active')?.getAttribute('href');
    t.ok(!!target && /\.html/.test(target), 'Enter target href is a real page', target);
    key(input, 'Enter', w);
    key(input, 'Escape', w);
    t.ok(overlay.classList.contains('hidden'), 'Escape closes search');
    d.activeElement?.blur();
    key(d.body, '/', w);
    t.ok(!overlay.classList.contains('hidden'), "'/' opens search when not typing");
    key(input, 'Escape', w);
    input.focus(); // typing in a field must not hijack '/'
    key(input, '/', w);
    t.ok(overlay.classList.contains('hidden'), "'/' ignored while typing in an input");
    setValue(input, 'zzzznope', w);
    // overlay hidden; reopen to check empty state rendering
    key(d, 'k', w, { metaKey: true });
    setValue(input, 'zzzznope', w);
    t.includes($('#gsResults').textContent, 'No matches', 'no-results state rendered');
    key(input, 'Escape', w);
  });

  /* theme persists across a fresh boot */
  await t.section('nav-theme-search', async () => {
    const { document: d } = await bootPage('ai', { seed: { 'dv-theme-v2': 'ocean' } });
    t.eq(d.documentElement.getAttribute('data-dv-theme'), 'lagoon', 'saved legacy theme restored as Lagoon');
    t.includes(d.querySelector('.dv-theme-btn')?.textContent || '', 'Lagoon', 'restored theme label Lagoon');
  });
}

export async function homeSuite(t) {
  await t.section('home', async () => {
    let { window: w, document: d, $, $$ } = await bootPage('index');
    const { DB_META, USE_CASES } = await imp('db-data.js');
    const { JOBS } = await imp('jobs-data.js');
    const { RADAR_ENTRIES } = await imp('radar-data.js');

    t.ok(!!$('.hero'), 'hero present');
    t.includes($('h1').textContent, 'Choose the right database', 'hero headline is clear + ownable');
    t.includes($('.flag-hero').textContent, 'Data, alive.', 'brand accent retained in hero');
    t.ok($$('.hero-actions a').length >= 2, 'hero CTAs present');

    /* Today strip from data */
    const today = $$('#todayGrid .today-card');
    t.eq(today.length, 4, 'Today strip renders 4 cards (2 signals + jobs + credits)');
    t.includes($('#todayGrid').textContent, `${JOBS.length} fresh openings`, 'Today jobs count matches JOBS data');
    const credits = RADAR_ENTRIES.filter(e => e.category === 'Free credits').length;
    t.includes($('#todayGrid').textContent, `${credits} official free tiers`, 'Today credits count matches radar data');
    t.includes($('#todayUpdated').textContent, 'Radar updated', 'Today updated stamp rendered');

    /* newsletter */
    const nlInput = $('.newsletter-form input'), nlBtn = $('.newsletter-form button');
    nlInput.value = 'not-an-email'; nlBtn.click();
    t.includes($('#toast').textContent, 'valid email', 'newsletter rejects invalid email');
    nlInput.value = 'dev@example.com'; nlBtn.click();
    t.eq(nlInput.value, '', 'newsletter clears input on valid email');
    t.includes(nlInput.placeholder, "You're on the list", 'waitlist success placeholder is honest');
    t.includes($('#toast').textContent, 'launching soon', 'waitlist toast never claims email sent');
    t.eq(w.localStorage.getItem('dv-verse-letter-waitlist'), 'dev@example.com', 'waitlist spot saved locally');

    /* depth now lives on the Databases hub */
    ({ window: w, document: d, $, $$ } = await bootPath('database/index'));
    t.ok(!!$('#verseGuide'), 'hub: Verse Guide present');
    /* Verse Map */
    const planets = $$('.galaxy-planet');
    t.eq(planets.length, 23, 'Verse Map renders 23 planets');
    t.eq($$('.galaxy-legend-item').length, 7, 'Verse Map legend has 7 systems');
    t.eq($('.galaxy-svg').getAttribute('viewBox'), '0 0 1200 760', 'Verse Map uses enlarged 1200x760 stage');
    t.eq($$('.galaxy-planet-hit').length, 23, 'every planet has a large hit target');
    t.ok($$('.galaxy-planet-hit').every(h => Number(h.getAttribute('r')) >= 36), 'planet hit targets are generous');
    t.ok($$('.galaxy-planet-body').every(b => Number(b.getAttribute('r')) >= 19), 'planets render big');
    t.eq($$('.galaxy-planet-ring').length, 23, 'every planet has a selected-state ring');
    t.ok(planets.every(pl => pl.querySelector('title')?.textContent.includes('system')), 'planets carry hover tooltips');
    t.includes($('#galaxyDetail').textContent, 'PostgreSQL', 'planet detail defaults to PostgreSQL');
    planets.find(p => p.dataset.name === 'Redis').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    t.includes($('#galaxyDetail').textContent, 'Redis', 'planet click updates detail');
    t.includes($('#galaxyDetail').textContent, 'Cache, sessions', 'detail shows use case');
    const graphChip = $('[data-galaxy-cat="Graph"]');
    graphChip.click();
    const dimmed = $$('.galaxy-planet.dimmed').length;
    t.eq(dimmed, 20, 'system filter dims non-Graph planets (23-3)');
    t.eq(graphChip.getAttribute('aria-pressed'), 'true', 'filter chip aria-pressed');
    $('[data-galaxy-cat="All"]').click();
    t.eq($$('.galaxy-planet.dimmed').length, 0, 'Whole verse filter undims all');

    /* catalogue */
    const cards = $$('.db-card');
    t.eq(cards.length, 23, 'catalogue renders 23 cards');
    t.eq(new Set(cards.map(c => c.dataset.name)).size, 23, 'catalogue cards unique');
    t.ok(cards.every(c => c.querySelector('.db-name')?.textContent.trim()), 'every card named');
    setValue($('#searchInput'), 'postgres', w);
    const shown = cards.filter(c => !c.classList.contains('hidden'));
    t.ok(shown.length >= 1 && shown.some(c => c.dataset.name === 'postgresql'),
      'catalogue search filters cards', `${shown.length} shown`);
    t.includes($('#searchCount').textContent, 'result', 'search count text updates');
    setValue($('#searchInput'), '', w);
    $('.cat-pill[data-cat="Vector"]').click();
    const vec = cards.filter(c => !c.classList.contains('hidden'));
    t.eq(vec.length, 3, 'category pill filters to 3 Vector cards');
    t.ok(vec.every(c => c.dataset.cat === 'Vector'), 'filtered cards are all Vector');
    $('.cat-pill[data-cat="All"]').click();
    t.eq(cards.filter(c => !c.classList.contains('hidden')).length, 23, 'All pill restores catalogue');

    /* comparator */
    t.eq($('#compareA').value, 'PostgreSQL', 'comparator default A');
    t.eq($('#compareB').value, 'MongoDB', 'comparator default B');
    t.ok(!!$('#compareResult .compare-table'), 'comparator table rendered');
    t.eq($$('#compareResult .compare-table tbody tr').length, 9, 'comparator has 9 attribute rows');
    t.ok(!!$('#shareCompareBtn'), 'comparator share button exists');
    setValue($('#compareB'), 'Redis', w, 'change');
    t.includes($('#compareResult').textContent, 'Redis', 'changing select updates table');
    t.includes(w.location.search, 'b=Redis', 'comparator writes URL params');
    setValue($('#compareA'), 'Redis', w, 'change');
    t.includes($('#compareResult').textContent, 'Select two different', 'same-db comparator guarded');
    setValue($('#compareA'), 'PostgreSQL', w, 'change');

    /* quiz full flow (380ms step transition) */
    t.includes($('#quizBody').textContent, 'What kind of data', 'quiz starts at question 1');
    for (let i = 0; i < 4; i++) {
      $$('#quizBody .quiz-opt')[0].click();
      await sleep(450);
    }
    t.includes($('#quizBody').textContent, 'We recommend', 'quiz reaches result');
    t.includes($('#quizBody .quiz-result-db')?.textContent || '', 'PostgreSQL',
      'all-first-answers quiz recommends PostgreSQL');
    t.includes(w.location.search, 'quiz=sql-small-acid-join', 'quiz result in URL params');
    t.ok(!!$('#shareQuizBtn'), 'quiz share button exists');

    t.eq($$('.uc-card').length, USE_CASES.length, 'use cases render from data on hub');
    /* Daily Mission + XP now on Learn */
    ({ window: w, document: d, $, $$ } = await bootPage('learn'));
    t.ok(!!$('#dailyReveal'), 'Daily Mission renders with reveal');
    t.eq($('#dailyAnswer').hidden, true, 'daily answer hidden before reveal');
    $('#dailyReveal').click();
    t.eq($('#dailyAnswer').hidden, false, 'reveal shows daily answer');
    const daily = JSON.parse(w.localStorage.getItem('dbv-daily') || '{}');
    t.eq(daily.streak, 1, 'reveal starts 1-day streak in localStorage');
    t.eq($('#dailyStreakNum').textContent, '1', 'streak number updates');

    /* XP profile + use cases */
    t.includes($('#xpProfile').textContent, 'XP', 'XP profile renders');
    t.eq($$('.xp-badge').length, 8, 'XP profile renders 8 badges');
    t.ok(Object.keys(DB_META).length === 23, 'DB_META has 23 entries');

  });

  /* URL-state restore: comparator + quiz + db search */
  await t.section('home', async () => {
    const { document: d, $ } = await bootPath('database/index', {
      url: 'http://localhost/database/index.html?a=Redis&b=Neo4j&quiz=graph-small-acid-join',
    });
    t.eq($('#compareA').value, 'Redis', 'comparator restores ?a=');
    t.eq($('#compareB').value, 'Neo4j', 'comparator restores ?b=');
    t.includes($('#quizBody').textContent, 'Neo4j', 'quiz restores result from ?quiz=');
    t.ok(d.querySelector('#compareResult').textContent.includes('Neo4j'), 'restored comparison rendered');
  });
  await t.section('home', async () => {
    const { document: d, $ } = await bootPath('database/index', { url: 'http://localhost/database/index.html?db=Redis' });
    t.eq($('#searchInput').value, 'Redis', '?db= preloads catalogue search');
    const shown = [...d.querySelectorAll('.db-card')].filter(c => !c.classList.contains('hidden'));
    t.ok(shown.some(c => c.dataset.name === 'redis'), '?db= filters to matching card');
  });
}

export async function aiSuite(t) {
  await t.section('ai', async () => {
    const { window: w, document: d, $, $$ } = await bootPage('ai');
    const topics = $$('[data-ai-topic]');
    t.eq(topics.length, 12, '12 AI topics render');
    for (const [cat, n] of [['Core', 3], ['Build', 3], ['Agents', 3], ['Frontier', 3]]) {
      $(`[data-ai-cat="${cat}"]`).click();
      t.eq(visible(topics).length, n, `AI category ${cat} shows ${n}`);
    }
    $('[data-ai-cat="All"]').click();
    t.eq(visible(topics).length, 12, 'AI All filter restores 12');

    /* RAG builder */
    t.includes($('#ragStage').textContent, 'PostgreSQL + pgvector', 'RAG default store rendered');
    t.includes($('#ragStage').textContent, '98/100', 'RAG default quality score 98');
    t.includes($('#ragStage').textContent, '3,600', 'RAG default context = 6*600');
    setValue($('#ragK'), '10', w);
    t.includes($('#ragStage').textContent, '6,000', 'RAG top-k updates context tokens');
    setValue($('#ragChunk'), '1000', w);
    t.includes($('#ragStage').textContent, '10,000', 'RAG chunk size updates context');
    setValue($('#ragStore'), 'Qdrant', w, 'input');
    t.includes($('#ragStage').textContent, 'Qdrant', 'RAG store change renders');
    t.includes($('#ragStage').dataset.blueprint, 'Vector store: Qdrant', 'RAG blueprint dataset updates');
    $('#ragRerank').checked = false; fire($('#ragRerank'), 'input', w);
    t.ok(!$('#ragStage').textContent.includes('Re-rank'), 'rerank toggle removes node');
    $('#ragHybrid').checked = false; fire($('#ragHybrid'), 'input', w);
    t.ok(!$('#ragStage').textContent.includes('· hybrid'), 'hybrid toggle removes hybrid label');
    $('#ragCite').checked = false; fire($('#ragCite'), 'input', w);
    t.ok(!$('#ragStage').dataset.blueprint.includes('with citations'), 'citations toggle updates blueprint');
    $('#ragCopy').click(); await sleep(20);
    t.ok(w.__copied.some(x => x.includes('RAG blueprint')), 'RAG copy button copies blueprint');

    /* token estimator math: 2500 in @ $1/M + 600 out @ $4/M, 10000 req/day
       daily = (2500 + 2400)/1e6 * 10000 = $49.00 ; monthly $1,470 */
    t.includes($('#tokStage').textContent, '$49.00', 'token estimator daily cost math');
    t.includes($('#tokStage').textContent, '$1,470', 'token estimator monthly cost math');
    setValue($('#tokReq'), '20000', w);
    t.includes($('#tokStage').textContent, '$98.00', 'token estimator scales with requests');
    setValue($('#tokIn'), '120000', w);
    t.includes($('#tokStage').textContent, 'Tight', 'token estimator warns on tight context fit');
    setValue($('#tokCtx'), '1000000', w, 'input');
    t.includes($('#tokStage').textContent, '12.1%', 'context fit % recomputes');

    /* prompt lab */
    t.includes($('#promptOut').textContent, 'ONLY the context', 'prompt lab default RAG template');
    setValue($('#promptKind'), 'Code review', w, 'input');
    t.includes($('#promptOut').textContent, 'Review this code', 'prompt pattern change updates output');
    setValue($('#promptGoal'), 'const x = eval(userInput)', w);
    t.includes($('#promptOut').textContent, 'eval(userInput)', 'prompt goal flows into output');
    $('#promptCopy').click(); await sleep(20);
    t.ok(w.__copied.some(x => x.includes('Review this code')), 'prompt copy button copies prompt');

    /* model explorer */
    const models = $$('[data-model-card]');
    t.eq(models.length, 8, 'model explorer renders 8 types');
    $('[data-model-filter="Low cost"]').click();
    t.ok(visible(models).length >= 3 && visible(models).length < 8, 'model Low cost filter narrows');
    $('[data-model-filter="Agents"]').click();
    t.ok(visible(models).length >= 1, 'model Agents filter shows agent-suitable types');
    $('[data-model-filter="All"]').click();
    t.eq(visible(models).length, 8, 'model All filter restores');
    t.ok(!!d.querySelector('#ragStage'), 'AI page booted without breaking');
  });
}

export async function agentsSuite(t) {
  await t.section('agents', async () => {
    const { window: w, $, $$ } = await bootPage('agents');
    t.eq($$('[data-recipe]').length, 6, '6 agent recipes render');
    t.includes($('#agentStage').textContent, 'Agent Blueprint', 'blueprint generated by default');
    const score = () => {
      const m = $('#agentStage').textContent.match(/(\d+)\/100\s*Launch readiness[\s\S]*?(\d+)\/100\s*Risk/);
      return m ? { readiness: +m[1], risk: +m[2] } : null;
    };
    const base = score();
    t.ok(!!base, 'readiness + risk scores rendered', $('#agentStage').textContent.slice(0, 160));

    $('[data-recipe="coding"]').click();
    t.includes($('#agentGoal').value, 'GitHub issue', 'recipe loads goal into builder');
    t.includes($('#agentStage').textContent, 'Test runner', 'recipe tools in blueprint');
    t.eq($('#agentAutonomy').value, 'Guarded autonomy', 'recipe loads autonomy');
    const coding = score();

    setValue($('#agentAutonomy'), 'Full autonomy (not recommended)', w, 'input');
    const full = score();
    t.ok(full.risk > coding.risk, 'full autonomy raises risk', `${coding.risk} -> ${full.risk}`);
    t.ok(full.readiness < coding.readiness, 'full autonomy lowers readiness',
      `${coding.readiness} -> ${full.readiness}`);

    $$('#agentGuards input:checked').forEach(i => { i.checked = false; fire(i, 'input', w); });
    const bare = score();
    t.ok(bare.risk > full.risk, 'removing guardrails raises risk', `${full.risk} -> ${bare.risk}`);
    t.includes($('#agentStage').textContent, 'add guardrails', 'blueprint warns without guardrails');

    const json = JSON.parse($('#agentStage').dataset.json);
    t.ok(Array.isArray(json.tools) && Array.isArray(json.guardrails), 'blueprint JSON dataset parses with tools/guardrails');
    t.eq(json.autonomy, 'Full autonomy (not recommended)', 'blueprint JSON carries autonomy');
    t.includes($('#agentStage').dataset.md, '## Evals before launch', 'blueprint MD dataset complete');
    $('#agentCopyJson').click(); await sleep(20);
    t.ok(w.__copied.some(x => { try { return !!JSON.parse(x).goal; } catch { return false; } }),
      'copy JSON button copies valid JSON');
    $('#agentCopyMd').click(); await sleep(20);
    t.ok(w.__copied.some(x => x.includes('Agent Blueprint')), 'copy MD button copies markdown');

    setValue($('#agentName'), 'Sentinel', w);
    t.includes($('#agentStage').textContent, 'Sentinel', 'agent name flows into blueprint');

    /* safety checklist persistence */
    const boxes = $$('[data-check]');
    t.eq(boxes.length, 10, 'safety checklist has 10 items');
    boxes[0].checked = true; fire(boxes[0], 'change', w);
    boxes[1].checked = true; fire(boxes[1], 'change', w);
    t.eq(JSON.parse(w.localStorage.getItem('dv-agent-checklist')).length, 2, 'checklist persists to localStorage');
    t.includes($('#agentCheckText').textContent, '2/10 ready', 'checklist progress text');
  });

  await t.section('agents', async () => {
    const { $ } = await bootPage('agents', { seed: { 'dv-agent-checklist': '[0,2,4]' } });
    t.includes($('#agentCheckText').textContent, '3/10 ready', 'checklist restores saved progress');
  });
}
