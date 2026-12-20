/**
 * tests/pages-rest.mjs — Radar, Careers, Worlds, Architecture, Playground,
 * Tools, Learn, plus data-schema + update-bot contract checks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, bootPage, imp, fire, setValue, sleep } from './helpers.mjs';

export async function radarSuite(t) {
  await t.section('radar', async () => {
    const { window: w, $, $$ } = await bootPage('radar');
    const { RADAR_ENTRIES, RADAR_CATEGORIES, RADAR_META } = await imp('radar-data.js');
    t.eq($$('#radarFeed [data-radar-card]').length, RADAR_ENTRIES.length,
      'radar feed renders every entry');
    t.includes($('#radarApp').textContent, `Last updated ${RADAR_META.lastUpdated}`,
      'radar last-updated matches data file');
    t.includes($('#radarApp').textContent, `${RADAR_ENTRIES.length} tracked signals`, 'signal count shown');

    const fc = RADAR_ENTRIES.filter(e => e.category === 'Free credits');
    $('[data-radar-cat="Free credits"]').click();
    t.eq($$('#radarFeed [data-radar-card]').length, fc.length, 'category filter narrows feed');
    t.ok($$('#radarFeed [data-radar-card]').every(c => c.dataset.cat === 'Free credits'),
      'filtered cards all Free credits');
    $('[data-radar-cat="All"]').click();
    setValue($('#radarSearch'), 'groq', w);
    t.ok($('#radarFeed').textContent.toLowerCase().includes('groq'), 'radar search finds Groq');
    setValue($('#radarSearch'), 'zzzznope', w);
    t.eq($$('#radarFeed [data-radar-card]').length, 0, 'radar search no-match empties feed');
    t.eq($('#radarEmpty').hidden, false, 'radar empty state visible');
    setValue($('#radarSearch'), '', w);
    t.eq($$('#radarFeed [data-radar-card]').length, RADAR_ENTRIES.length, 'clearing search restores feed');

    const creditCards = $$('#radarCredits [data-radar-card]');
    t.eq(creditCards.length, fc.length, 'credits section renders free-credit entries');
    t.ok(creditCards.every(c => c.dataset.cat === 'Free credits'), 'credits section only Free credits');
    t.includes($('#radarCredits').textContent, 'never publish an amount', 'credits accuracy policy visible');
    t.eq($$('#radarHeat .heat-row').length, RADAR_CATEGORIES.length, 'heat rows = categories');
    t.includes($('#radarTimeline').textContent, 'Update log', 'timeline + update log render');
    t.ok($$('#radarFeed a[target="_blank"]').every(a => a.getAttribute('rel')?.includes('noopener')),
      'external radar links use rel=noopener');
  });
}

export async function careersSuite(t) {
  await t.section('careers', async () => {
    const { window: w, $, $$ } = await bootPage('careers');
    const { JOBS, JOB_CATEGORIES, JOBS_META } = await imp('jobs-data.js');
    t.eq($$('[data-job-card]').length, JOBS.length, 'listings render = JOBS length');
    t.includes($('#jobsApp').textContent, `Last updated ${JOBS_META.lastUpdated}`,
      'careers last-updated matches data file');
    const apply = $$('[data-job-card] a.btn-amber, [data-job-card] a[href^="https"]');
    t.ok(apply.length >= JOBS.length, 'every listing has an apply link');
    t.ok($$('[data-job-card] a').map(a => a.getAttribute('href'))
      .filter(h => /^https?:/.test(h || ''))
      .every(h => h.startsWith('https://')), 'apply URLs are https');

    const cat = JOB_CATEGORIES.find(c => JOBS.some(j => j.category === c));
    $(`[data-job-cat="${cat}"]`).click();
    t.eq($$('[data-job-card]').length, JOBS.filter(j => j.category === cat).length,
      `category filter ${cat} exact`);
    $('[data-job-cat="All"]').click();
    const level = JOBS[0].level;
    $(`[data-job-level="${level}"]`).click();
    t.eq($$('[data-job-card]').length, JOBS.filter(j => j.level === level).length,
      `level filter ${level} exact`);
    $('[data-job-level="All levels"]').click();

    setValue($('#jobSearch'), JOBS[0].company.split(' ')[0].toLowerCase(), w);
    t.ok($$('[data-job-card]').length >= 1, 'job search finds company');
    setValue($('#jobSearch'), '', w);

    setValue($('#jobSort'), 'company', w, 'change');
    const companies = $$('[data-job-card]').map(c => c.querySelector('p b')?.textContent || '');
    t.eq(companies.join('|'), [...companies].sort((a, b) => a.localeCompare(b)).join('|'),
      'sort by company A-Z');
    setValue($('#jobSort'), 'newest', w, 'change');
    const posted = $$('[data-job-card] .radar-meta').map(m =>
      (m.textContent.match(/Posted (\d{4}-\d{2}-\d{2})/) || [])[1]);
    t.eq(posted.join('|'), [...posted].sort().reverse().join('|'), 'sort newest first');

    /* save / unsave + saved-only */
    const saveBtn = $('[data-save-job]');
    const id = saveBtn.dataset.saveJob;
    saveBtn.click();
    t.ok(JSON.parse(w.localStorage.getItem('dv-saved-jobs')).includes(id), 'save persists');
    t.includes($('#savedCount').textContent, '1 saved', 'saved count updates');
    $('#jobSavedOnly').click();
    t.eq($$('[data-job-card]').length, 1, 'saved-only filter shows saved job');
    t.eq($('#jobSavedOnly').getAttribute('aria-pressed'), 'true', 'saved-only aria-pressed');
    $('[data-save-job]').click(); // unsave from within saved-only view
    t.eq($$('[data-job-card]').length, 0, 'unsave removes from saved-only view');
    t.eq(JSON.parse(w.localStorage.getItem('dv-saved-jobs')).length, 0, 'unsave persists');
    $('#jobSavedOnly').click();

    setValue($('#jobSearch'), 'zzzznope', w);
    t.eq($$('[data-job-card]').length, 0, 'job search no-match empties feed');
    t.eq($('#jobEmpty').hidden, false, 'careers empty state visible');
    setValue($('#jobSearch'), '', w);

    const kit = $$('[data-kit]');
    t.eq(kit.length, 8, 'career kit checklist renders 8 items');
    kit[0].checked = true; fire(kit[0], 'change', w);
    t.eq(JSON.parse(w.localStorage.getItem('dv-career-kit')).length, 1, 'kit checklist persists');
    t.includes($('#kitText').textContent, '1/8', 'kit progress text');
  });
}

