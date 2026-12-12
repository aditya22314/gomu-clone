// Regression tests for the bug-report fixes (lookup input, quiz pools, listening questions).
import assert from 'node:assert/strict';
import { ALL_ENTRIES } from '../src/data/dictionary';
import { resolveLookup } from '../src/lib/lookupInput';
import { buildQuestion, POOL } from '../src/lib/quiz';

// Romaji resolves to the built-in Japanese word; Japanese passes through; junk is rejected.
assert.equal(resolveLookup('arigatou'), 'ありがとう');
assert.equal(resolveLookup('  大丈夫 '), '大丈夫');
assert.equal(resolveLookup('たべる'), 'たべる');
assert.equal(resolveLookup('İstanbul😀'), null);
assert.equal(resolveLookup('😀'), null);
assert.equal(resolveLookup('   '), null);
// Unknown romaji is left for Jisho to resolve.
assert.equal(resolveLookup('zzqx'), 'zzqx');

// No word appears twice in quiz pools.
assert.equal(new Set(ALL_ENTRIES.map((e) => e.surface)).size, ALL_ENTRIES.length);

// Listening questions never offer a word that sounds the same as the answer.
const homophones = POOL.filter((e) => POOL.some((o) => o !== e && o.reading === e.reading));
assert.ok(homophones.length > 0, 'expected homophones in the pool to test against');
for (const entry of homophones) {
  for (let i = 0; i < 60; i++) {
    const q = buildQuestion(entry);
    if (q.type !== 'listen') continue;
    for (const choice of q.choices) {
      if (choice === q.answer) continue;
      const other = POOL.find((e) => e.surface === choice);
      assert.notEqual(other?.reading, entry.reading, `${choice} sounds like ${entry.surface}`);
    }
  }
}

// Without a Japanese voice there are no listening questions.
for (let i = 0; i < 200; i++) assert.notEqual(buildQuestion(POOL[i % POOL.length], undefined, false).type, 'listen');

console.log('OK: lookup input, quiz pools and listening questions');
