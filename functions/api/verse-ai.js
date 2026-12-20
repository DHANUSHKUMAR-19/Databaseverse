/**
 * Cloudflare Pages Function — POST/GET /api/verse-ai
 * Env (Pages → Settings → Environment variables): MODEL_API_KEY, MUSE_MODEL.
 */
import { handleVerseAi, MAX_BODY_BYTES } from '../../lib/verse-ai-core.mjs';

export async function onRequest({ request, env }) {
  let body = null;
  if (request.method === 'POST') {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Payload too large' });
    try { body = JSON.parse(text); } catch { body = null; }
  }
  const url = new URL(request.url);
  const { status, json: payload } = await handleVerseAi({
    method: request.method,
    body,
    env,
    ip: request.headers.get('cf-connecting-ip') || '',
    origin: request.headers.get('origin') || '',
    host: url.host,
  });
  return json(status, payload);
}

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