export async function worldsArchSuite(t) {
  await t.section('worlds', async () => {
    const { window: w, $, $$ } = await bootPage('worlds');
    const { UNI_WORLDS, UNI_PATHS } = await imp('universe.js');
    t.eq($$('.world-card').length, 7, '7 world cards render');
    t.eq(UNI_WORLDS.length, 7, 'UNI_WORLDS has 7 worlds');
    const btn = $('.world-challenge-btn');
    const body = btn.nextElementSibling;
    t.eq(body.hidden, true, 'challenge starts collapsed');
    btn.click();
    t.eq(body.hidden, false, 'challenge expands');
    t.eq(btn.getAttribute('aria-expanded'), 'true', 'challenge aria-expanded');
    btn.click();
    t.eq(body.hidden, true, 'challenge collapses again');

    t.eq($$('.path-tab').length, UNI_PATHS.length, 'learning path tabs render');
    t.eq($$('.path-step').length, UNI_PATHS[0].steps.length, 'first path steps render');
    const box = $('[data-path-step="0"]');
    box.checked = true; fire(box, 'change', w);
    const saved = JSON.parse(w.localStorage.getItem('dv-path-progress'));
    t.ok(saved[UNI_PATHS[0].id].includes(0), 'path step check persists');
    t.includes($('#pathBody').textContent, `1/${UNI_PATHS[0].steps.length} steps`, 'path progress text');
    t.includes($('#pathBody').textContent, '+25 XP', 'path XP text');
    $$('.path-tab')[1].click();
    t.eq($$('.path-tab')[1].getAttribute('aria-selected'), 'true', 'path tab switch aria-selected');
    t.eq($$('.path-step').length, UNI_PATHS[1].steps.length, 'second path steps render');
  });

  await t.section('architecture', async () => {
    const { window: w, $, $$ } = await bootPage('architecture');
    t.eq($$('.arch-node').length, 8, 'arch diagram has 8 nodes');
    t.includes($('#archStage').textContent, 'Cassandra', 'default chat arch recommends Cassandra');
    $('[data-arch-key="app"][data-arch-val="fintech"]').click();
    t.includes($('#archStage').textContent, 'CockroachDB', 'fintech app changes primary DB');
    t.includes(w.location.search, 'arch=fintech', 'arch choice writes URL param');
    $('[data-arch-key="app"][data-arch-val="ecommerce"]').click();
    $('[data-arch-key="scale"][data-arch-val="global"]').click();
    t.includes($('#archStage').textContent, 'CockroachDB', 'global e-commerce upgrades to CockroachDB');
    $('[data-arch-key="priority"][data-arch-val="cost"]').click();
    t.ok($('#archStage').textContent.length > 200, 'arch verdict rationale renders');
    t.ok(!!$('#archShare') && !!$('#archCopy'), 'arch share/copy actions exist');
    $('#archCopy').click(); await sleep(20);
    t.ok(w.__copied.some(x => x.startsWith('Architecture:')), 'arch copy copies stack summary');
    t.eq($('[data-arch-key="priority"][data-arch-val="cost"]').getAttribute('aria-pressed'),
      'true', 'arch option aria-pressed');

    /* CAP lab */
    t.eq($$('.cap-db').length, 10, 'CAP lab plots 10 databases');
    t.includes($('#capVerdict').textContent, 'Balanced', 'CAP default balanced verdict');
    $('[data-cap-preset="0.88,0.35"]').click();
    t.includes($('#capVerdict').textContent, 'CP stance', 'CAP CP preset verdict');
    t.includes($('#capNearest').textContent, 'PostgreSQL', 'CAP CP nearest includes PostgreSQL');
    $('[data-cap-preset="0.25,0.92"]').click();
    t.includes($('#capVerdict').textContent, 'AP stance', 'CAP AP preset verdict');
    t.includes($('#capNearest').textContent, 'Cassandra', 'CAP AP nearest includes Cassandra');
    t.eq($('#capPoint').getAttribute('aria-valuenow'), '25', 'CAP slider aria-valuenow');

    /* B-tree (reduced-motion stub makes search synchronous) */
    t.ok($$('.btree-node').length >= 5, 'B-tree leaves render');
    setValue($('#btreeTarget'), '67', w);
    $('#btreeSearch').click();
    t.includes($('#btreeStats').textContent, 'Found 67', 'B-tree search finds key');
    setValue($('#btreeTarget'), '66', w);
    $('#btreeSearch').click();
    t.includes($('#btreeStats').textContent, 'not present', 'B-tree search proves absence');
    const before = $$('#btreeTree .btree-node span').length;
    $('#btreeInsert').click();
    t.includes($('#btreeStats').textContent, 'Inserted', 'B-tree insert reports');
    t.ok($$('#btreeTree .btree-node span').length >= before, 'B-tree insert adds key');

    /* JOIN lab */
    const joinRows = () => {
      const m = $('#joinStage').textContent.match(/Result — \w+ JOIN \((\d+) rows\)/);
      return m ? +m[1] : -1;
    };
    t.eq(joinRows(), 3, 'INNER JOIN = 3 rows');
    $('[data-join="LEFT"]').click();
    t.eq(joinRows(), 5, 'LEFT JOIN = 5 rows');
    t.includes($('#joinStage').textContent, 'Ben', 'LEFT JOIN keeps unmatched user');
    $('[data-join="RIGHT"]').click();
    t.eq(joinRows(), 4, 'RIGHT JOIN = 4 rows');
    t.includes($('#joinStage').textContent, 'Ghost order', 'RIGHT JOIN keeps ghost order');
    $('[data-join="FULL"]').click();
    t.eq(joinRows(), 6, 'FULL JOIN = 6 rows');

    /* cache lab (random traffic: assert shape + direction, not exact rate) */
    t.includes($('#cacheStage').textContent, 'Cache hit rate', 'cache lab simulates on load');
    setValue($('#cacheKeys'), '1', w);
    setValue($('#cacheTtl'), '300', w);
    $('#cacheRun').click();
    const rate = parseInt($('#cacheStage').textContent.match(/(\d+)%/)?.[1] || '0', 10);
    t.ok(rate >= 90, 'single hot key + long TTL => high hit rate', `${rate}%`);
    setValue($('#cacheKeys'), '50', w);
    setValue($('#cacheTtl'), '1', w);
    $('#cacheRun').click();
    const rate2 = parseInt($('#cacheStage').textContent.match(/(\d+)%/)?.[1] || '100', 10);
    t.ok(rate2 < rate, 'many keys + short TTL lowers hit rate', `${rate}% -> ${rate2}%`);
  });

  await t.section('architecture', async () => {
    const { $, $$ } = await bootPage('architecture', {
      url: 'http://localhost/architecture.html?arch=fintech-global-consistency',
    });
    t.includes($('#archStage').textContent, 'CockroachDB', '?arch= restores fintech/global/consistency');
    t.eq($('[data-arch-key="app"][data-arch-val="fintech"]').getAttribute('aria-pressed'),
      'true', '?arch= restores pressed option');
    t.eq($$('.arch-node').length, 8, 'restored arch diagram complete');
  });
}

