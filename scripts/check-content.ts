// Checks that every word in every scene has a dictionary entry.
import { CLIPS } from '../src/data/clips';
import { ALL_ENTRIES, isPunctuation, lookup } from '../src/data/dictionary';

let missing = 0;
for (const clip of CLIPS) {
  for (const line of clip.lines) {
    for (const t of line.jp.split(' ').filter(Boolean)) {
      if (!isPunctuation(t) && !lookup(t)) {
        console.log(`missing: "${t}" in ${clip.id}`);
        missing++;
      }
    }
  }
}
const ids = new Set(CLIPS.map((c) => c.id));
if (ids.size !== CLIPS.length) { console.log('duplicate clip ids'); missing++; }
// A word listed twice in the dictionary shows up twice in quiz pools.
const raw = require('fs').readFileSync(require('path').join(__dirname, '../src/data/dictionary.ts'), 'utf8') as string;
const surfaces = [...raw.matchAll(/^d\('([^']+)'/gm)].map((m) => m[1]);
const dupes = surfaces.filter((w, i) => surfaces.indexOf(w) !== i);
if (dupes.length) { console.log(`duplicate dictionary words: ${dupes.join(', ')}`); missing++; }
if (ALL_ENTRIES.length !== new Set(ALL_ENTRIES.map((e) => e.surface)).size) { console.log('duplicate quiz entries'); missing++; }
console.log(missing ? `${missing} problem(s)` : `OK: ${CLIPS.length} scenes, all words covered`);
process.exit(missing ? 1 : 0);
