// Materialise assets/og-preview.png from its base64 source at deploy time.
// The PNG is stored as text (assets/og-preview.png.b64) so it can be
// committed through text-only tooling; Netlify runs this as the build
// command before publishing. Locally the PNG already exists and this is
// a no-op rewrite with identical bytes.
import { readFileSync, writeFileSync } from 'node:fs';

const b64 = readFileSync(new URL('../assets/og-preview.png.b64', import.meta.url), 'utf8');
const png = Buffer.from(b64.replace(/\s+/g, ''), 'base64');
if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
  throw new Error('og-preview.png.b64 did not decode to a PNG');
}
writeFileSync(new URL('../assets/og-preview.png', import.meta.url), png);
console.log(`og-preview.png written (${png.length} bytes)`);
