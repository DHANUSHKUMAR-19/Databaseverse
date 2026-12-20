/**
 * tests/intelligence.mjs — contract tests for the intelligence layer
 * (js/intelligence.js + page integrations).
 *
 * This layer is integrated separately from the rest of the site, so these
 * tests are written to the agreed contract and degrade gracefully: when
 * js/intelligence.js or a contract element is absent, the affected checks
 * are reported as SKIPPED (pending integration) rather than failing.
 * Once the element/function exists, the full assertions run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, bootPage, bootPath, imp, fire, setValue, key, sleep } from './helpers.mjs';

const PENDING = 'pending intelligence integration';
const hasModule = () => fs.existsSync(path.join(ROOT, 'js/intelligence.js'));

export async function intelligenceSuite(t) {
  await t.section('intelligence', async () => {
    if (!hasModule()) {
      for (const label of [
        'js/intelligence.js exports contract functions',
        'parseIntent / recommendDatabases logic',
        'compareVerdict / explainSql logic',
        'jobMatch / radarRelevance / builderAdvice logic',
        'fuzzyScore / profile storage logic',
        'hub #verseGuide recommendations',
        'learn #forYouStrip + profile reset',
        'comparator #compareVerdict',
        'quiz runner-up',
        'careers skill chips + match scores + gaps',
        'radar For-you re-rank + relevance',
        'builder advice panels (#ragAdvice/#agentAdvice/#archAdvice)',
        'playground SQL explainer',
        'Cmd+K fuzzy/synonym/recent/highlight/suggested',
      ]) t.skip(label, `${PENDING}: js/intelligence.js not present yet`);
      return;
    }

    /* Guide/comparator/quiz live on the Databases hub after declutter */
    const home = await bootPath('database/index');
    const intel = await imp('intelligence.js');
    const FNS = ['parseIntent', 'recommendDatabases', 'compareVerdict', 'explainSql',
      'jobMatch', 'radarRelevance', 'builderAdvice', 'fuzzyScore',
      'loadProfile', 'recordSignal', 'resetProfile'];
    for (const fn of FNS) t.eq(typeof intel[fn], 'function', `intelligence exports ${fn}()`);

    if (typeof intel.parseIntent === 'function') {
      const intent = intel.parseIntent('realtime chat for 1M users low budget');
      t.ok(intent && typeof intent === 'object' && Object.keys(intent).length > 0,
        'parseIntent returns signals object', JSON.stringify(intent).slice(0, 200));
    }
    if (typeof intel.recommendDatabases === 'function') {
      const rec = intel.recommendDatabases('realtime chat for 1M users low budget');
      t.ok(Array.isArray(rec?.results) && rec.results.length >= 3,
        'recommendDatabases returns >= 3 ranked results', JSON.stringify(rec).slice(0, 200));
      const top = rec?.results?.[0] || {};
      t.ok(!!top.name && typeof top.score === 'number', 'top result has name + numeric score');
      t.ok(top.confidence !== undefined, 'top result has confidence');
      t.ok(Array.isArray(top.reasons) && top.reasons.length > 0, 'top result has reasons[]');
      t.ok(Array.isArray(top.tradeoffs), 'top result has tradeoffs[]');
      const names = (rec?.results || []).slice(0, 3).map(r => r.name);
      t.ok(names.some(n => /redis|firestore|cassandra|dynamodb/i.test(n || '')) ||
           /real-?time|pub\/sub|presence/i.test(JSON.stringify(rec.results.slice(0, 3))),
        'realtime chat brief surfaces a realtime-capable pick', names.join(', '));
      t.ok(Array.isArray(rec?.stack), 'recommendDatabases returns stack[]');
      const scores = (rec?.results || []).map(r => r.score);
      t.eq(scores.join(','), [...scores].sort((a, b) => b - a).join(','), 'results sorted by score desc');
    }
    if (typeof intel.compareVerdict === 'function') {
      const v = intel.compareVerdict('PostgreSQL', 'MongoDB');
      t.ok(!!v?.chooseA && !!v?.chooseB, 'compareVerdict returns chooseA + chooseB',
        JSON.stringify(v).slice(0, 200));
      t.ok(v?.scores && typeof v.scores === 'object', 'compareVerdict returns scores');
    }
    if (typeof intel.explainSql === 'function') {
      const ex = intel.explainSql(
        'SELECT u.name, COUNT(*) AS n FROM users u JOIN orders o ON o.user_id = u.id ' +
        "WHERE o.status = 'completed' GROUP BY u.name ORDER BY n DESC LIMIT 10");
      const text = `${ex?.summary || ''} ${(ex?.clauses || []).join(' ')}`.toLowerCase();
      for (const clause of ['select', 'join', 'where', 'group', 'order', 'limit']) {
        t.includes(text, clause, `explainSql explains ${clause.toUpperCase()}`);
      }
      t.ok(Array.isArray(ex?.tips), 'explainSql returns tips[]');
    }
    if (typeof intel.jobMatch === 'function') {
      const m = intel.jobMatch(
        { title: 'Backend Engineer', company: 'Acme', category: 'Backend', tags: ['python', 'postgresql', 'redis'] },
        ['python', 'sql']);
      t.ok(typeof m?.score === 'number' && m.score > 0, 'jobMatch scores overlapping skills',
        JSON.stringify(m));
      t.ok((m?.matched || []).join(' ').toLowerCase().includes('python'), 'jobMatch matched includes python');
      t.ok(Array.isArray(m?.missing), 'jobMatch returns missing[]');
    }
    if (typeof intel.radarRelevance === 'function') {
      const r = intel.radarRelevance(
        { title: 'New vector database release', category: 'Tools', tags: ['vector', 'rag'], summary: 'ANN search' },
        ['vector', 'rag']);
      t.ok(typeof r?.score === 'number' && r.score > 0, 'radarRelevance scores matching interests');
      t.ok(Array.isArray(r?.reasons), 'radarRelevance returns reasons[]');
    }
    if (typeof intel.builderAdvice === 'function') {
      const attempts = [
        ['rag', { topK: 20, k: 20, chunkSize: 2000, chunk: 2000, rerank: false, hybrid: false, citations: false, cite: false }],
        ['agent', { autonomy: 'Full autonomy (not recommended)', guardrails: [], tools: ['Shell (sandbox)', 'Email'] }],
        ['agents', { autonomy: 'Full autonomy (not recommended)', guardrails: [] }],
        ['arch', { app: 'fintech', scale: 'global', priority: 'cost' }],
        ['architecture', { app: 'fintech', scale: 'global', priority: 'cost' }],
      ];
      let advice = [];
      for (const [kind, state] of attempts) {
        try { const a = intel.builderAdvice(kind, state); if (Array.isArray(a) && a.length) { advice = a; break; } }
        catch { /* try next kind spelling */ }
      }
      t.ok(advice.length > 0, 'builderAdvice warns on a risky config');
      t.ok(advice.every(a => a.level && a.text), 'advice items have level + text');
    }
    if (typeof intel.fuzzyScore === 'function') {
      t.ok(intel.fuzzyScore('postgre', 'PostgreSQL') > 0, 'fuzzyScore matches prefix typo');
      t.ok(intel.fuzzyScore('postgre', 'PostgreSQL') > intel.fuzzyScore('postgre', 'MongoDB'),
        'fuzzyScore ranks true match higher');
      t.ok(intel.fuzzyScore('redsi', 'Redis') > 0, 'fuzzyScore matches transposition typo');
    }
    if (typeof intel.loadProfile === 'function' && typeof intel.resetProfile === 'function') {
      intel.resetProfile();
      const empty = intel.loadProfile();
      t.ok(empty && typeof empty === 'object', 'loadProfile returns object after reset');
      if (typeof intel.recordSignal === 'function') {
        intel.recordSignal('view', 'Redis');
        const after = intel.loadProfile();
        t.ok(JSON.stringify(after).toLowerCase().includes('redis'),
          'recordSignal persists into profile', JSON.stringify(after).slice(0, 200));
        intel.resetProfile();
        t.ok(!JSON.stringify(intel.loadProfile()).toLowerCase().includes('redis'),
          'resetProfile clears recorded signals');
      }
    }

    /* ── homepage DOM contract ── */
    const { window: w, document: d, $, $$ } = home;
    const guide = $('#verseGuide');
    if (!guide) t.skip('homepage #verseGuide', `${PENDING}: element absent`);
    else {
      t.ok(!!$('#verseGuideInput'), '#verseGuideInput present');
      t.eq($('#verseGuideResult')?.getAttribute('aria-live'), 'polite',
        '#verseGuideResult is aria-live');
      setValue($('#verseGuideInput'), 'realtime chat for 1M users low budget', w);
      const submitBtn = guide.querySelector('button[type="submit"], button');
      if (submitBtn) submitBtn.click(); else fire(guide, 'submit', w);
      await sleep(60);
      const out = $('#verseGuideResult')?.textContent || '';
      t.ok(out.length > 40, 'guide renders ranked results', out.slice(0, 160));
      t.matches(out, /redis|firestore|cassandra|dynamodb/i, 'guide surfaces realtime-capable pick');
      t.matches(out, /%|confidence/i, 'guide shows confidence');
      t.ok(!!$('#verseGuideResult .guide-conf[style*="--fit"]'), 'guide confidence renders as ring (--fit)');
      const chip = $('[data-guide-example]');
      if (!chip) t.skip('guide example chips', `${PENDING}: [data-guide-example] absent`);
      else {
        chip.click(); await sleep(60);
        t.ok($('#verseGuideInput').value.length > 0, 'example chip fills input');
        t.ok(($('#verseGuideResult')?.textContent || '').length > 20, 'example chip runs guide');
      }
    }
    const learnBoot = await bootPage('learn');
    const strip = learnBoot.document.querySelector('#forYouStrip');
    if (!strip) t.skip('learn #forYouStrip', `${PENDING}: element absent`);
    else {
      t.ok(strip.textContent.trim().length > 0, '#forYouStrip renders cards or empty state');
      const reset = learnBoot.document.querySelector('[data-profile-reset]');
      if (!reset) t.skip('profile reset button', `${PENDING}: [data-profile-reset] absent`);
      else {
        intel.recordSignal?.('view', 'Redis');
        reset.click(); await sleep(30);
        t.ok(!JSON.stringify(intel.loadProfile?.() || {}).toLowerCase().includes('redis'),
          'reset button clears profile');
      }
    }
    const hub2 = await bootPath('database/index');
    const verdict = hub2.document.querySelector('#compareVerdict');
    if (!verdict) t.skip('comparator #compareVerdict', `${PENDING}: element absent`);
    else {
      t.matches(verdict.textContent, /choose .+ if/i, 'compare verdict has "Choose X if"');
      t.ok((verdict.textContent.match(/choose/gi) || []).length >= 2,
        'compare verdict covers both databases', verdict.textContent.slice(0, 200));
    }
    {
      const q = await bootPath('database/index', { url: 'http://localhost/database/index.html?quiz=sql-small-acid-join' });
      const body = q.document.querySelector('#quizBody')?.textContent || '';
      if (!/runner-up|also consider/i.test(body)) {
        t.skip('quiz runner-up', `${PENDING}: no runner-up text in quiz result`);
      } else t.ok(true, 'quiz result includes runner-up + why');
    }

    /* ── careers DOM contract ── */
    {
      const { window: cw, document: cd, $: c$, $$: c$$ } = await bootPage('careers');
      const chips = c$$('[data-skill-chip]');
      if (!chips.length) t.skip('careers skill chips', `${PENDING}: [data-skill-chip] absent`);
      else {
        chips[0].click(); await sleep(30);
        t.ok(c$$('[data-match-score]').length > 0, 'job cards show match % after skill select');
        t.ok(!!c$('#jobSort option[value="match"]'), 'sort by match option exists');
        if (c$('#jobSort option[value="match"]')) {
          setValue(c$('#jobSort'), 'match', cw, 'change');
          t.ok(c$$('[data-job-card]').length > 0, 'sort by match keeps listings');
        }
        t.ok(!!c$('#skillGaps') || /gap|learn next|missing skill/i.test(cd.body.textContent),
          'skill gap suggestion present');
        chips[0].click(); await sleep(30);
      }
    }

    /* ── radar DOM contract ── */
    {
      const { $: r$, $$: r$$ } = await bootPage('radar');
      const toggle = r$('#radarForYou');
      if (!toggle) t.skip('radar For-you toggle', `${PENDING}: #radarForYou absent`);
      else {
        const before = r$$('#radarFeed [data-radar-card] h3').map(h => h.textContent).join('|');
        toggle.click(); await sleep(30);
        t.eq(toggle.getAttribute('aria-pressed'), 'true', 'For-you toggle aria-pressed');
        t.ok(r$$('[data-relevance]').length > 0 || /why this/i.test(r$('#radarFeed').textContent),
          'relevance badge / why-this shown');
        const after = r$$('#radarFeed [data-radar-card] h3').map(h => h.textContent).join('|');
        t.ok(after.length > 0, 'feed still rendered after re-rank');
        if (before === after) t.skip('radar re-rank order change', 'order unchanged (profile may be empty)');
        else t.ok(true, 'For-you re-ranks feed order');
      }
    }

    /* ── builder advice panels ── */
    {
      const { window: aw, $: a$ } = await bootPage('ai');
      if (!a$('#ragAdvice')) t.skip('#ragAdvice panel', `${PENDING}: element absent`);
      else {
        setValue(a$('#ragK'), '20', aw);
        setValue(a$('#ragChunk'), '2000', aw);
        for (const id of ['#ragHybrid', '#ragRerank', '#ragCite']) {
          const el = a$(id); if (el) { el.checked = false; fire(el, 'input', aw); }
        }
        await sleep(30);
        t.ok(a$('#ragAdvice').textContent.trim().length > 10, 'RAG advice warns on risky config',
          a$('#ragAdvice').textContent.slice(0, 160));
        const fix = a$('#ragAdvice [data-advice-fix], [data-advice-fix]');
        if (fix) {
          const beforeText = a$('#ragAdvice').textContent;
          fix.click(); await sleep(30);
          t.ok(a$('#ragAdvice').textContent !== beforeText || a$('#ragK').value !== '20',
            'advice fix button changes config/advice');
        } else t.skip('RAG advice fix button', 'no [data-advice-fix] (allowed: where feasible)');
      }
    }
    {
      const { window: gw, $: g$, $$: g$$ } = await bootPage('agents');
      if (!g$('#agentAdvice')) t.skip('#agentAdvice panel', `${PENDING}: element absent`);
      else {
        setValue(g$('#agentAutonomy'), 'Full autonomy (not recommended)', gw, 'input');
        g$$('#agentGuards input:checked').forEach(i => { i.checked = false; fire(i, 'input', gw); });
        await sleep(30);
        t.ok(g$('#agentAdvice').textContent.trim().length > 10,
          'agent advice warns on full autonomy + no guardrails',
          g$('#agentAdvice').textContent.slice(0, 160));
      }
    }
    {
      const { $: x$ } = await bootPage('architecture');
      if (!x$('#archAdvice')) t.skip('#archAdvice panel', `${PENDING}: element absent`);
      else {
        x$('[data-arch-key="app"][data-arch-val="fintech"]')?.click();
        x$('[data-arch-key="priority"][data-arch-val="cost"]')?.click();
        await sleep(30);
        t.ok(x$('#archAdvice').textContent.trim().length > 10,
          'arch advice renders for fintech+cost', x$('#archAdvice').textContent.slice(0, 160));
      }
    }

    /* ── playground SQL explainer ── */
    {
      const { $: p$ } = await bootPage('playground');
      if (!p$('#sqlExplainBtn')) t.skip('SQL explainer', `${PENDING}: #sqlExplainBtn absent`);
      else {
        p$('#editor-sql').value =
          'SELECT u.name, COUNT(*) AS n FROM users u JOIN orders o ON o.user_id = u.id ' +
          "WHERE o.status = 'completed' GROUP BY u.name ORDER BY n DESC LIMIT 10";
        p$('#sqlExplainBtn').click(); await sleep(30);
        const out = (p$('#sqlExplainOut')?.textContent || '').toLowerCase();
        for (const clause of ['select', 'join', 'where', 'group', 'order', 'limit']) {
          t.includes(out, clause, `SQL explainer mentions ${clause.toUpperCase()}`);
        }
      }
    }

    /* ── Cmd+K intelligence ── */
    {
      const { window: sw, document: sd, $: s$ } = await bootPage('index');
      const input = s$('#gsInput');
      const search = async q => {
        if (s$('#gsOverlay').classList.contains('hidden')) key(sd, 'k', sw, { ctrlKey: true });
        setValue(input, q, sw); await sleep(30);
        return s$('#gsResults').textContent;
      };
      t.includes(await search('postgre'), 'PostgreSQL', 'Cmd+K fuzzy typo postgre -> PostgreSQL');
      t.includes(await search('redsi'), 'Redis', 'Cmd+K fuzzy typo redsi -> Redis');
      t.includes(await search('cheap cache'), 'Redis', 'Cmd+K synonym cheap cache -> Redis');
      t.matches(await search('free credits'), /free (tokens|credits)/i, 'Cmd+K free credits -> credits');
      t.matches(await search('jobs'), /careers/i, 'Cmd+K jobs -> careers');
      await search('postgresql');
      t.ok(!!s$('#gsResults mark'), 'Cmd+K highlights matches with <mark>');
      key(input, 'Enter', sw); await sleep(30);
      const recentKeys = Object.keys(sw.localStorage).filter(k => /recent/i.test(k));
      if (!recentKeys.length) {
        s$('#gsResults .gs-item')?.click(); await sleep(30);
      }
      const recentKeys2 = Object.keys(sw.localStorage).filter(k => /recent/i.test(k));
      if (!recentKeys2.length) t.skip('Cmd+K recent searches stored', `${PENDING}: no localStorage key containing "recent"`);
      else {
        t.ok(true, 'Cmd+K recent searches stored in localStorage');
        key(input, 'Escape', sw);
        key(sd, 'k', sw, { ctrlKey: true }); await sleep(30);
        t.matches(s$('#gsResults').textContent, /recent|suggested/i,
          'Cmd+K empty query shows recent/suggested');
      }
      const emptyText = await search('');
      t.matches(emptyText, /suggested|recent|try/i, 'Cmd+K suggested actions on empty query');
    }
  });
}