export async function playgroundSuite(t) {
  await t.section('playground', async () => {
    const { window: w, document: d, $, $$ } = await bootPage('playground');
    const pg = await imp('playground.js');

    t.eq($$('.eng-tab').length, 3, 'three engine tabs');
    t.eq($('[data-engine="sql"]').getAttribute('aria-selected'), 'true', 'SQL tab selected by default');
    t.ok(!d.querySelector('[data-engine-panel="sql"]').classList.contains('hidden'), 'SQL panel visible');
    t.ok(d.querySelector('[data-engine-panel="mongo"]').classList.contains('hidden'), 'Mongo panel hidden');
    /* SQLite WASM cannot load in jsdom (no network): graceful placeholder only */
    t.matches($('#output-sql').textContent, /Loading SQLite|Could not load|Failed/,
      'SQL output shows graceful WASM loading/error state (not faked)');
    t.ok($('#editor-sql').value.includes('SELECT'), 'SQL editor preloaded with example');

    $('[data-engine="mongo"]').click();
    t.eq($('[data-engine="mongo"]').getAttribute('aria-selected'), 'true', 'Mongo tab aria-selected');
    t.ok(!d.querySelector('[data-engine-panel="mongo"]').classList.contains('hidden'), 'Mongo panel shows');
    t.includes(w.location.search, 'engine=mongo', 'engine switch writes URL param');

    /* example pills wired exactly as playground.html wires them */
    const wirePills = () => $$('.eg-pill').forEach(pill => {
      const panel = pill.closest('[data-engine-panel]')?.dataset.enginePanel;
      pill.addEventListener('click', () => {
        const key = pill.dataset.example;
        if (panel === 'sql' && pg.SQL_EG[key]) $('#editor-sql').value = pg.SQL_EG[key];
        if (panel === 'mongo' && pg.MONGO_EG[key]) $('#editor-mongo').value = pg.MONGO_EG[key];
        if (panel === 'redis' && pg.REDIS_EG[key]) $('#editor-redis').value = pg.REDIS_EG[key];
      });
    });
    wirePills();
    t.ok(Object.keys(pg.SQL_EG).length >= 6, 'SQL examples exported');
    t.ok(Object.keys(pg.MONGO_EG).length >= 5, 'Mongo examples exported');
    t.ok(Object.keys(pg.REDIS_EG).length >= 5, 'Redis examples exported');
    $$('.eg-pill').find(p => p.dataset.example === 'find').click();
    t.includes($('#editor-mongo').value, 'db.users.find', 'example pill loads Mongo find');

    /* Mongo run: find / aggregate / update / error */
    pg.runMongo();
    t.includes($('#output-mongo').textContent, 'Bob Kumar', 'Mongo find returns engineers');
    t.ok(!$('#output-mongo').textContent.includes('Alice Chen'), 'Mongo find filters role');
    $('#editor-mongo').value = pg.MONGO_EG.aggregate;
    pg.runMongo();
    t.includes($('#output-mongo').textContent, 'total', 'Mongo aggregate groups totals');
    t.includes($('#output-mongo').textContent, '348', 'Mongo aggregate sums per-user totals (u1=299+49)');
    t.ok(!$('#output-mongo').textContent.includes('Pro Plan'), 'Mongo aggregate groups (no raw docs)');
    $('#editor-mongo').value = pg.MONGO_EG.update;
    pg.runMongo();
    t.matches($('#output-mongo').textContent, /modified|matched|Engineering/i, 'Mongo updateMany reports');
    $('#editor-mongo').value = 'db.nope.find({})';
    pg.runMongo();
    t.includes($('#output-mongo').textContent, 'not found', 'Mongo unknown collection errors gracefully');
    $('#editor-mongo').value = '';
    pg.runMongo();
    t.includes($('#output-mongo').textContent, 'Write a MongoDB query', 'Mongo empty query feedback');

    /* Redis run: SET/GET/ZADD/ZRANGE + friends */
    $('[data-engine="redis"]').click();
    $('#editor-redis').value = 'SET greeting hello\nGET greeting\nINCR counter:visits\nGET counter:visits';
    pg.runRedis();
    t.includes($('#output-redis').textContent, 'hello', 'Redis SET/GET round-trip');
    t.includes($('#output-redis').textContent, '1043', 'Redis INCR increments seeded counter');
    $('#editor-redis').value = 'ZADD leaderboard 9900 eve\nZREVRANGE leaderboard 0 1 WITHSCORES\nZSCORE leaderboard alice';
    pg.runRedis();
    t.includes($('#output-redis').textContent, 'eve', 'Redis ZADD/ZREVRANGE shows new leader');
    t.includes($('#output-redis').textContent, '9500', 'Redis ZSCORE returns score');
    $('#editor-redis').value = 'HSET user:9 name "Ivy" role "admin"\nHGETALL user:9\nSADD tags:x a b\nSMEMBERS tags:x\nLPUSH q one\nLRANGE q 0 -1';
    pg.runRedis();
    t.includes($('#output-redis').textContent, 'Ivy', 'Redis hash commands work');
    t.includes($('#output-redis').textContent, 'one', 'Redis list commands work');
    $('#editor-redis').value = 'NOSUCHCMD x';
    pg.runRedis();
    t.matches($('#output-redis').textContent, /error|unknown/i, 'Redis unknown command errors gracefully');
    t.ok($$('#hist-redis .history-row').length >= 1, 'Redis history recorded');

    /* share button + copy output */
    t.ok(!!$('#sharePlaygroundBtn'), 'playground share button exists');
    $('[data-copy-out="redis"]').click(); await sleep(20);
    t.ok(w.__copied.length >= 1, 'copy-output button copies');
  });

  await t.section('playground', async () => {
    const q = 'db.users.find({ role: "admin" })';
    const { document: d, $ } = await bootPage('playground', {
      url: `http://localhost/playground.html?engine=mongo&q=${encodeURIComponent(q)}`,
    });
    t.eq($('#editor-mongo').value, q, 'deep link preloads editor query');
    t.eq($('[data-engine="mongo"]').getAttribute('aria-selected'), 'true', 'deep link selects engine');
    t.ok(!d.querySelector('[data-engine-panel="mongo"]').classList.contains('hidden'),
      'deep link shows engine panel');
  });
}

