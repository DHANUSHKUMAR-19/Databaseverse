/**
 * Verse AI suite — backend core (mocked fetch, no network, no real key),
 * frontend launcher/panel/modes/on-device fallback, webpage layer.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, PAGES, bootPage, readPage, sleep } from './helpers.mjs';
import {
  handleVerseAi, validatePayload, systemPrompt, parseStructured,
  _resetRateLimit, MODES, ACTIONS,
} from '../lib/verse-ai-core.mjs';

const mockOk = async (url, opts) => ({
  ok: true, status: 200,
  json: async () => ({
    model: 'muse-spark-1.3',
    choices: [{ message: { content: 'Use **PostgreSQL** first. See [Compare](/compare/).' } }],
    usage: { prompt_tokens: 10, completion_tokens: 20 },
  }),
});

export async function verseAiSuite(t) {
  await t.section('verse-ai backend', async () => {
    _resetRateLimit();
    // health: no key
    let r = await handleVerseAi({ method: 'GET', env: {} });
    t.eq(r.status, 200, 'health 200 without key');
    t.eq(r.json.configured, false, 'health configured:false without key');
    t.ok(!JSON.stringify(r.json).includes('MODEL_API_KEY='), 'health leaks no key material');
    // health: with key (fake)
    r = await handleVerseAi({ method: 'GET', env: { MODEL_API_KEY: 'test-key-not-real' } });
    t.eq(r.json.configured, true, 'health configured:true with key');
    t.eq(r.json.model, 'muse-spark-1.3', 'default model is muse-spark-1.3');
    // validation
    t.ok(validatePayload(null).error, 'validate: null body rejected');
    t.ok(validatePayload({ mode: 'nope', messages: [{ role: 'user', content: 'hi' }] }).error, 'validate: unknown mode rejected');
    t.ok(validatePayload({ mode: 'guide', action: 'nope', messages: [{ role: 'user', content: 'hi' }] }).error, 'validate: unknown action rejected');
    t.ok(validatePayload({ messages: [] }).error, 'validate: empty messages rejected');
    t.ok(validatePayload({ messages: [{ role: 'system', content: 'x' }] }).error, 'validate: system role from client rejected');
    t.ok(validatePayload({ messages: [{ role: 'user', content: 'x'.repeat(4001) }] }).error, 'validate: oversized message rejected');
    t.ok(!validatePayload({ mode: 'sql', messages: [{ role: 'user', content: 'hi' }] }).error, 'validate: good payload passes');
    // prompts
    for (const mode of Object.keys(MODES)) {
      const p = systemPrompt(mode, null, { page: 'AI Verse' });
      t.includes(p, 'Never invent job listings', `${mode}: honesty rules in system prompt`);
      t.includes(p, '23 databases', `${mode}: site knowledge in system prompt`);
    }
    t.includes(systemPrompt('guide', 'recommend-stack'), 'JSON object', 'recommend-stack asks for structured JSON');
    // no key POST -> 503 configured:false
    _resetRateLimit();
    r = await handleVerseAi({ method: 'POST', env: {}, body: { mode: 'guide', messages: [{ role: 'user', content: 'chat app' }] } });
    t.eq(r.status, 503, 'POST without key is 503');
    t.eq(r.json.configured, false, 'POST without key reports configured:false');
    // mocked Muse call
    _resetRateLimit();
    let seen = null;
    r = await handleVerseAi({
      method: 'POST', env: { MODEL_API_KEY: 'test-key-not-real' },
      body: { mode: 'guide', action: 'recommend-stack', messages: [{ role: 'user', content: 'chat app' }], context: { page: 'Home' } },
      fetchFn: async (url, opts) => { seen = { url, opts }; return mockOk(url, opts); },
    });
    t.eq(r.status, 200, 'mocked Muse call succeeds');
    t.includes(r.json.reply, 'PostgreSQL', 'reply passed through');
    t.eq(seen.url, 'https://api.meta.ai/v1/chat/completions', 'calls Meta Model API chat completions');
    t.eq(seen.opts.headers.Authorization, 'Bearer test-key-not-real', 'key sent as Bearer to API only');
    const sent = JSON.parse(seen.opts.body);
    t.eq(sent.model, 'muse-spark-1.3', 'request model default');
    t.eq(sent.messages[0].role, 'system', 'system prompt first');
    // structured parsing
    t.eq(parseStructured('```json\n{"a":1}\n```').a, 1, 'parseStructured fenced JSON');
    t.eq(parseStructured('not json'), null, 'parseStructured garbage -> null');
    // upstream errors mapped, key not leaked
    _resetRateLimit();
    r = await handleVerseAi({
      method: 'POST', env: { MODEL_API_KEY: 'test-key-not-real' },
      body: { messages: [{ role: 'user', content: 'hi' }] },
      fetchFn: async () => ({ ok: false, status: 401, json: async () => ({ error: 'bad key test-key-not-real' }) }),
    });
    t.eq(r.status, 502, 'upstream 401 mapped to 502');
    t.ok(!JSON.stringify(r.json).includes('test-key-not-real'), 'upstream error does not leak key');
    // cross-origin blocked
    _resetRateLimit();
    r = await handleVerseAi({ method: 'POST', env: {}, origin: 'https://evil.example', host: 'databaseverse.com', body: { messages: [{ role: 'user', content: 'hi' }] } });
    t.eq(r.status, 403, 'cross-origin POST blocked');
    // rate limit
    _resetRateLimit();
    let limited = false;
    for (let i = 0; i < 25; i++) {
      const rr = await handleVerseAi({ method: 'POST', env: {}, ip: '1.2.3.4', body: { messages: [{ role: 'user', content: 'hi' }] } });
      if (rr.status === 429) limited = true;
    }
    t.ok(limited, 'rate limit triggers per IP');
    _resetRateLimit();
    // adapters exist and import core
    for (const f of ['api/verse-ai.js', 'netlify/functions/verse-ai.mjs', 'functions/api/verse-ai.js', 'lib/verse-ai-core.mjs', '.env.example']) {
      t.ok(fs.existsSync(path.join(ROOT, f)), `${f} exists`);
    }
    t.includes(fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8'), 'MODEL_API_KEY=', '.env.example documents key var');
    t.ok(Object.keys(ACTIONS).length >= 6, 'agent actions defined');
  });

  await t.section('verse-ai frontend', async () => {
    for (const p of PAGES) {
      const html = readPage(p);
      t.includes(html, 'css/verse-ai.css', `${p}: verse-ai stylesheet linked`);
      t.includes(html, 'css/webpage.css', `${p}: webpage layer linked`);
      t.includes(html, 'initVerseAi', `${p}: Verse AI initialised`);
    }
    const { document: d, window: w, $ } = await bootPage('ai');
    await sleep(30);
    t.ok($('#verseAiLauncher'), 'launcher rendered');
    t.ok($('#verseAiPanel'), 'panel rendered');
    t.eq($('#verseAiPanel').hidden, true, 'panel starts hidden');
    t.includes($('#vaiStatus').textContent, 'On-device', 'no backend -> honest on-device label');
    $('#verseAiLauncher').click();
    t.eq($('#verseAiPanel').hidden, false, 'launcher opens panel');
    t.eq(d.querySelectorAll('[data-vai-mode]').length, 5, 'five agent modes');
    // suggested prompt -> on-device answer
    const prompt = d.querySelector('.vai-prompt');
    t.ok(prompt, 'suggested prompts shown');
    prompt.click();
    await sleep(30);
    const msgs = d.querySelectorAll('.vai-msg-assistant .vai-msg-body');
    t.ok(msgs.length >= 2, 'assistant answered on-device');
    t.ok(d.querySelector('.vai-msg-user'), 'user message rendered');
    // mode switch to SQL + typed query
    d.querySelector('[data-vai-mode="sql"]').click();
    t.eq(d.querySelector('[data-vai-mode="sql"]').getAttribute('aria-pressed'), 'true', 'SQL mode selected');
    $('#vaiInput').value = 'SELECT name FROM users WHERE age > 18';
    $('#vaiForm').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
    await sleep(30);
    t.includes(d.querySelector('#vaiMessages').textContent, 'WHERE', 'SQL explainer fallback answers');
    // clear + close + Escape
    $('#vaiClear').click();
    t.eq(d.querySelectorAll('.vai-msg').length, 0, 'clear chat empties messages');
    d.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    t.eq($('#verseAiPanel').hidden, true, 'Escape closes panel');
    // CTA on ai/agents pages
    t.ok(d.querySelector('[data-verse-ai-open]'), 'ai page has Verse AI CTA');
    const agents = readPage('agents');
    t.includes(agents, 'data-verse-ai-open', 'agents page has Verse AI CTA');
  });

  await t.section('webpage layer', async () => {
    const css = fs.readFileSync(path.join(ROOT, 'css/webpage.css'), 'utf8');
    t.includes(css, '.page-hero', 'webpage: page heroes restyled');
    t.includes(css, 'text-align:left', 'webpage: heroes left-aligned (not slides)');
    t.includes(css, '.gen-toc', 'webpage: generated TOC styled');
    t.includes(css, '@media print', 'webpage: print layout retained');
    const gen = fs.readFileSync(path.join(ROOT, 'database/postgresql.html'), 'utf8');
    t.includes(gen, 'gen-toc', 'generated db page has in-page TOC');
    t.includes(gen, 'gen-next', 'generated db page has next-steps footer');
    t.includes(gen, 'verse-ai.css', 'generated page loads Verse AI');
    t.includes(gen, 'initVerseAi', 'generated page initialises Verse AI');
    const sheet = fs.readFileSync(path.join(ROOT, 'cheatsheets/sql.html'), 'utf8');
    t.includes(sheet, 'gen-toc', 'cheat sheet has TOC (webpage on screen)');
    const ids = [...gen.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
    t.eq(new Set(ids).size, ids.length, 'generated page: no duplicate ids after TOC');
  });
}
