/**
 * Vercel Serverless Function — POST/GET /api/verse-ai
 * Env: MODEL_API_KEY (required for live Muse), MUSE_MODEL (optional).
 */
import { handleVerseAi, MAX_BODY_BYTES } from '../lib/verse-ai-core.mjs';

export default async function handler(req, res) {
  let body = null;
  if (req.method === 'POST') {
    body = typeof req.body === 'string' ? safeParse(req.body) : req.body;
    if (body && JSON.stringify(body).length > MAX_BODY_BYTES) {
      return res.status(413).json({ error: 'Payload too large' });
    }
  }
  const { status, json } = await handleVerseAi({
    method: req.method,
    body,
    env: process.env,
    ip: (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '',
    origin: req.headers.origin || '',
    host: req.headers.host || '',
  });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(json);
}

function safeParse(s) { try { return JSON.parse(s); } catch { return null; } }