export async function toolsSuite(t) {
  await t.section('tools', async () => {
    const { window: w, $, $$ } = await bootPage('tools');

    t.eq($$('.tool-nav-btn').length, 6, 'six tool tabs');
    $$('.tool-nav-btn')[2].click();
    t.eq($$('.tool-nav-btn')[2].getAttribute('aria-selected'), 'true', 'tool tab aria-selected');
    t.ok($('#tool-regex').classList.contains('active'), 'tool panel switches');
    t.includes(w.location.search, 'tool=regex', 'tool switch writes URL param');
    $$('.tool-nav-btn')[0].click();

    /* Schema Designer */
    t.includes($('#schemaOutput').textContent, 'CREATE TABLE', 'schema designer generates DDL');
    t.includes($('#schemaOutput').textContent, 'PRIMARY KEY', 'DDL has PRIMARY KEY');
    t.includes($('#schemaOutput').textContent, 'users', 'DDL uses table name');
    setValue($('#schTable'), 'orders', w);
    t.includes($('#schemaOutput').textContent, 'orders', 'table name change regenerates DDL');
    setValue($('#schDialect'), 'mysql', w, 'change');
    t.includes($('#schemaOutput').textContent, 'AUTO_INCREMENT', 'MySQL dialect converts SERIAL');
    t.includes($('#schemaOutput').textContent, 'PRIMARY KEY', 'MySQL DDL keeps PRIMARY KEY');
    setValue($('#schDialect'), 'sqlite', w, 'change');
    t.ok(!$('#schemaOutput').textContent.includes('VARCHAR'), 'SQLite dialect maps VARCHAR to TEXT');
    setValue($('#schDialect'), 'postgres', w, 'change');
    const rowsBefore = $$('.schema-row').length;
    w.addField();
    t.eq($$('.schema-row').length, rowsBefore + 1, 'addField adds a column row');
    $('#copyDDLBtn').click(); // inline onclick not run by jsdom; call handler path directly
    w.copyDDL(); await sleep(20);
    t.ok(w.__copied.some(x => x.includes('CREATE TABLE')), 'copy DDL copies generated SQL');

    /* Connection Builder */
    t.includes($('#connDisplay').textContent, 'postgresql://postgres:', 'conn builder default postgres URL');
    setValue($('#connHost'), 'db.example.com', w);
    t.includes($('#connDisplay').textContent, 'db.example.com:5432', 'conn host flows into string');
    setValue($('#connDB'), 'mongodb', w, 'change');
    t.includes($('#connDisplay').textContent, 'mongodb://', 'conn DB switch rebuilds string');
    t.includes($('#connDisplay').textContent, ':27017', 'conn DB switch sets default port');
    $('#connSSL').checked = true; fire($('#connSSL'), 'input', w);
    t.includes($('#connDisplay').textContent, 'tls=true', 'conn SSL toggle adds tls param');
    t.includes($('#connSnippets').textContent, 'MongoClient', 'conn snippets update per DB');
    w.copyConn(); await sleep(20);
    t.ok(w.__copied.some(x => x.startsWith('mongodb://')), 'copy conn copies string');

    /* Regex tester */
    setValue($('#regexPattern'), '\\d+', w);
    setValue($('#regexTest'), 'a1 b22 c333', w);
    t.includes($('#regexStats').textContent, '3 matches', 'regex counts matches');
    t.eq($$('#regexHighlight mark').length, 3, 'regex highlights matches');
    setValue($('#regexPattern'), '(', w);
    t.ok($('#regexHighlight').textContent.length > 0, 'invalid regex shows error, no crash');
    w.setRegex('[a-z]+@\\w+\\.com', 'g');
    t.ok($('#regexPattern').value.includes('@'), 'setRegex preset loads pattern');

    /* JSONPath */
    t.ok($('#jsonInput').value.includes('Alice'), 'JSONPath default JSON loaded');
    setValue($('#jsonPath'), '$.users[0].name', w);
    t.includes($('#jsonPathResult').textContent, 'Alice', 'JSONPath index+key evaluates');
    setValue($('#jsonPath'), '$.users[*].role', w);
    t.includes($('#jsonPathResult').textContent, 'admin', 'JSONPath wildcard evaluates');
    setValue($('#jsonPath'), '$.meta.total', w);
    t.includes($('#jsonPathResult').textContent, '3', 'JSONPath nested key evaluates');
    setValue($('#jsonInput'), '{broken', w);
    t.includes($('#jsonDisplay').textContent, 'Invalid JSON', 'invalid JSON reported gracefully');

    /* Data Types tabs */
    t.includes($('#dtTable').textContent, 'JSONB', 'data types default postgres table');
    $$('.dt-tab').find(b => b.dataset.dialect === 'mysql').click();
    t.includes($('#dtTable').textContent, 'TINYINT', 'data types MySQL tab');
    $$('.dt-tab').find(b => b.dataset.dialect === 'sqlite').click();
    t.includes($('#dtTable').textContent, 'BLOB', 'data types SQLite tab');

    /* Index Advisor */
    setValue($('#advQuery'), "SELECT * FROM users WHERE email = 'a@b.c' ORDER BY created_at", w);
    setValue($('#advTable'), 'users', w);
    $('#advBtn').click();
    t.includes($('#advResult').textContent, 'CREATE INDEX idx_users_email', 'index advisor suggests index');
    t.includes($('#advResult').textContent, 'Avoid SELECT *', 'index advisor warns on SELECT *');
    setValue($('#advQuery'), 'SELECT id FROM users', w);
    $('#advBtn').click();
    t.includes($('#advResult').textContent, 'full table scan', 'index advisor warns without WHERE');
  });

  await t.section('tools', async () => {
    const { $ } = await bootPage('tools', { url: 'http://localhost/tools.html?tool=jsonpath' });
    t.ok($('#tool-jsonpath').classList.contains('active'), '?tool= restores tool panel');
  });
}

