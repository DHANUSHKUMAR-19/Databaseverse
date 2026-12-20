/**
 * Netlify Function — /.netlify/functions/verse-ai
 * Add a redirect so the frontend can call /api/verse-ai:
 *   /api/verse-ai  /.netlify/functions/verse-ai  200
 * (in netlify.toml or _redirects). Env: MODEL_API_KEY, MUSE_MODEL.
 */
import { handleVerseAi, MAX_BODY_BYTES } from '../../lib/verse-ai-core.mjs';

export default async (req, context) => {
  let body = null;
  if (req.method === 'POST') {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: 'Payload too large' });
    try { body = JSON.parse(text); } catch { body = null; }
  }
  const url = new URL(req.url);
  const { status, json: payload } = await handleVerseAi({
    method: req.method,
    body,
    env: process.env,
    ip: context?.ip || req.headers.get('x-nf-client-connection-ip') || '',
    origin: req.headers.get('origin') || '',
    host: url.host,
  });
  return json(status, payload);
};

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
