#!/usr/bin/env node
/**
 * tests/run.mjs — DatabaseVerse functional test suite (single entry point).
 *
 *   npm install && npm test        (or: node tests/run.mjs)
 *
 * Boots every real page in jsdom, simulates clicks/inputs/keys, validates
 * data contracts, and checks the intelligence-layer contract (skipping with
 * a warning while that layer is not yet integrated). No network, no build.
 * Exit code is non-zero if any assertion fails.
 */
import { createRunner } from './helpers.mjs';
import { staticSuite } from './static.mjs';
import { navSuite, homeSuite, aiSuite, agentsSuite } from './pages-home.mjs';
import {
  radarSuite, careersSuite, worldsArchSuite, playgroundSuite,
  toolsSuite, learnSuite, dataSuite,
} from './pages-rest.mjs';
import { intelligenceSuite } from './intelligence.mjs';
import { flagshipSuite } from './flagship.mjs';
import { verseAiSuite } from './verse-ai.mjs';
import { bundleSuite } from './bundle.mjs';
import { restoreSuite } from './restore.mjs';
import { e2eSuite } from './e2e.mjs';
import { internshipsSuite } from './internships.mjs';
import { homeV2Suite } from './home-v2.mjs';
import { verse3dSuite } from './verse3d.mjs';
import { nebulaSuite } from './nebula.mjs';
import { verseOsSuite } from './verse-os.mjs';
import { guidesSuite } from './guides.mjs';
import { analyticsSuite } from './analytics.mjs';
import { gameSuite } from './game.mjs';
import { speedSuite } from './speed.mjs';

const started = Date.now();
const t = createRunner();
console.log('DatabaseVerse functional tests\n');

await staticSuite(t);
await navSuite(t);
await homeSuite(t);
await aiSuite(t);
await agentsSuite(t);
await radarSuite(t);
await careersSuite(t);
await worldsArchSuite(t);
await playgroundSuite(t);
await toolsSuite(t);
await learnSuite(t);
await dataSuite(t);
await intelligenceSuite(t);
await flagshipSuite(t);
await verseAiSuite(t);
await restoreSuite(t);
await bundleSuite(t);
await internshipsSuite(t);
await homeV2Suite(t);
await verse3dSuite(t);
await nebulaSuite(t);
await verseOsSuite(t);
await guidesSuite(t);
await analyticsSuite(t);
await gameSuite(t);
await speedSuite(t);
await e2eSuite(t);

const { fail } = t.summary();
console.log(`\nFinished in ${((Date.now() - started) / 1000).toFixed(1)}s`);
process.exit(fail ? 1 : 0);