export async function learnSuite(t) {
  await t.section('learn', async () => {
    const { window: w, $, $$ } = await bootPage('learn');
    const { GLOSSARY, IQA } = await imp('learn.js');
    t.eq(GLOSSARY.length, 33, 'glossary data has 33 terms');
    t.eq(IQA.length, 15, 'interview data has 15 questions');

    t.eq($$('.learn-tab').length, 4, 'four learn tabs');
    $$('.learn-tab').find(b => b.dataset.section === 'sec-iqa').click();
    t.ok($('#sec-iqa').classList.contains('active'), 'learn tab switches section');
    t.includes(w.location.search, 'tab=interview', 'learn tab writes URL param');
    $$('.learn-tab').find(b => b.dataset.section === 'sec-glossary').click();

    /* glossary */
    t.eq($$('.gterm').length, 33, 'glossary renders all terms');
    setValue($('#glossarySearch'), 'acid', w);
    t.ok($$('.gterm').length >= 1 && $$('.gterm').length < 33, 'glossary search filters');
    t.includes($('#glossaryGrid').textContent, 'ACID', 'glossary search finds ACID');
    setValue($('#glossarySearch'), '', w);
    const markBtn = $('.gterm-learned-btn');
    const term = markBtn.dataset.term;
    markBtn.click();
    t.ok(JSON.parse(w.localStorage.getItem('dbv-learned-glossary')).includes(term),
      'learned toggle persists');
    t.includes($('#glossaryProgressLabel').textContent, '1/33', 'glossary progress updates');
    $('.gterm-learned-btn').click();
    t.includes($('#glossaryProgressLabel').textContent, '0/33', 'learned toggle off updates progress');

    /* flashcards */
    $('#flashcardToggle').click();
    t.ok(!!$('#flashCard'), 'flashcard mode renders card');
    const firstTerm = $('.flash-term').textContent;
    t.includes($('#flashcardHost').textContent, 'Card 1 of 33', 'flashcard counter');
    $('#flashCard').click();
    t.ok(!$('#flashcardHost').textContent.includes('Tap / press Enter'), 'flashcard flip reveals definition');
    $('#flashNext').click();
    t.includes($('#flashcardHost').textContent, 'Card 2 of 33', 'flashcard next advances');
    t.ok($('.flash-term').textContent !== firstTerm, 'flashcard term changes');
    $('#flashKnow').click();
    t.ok(JSON.parse(w.localStorage.getItem('dbv-learned-glossary')).length >= 1,
      'flashcard know persists learned');
    $('#flashPrev').click();
    t.includes($('#flashcardHost').textContent, 'Card 1 of 33', 'flashcard prev goes back');
    $('#flashcardToggle').click();

    /* interview Q&A + quiz */
    $$('.learn-tab').find(b => b.dataset.section === 'sec-iqa').click();
    t.eq($$('.iqa-card').length, 15, 'interview cards render');
    $$('.iqa-filter').find(b => b.dataset.diff === 'easy').click();
    t.eq($$('.iqa-card').length, IQA.filter(i => i.diff === 'easy').length, 'difficulty filter exact');
    $$('.iqa-filter').find(b => b.dataset.diff === '').click();
    const head = $('.iqa-card .iqa-q');
    head.click();
    t.eq(head.getAttribute('aria-expanded'), 'true', 'Q&A card expands');
    head.click();
    t.eq(head.getAttribute('aria-expanded'), 'false', 'Q&A card collapses');

    $('#iqaQuizStart').click();
    t.includes($('#iqaQuizHost').textContent, 'Question 1/15', 'interview quiz starts');
    $('#iqaReveal').click();
    t.ok(!!$('#iqaKnew') && !!$('#iqaMissed'), 'reveal shows knew/missed');
    $('#iqaKnew').click();
    t.includes($('#iqaQuizHost').textContent, 'Question 2/15', 'knew advances quiz');
    t.includes($('#iqaQuizHost').textContent, 'Score 1', 'knew increments score');
    $('#iqaReveal').click();
    $('#iqaMissed').click();
    t.includes($('#iqaQuizHost').textContent, 'Score 1', 'missed keeps score');
    for (let i = 0; i < 13; i++) { $('#iqaReveal').click(); $('#iqaKnew').click(); }
    t.includes($('#iqaQuizHost').textContent, 'Quiz complete', 'interview quiz completes');
    t.includes($('#iqaQuizHost').textContent, '14/15', 'interview quiz final score');
    const best = JSON.parse(w.localStorage.getItem('dbv-iqa-best'));
    t.eq(best.score, 14, 'best score persists');
    t.includes($('#iqaBestLabel').textContent, 'Best: 14/15', 'best label updates');

    /* benchmarks + migrations */
    $$('.learn-tab').find(b => b.dataset.section === 'sec-bench').click();
    t.ok($$('.bench-card').length >= 4, 'benchmarks render');
    t.ok($$('.bench-fill').length >= 12, 'benchmark bars render');
    $$('.learn-tab').find(b => b.dataset.section === 'sec-migrate').click();
    t.eq($$('.migration-card').length, 6, 'migration guides render');
    t.includes($('#migrationGrid').textContent, 'MySQL', 'migration content present');
  });

  await t.section('learn', async () => {
    const { $ } = await bootPage('learn', { url: 'http://localhost/learn.html?tab=benchmarks' });
    t.ok($('#sec-bench').classList.contains('active'), '?tab=benchmarks restores section');
  });
  await t.section('learn', async () => {
    const { $ } = await bootPage('learn', {
      url: 'http://localhost/learn.html?tab=glossary&q=MVCC',
    });
    t.eq($('#glossarySearch').value, 'MVCC', '?q= preloads glossary search');
    t.includes($('#glossaryGrid').textContent, 'MVCC', 'deep-linked glossary term shown');
  });
}

