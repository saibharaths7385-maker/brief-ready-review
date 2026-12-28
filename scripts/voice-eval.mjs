#!/usr/bin/env node
/**
 * Voice evaluation runner.
 *
 * Usage:
 *   node scripts/voice-eval.mjs <manifest.json> [--source real|simulated]
 *
 * It reads a corpus manifest, complains loudly when the corpus is incomplete, and
 * refuses to invent results. With `--source real` it requires that every sample's
 * audio file exists on disk; recognition itself is done by whatever provider you
 * pass in, so this script stays provider-agnostic and never pretends to have run
 * speech recognition it did not run.
 */
import fs from 'node:fs';
import path from 'node:path';

const [, , manifestPath, ...flags] = process.argv;
const sourceFlag = flags.includes('--source') ? flags[flags.indexOf('--source') + 1] : 'real';

if (!manifestPath) {
  console.error('usage: node scripts/voice-eval.mjs <manifest.json> [--source real|simulated]');
  process.exit(2);
}
if (!['real', 'simulated'].includes(sourceFlag)) {
  console.error(`unknown --source "${sourceFlag}" (expected real or simulated)`);
  process.exit(2);
}
if (!fs.existsSync(manifestPath)) {
  console.error(`manifest not found: ${manifestPath}`);
  process.exit(2);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const languages = ['en', 'hi', 'kn', 'te', 'ta', 'ml', 'mr', 'bn', 'gu', 'ar', 'es', 'fr', 'de'];
const samples = Array.isArray(manifest.samples) ? manifest.samples : [];
const perLanguageTarget = manifest.perLanguageTarget ?? 10;
const mixedTarget = manifest.mixedTarget ?? 50;

const counts = Object.fromEntries(languages.map((code) => [code, samples.filter((s) => s.language === code && !s.mixed).length]));
const mixed = samples.filter((s) => s.mixed).length;
const missing = languages.filter((code) => counts[code] < perLanguageTarget);

if (sourceFlag === 'real') {
  const absent = samples.filter((sample) => !fs.existsSync(path.resolve(path.dirname(manifestPath), sample.audio)));
  const problems = [];
  if (missing.length) problems.push(`languages below target: ${missing.map((code) => `${code} ${counts[code]}/${perLanguageTarget}`).join(', ')}`);
  if (mixed < mixedTarget) problems.push(`mixed-language samples ${mixed}/${mixedTarget}`);
  if (absent.length) problems.push(`${absent.length} recording(s) missing, e.g. ${absent[0].audio}`);
  if (problems.length) {
    console.error('Cannot produce real-speech results:');
    for (const problem of problems) console.error(` - ${problem}`);
    console.error('\nNo results were written. Simulated numbers must never stand in for recognition accuracy.');
    process.exit(1);
  }
}

console.log(JSON.stringify({
  manifest: manifestPath,
  source: sourceFlag,
  samples: samples.length,
  perLanguage: counts,
  mixed,
  status: 'NOT MEASURED — this runner does not perform recognition',
  note: 'Provide transcripts from a real provider run, then aggregate with src/voice/evaluation.ts (summarise).',
}, null, 2));