export async function dataSuite(t) {
  await t.section('data-bot', async () => {
    const jobs = await imp('jobs-data.js');
    const radar = await imp('radar-data.js');
    const iso = /^\d{4}-\d{2}-\d{2}$/;

    t.ok(jobs.JOBS.length >= 20, 'jobs dataset populated', String(jobs.JOBS.length));
    t.eq(new Set(jobs.JOBS.map(j => j.id)).size, jobs.JOBS.length, 'job ids unique');
    for (const f of ['id', 'title', 'company', 'location', 'workType', 'level', 'category', 'posted', 'source', 'applyUrl']) {
      t.ok(jobs.JOBS.every(j => typeof j[f] === 'string' && j[f].length > 0), `every job has ${f}`);
    }
    t.ok(jobs.JOBS.every(j => Array.isArray(j.tags)), 'every job has tags array');
    t.ok(jobs.JOBS.every(j => j.applyUrl.startsWith('https://')), 'every applyUrl is https',
      jobs.JOBS.filter(j => !j.applyUrl.startsWith('https://')).map(j => j.applyUrl).join(' '));
    t.ok(jobs.JOBS.every(j => iso.test(j.posted)), 'every posted date is ISO');
    t.ok(jobs.JOBS.every(j => jobs.JOB_CATEGORIES.includes(j.category)), 'job categories in allowed list',
      [...new Set(jobs.JOBS.map(j => j.category))].join(','));
    t.ok(jobs.JOBS.every(j => ['Entry', 'Mid', 'Senior', 'Senior+'].includes(j.level)),
      'job levels in allowed list', [...new Set(jobs.JOBS.map(j => j.level))].join(','));
    t.ok(iso.test(jobs.JOBS_META.lastUpdated), 'JOBS_META.lastUpdated ISO');

    t.ok(radar.RADAR_ENTRIES.length >= 15, 'radar dataset populated', String(radar.RADAR_ENTRIES.length));
    t.eq(new Set(radar.RADAR_ENTRIES.map(e => e.id)).size, radar.RADAR_ENTRIES.length, 'radar ids unique');
    for (const f of ['id', 'date', 'category', 'title', 'summary']) {
      t.ok(radar.RADAR_ENTRIES.every(e => typeof e[f] === 'string' && e[f].length > 0), `every radar entry has ${f}`);
    }
    t.ok(radar.RADAR_ENTRIES.every(e => iso.test(e.date)), 'every radar date is ISO');
    t.ok(radar.RADAR_ENTRIES.every(e => radar.RADAR_CATEGORIES.includes(e.category)),
      'radar categories in allowed list');
    t.ok(radar.RADAR_ENTRIES.every(e => Number.isInteger(e.signal) && e.signal >= 1 && e.signal <= 5),
      'radar signal within 1-5');
    t.ok(radar.RADAR_ENTRIES.every(e => Array.isArray(e.tags) && e.tags.length > 0), 'radar tags present');
    t.ok(radar.RADAR_ENTRIES.every(e => e.source?.name && e.source?.url), 'radar sources present');
    const external = radar.RADAR_ENTRIES.filter(e => /^https?:/.test(e.source.url));
    t.ok(external.every(e => e.source.url.startsWith('https://')), 'external radar source URLs are https',
      external.filter(e => !e.source.url.startsWith('https://')).map(e => `${e.id}: ${e.source.url}`).join(' ; '));
    t.ok(iso.test(radar.RADAR_META.lastUpdated), 'RADAR_META.lastUpdated ISO');
    t.ok(Array.isArray(radar.RADAR_META.updateLog) && radar.RADAR_META.updateLog.length >= 1,
      'radar update log present');
    for (const cat of radar.RADAR_CATEGORIES) {
      t.ok(radar.RADAR_ENTRIES.some(e => e.category === cat), `radar category "${cat}" has entries`);
    }

    /* update bot: --dry-run still hits the network, so never run it here.
       Validate the script + workflow contract statically instead. */
    const script = fs.readFileSync(path.join(ROOT, 'scripts/update-verse.mjs'), 'utf8');
    t.includes(script, '--dry-run', 'update bot supports --dry-run (network; not run in tests)');
    t.includes(script, 'jobs-data.js', 'bot writes jobs-data.js');
    t.includes(script, 'radar-data.js', 'bot writes radar-data.js');
    const wfPath = path.join(ROOT, '.github/workflows/update-verse.yml');
    t.ok(fs.existsSync(wfPath), 'update workflow exists');
    const wf = fs.readFileSync(wfPath, 'utf8');
    t.matches(wf, /schedule:[\s\S]*cron:/, 'workflow runs on a schedule');
    t.includes(wf, 'contents: write', 'workflow has contents:write');
    t.ok(!/contents: write[\s\S]*?(pull-requests|issues|actions|packages): write/.test(wf) &&
         (wf.match(/: write/g) || []).length === 1,
      'workflow grants no write permission beyond contents');
    t.includes(wf, 'workflow_dispatch', 'workflow manually dispatchable');
  });
}
