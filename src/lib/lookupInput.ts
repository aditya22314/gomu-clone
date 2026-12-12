import { ALL_ENTRIES } from '../data/dictionary';
import { JAPANESE } from './jisho';
import { toRomaji } from './romaji';

const ROMAJI = /^[a-zōū' -]+$/i;
const romajiKey = (s: string) => s.toLowerCase().replace(/[' -]/g, '').replace(/ō|oo/g, 'ou').replace(/ū/g, 'uu');

// Turns what the learner typed into the word to look up: Japanese as typed, romaji matched to a built-in word
// when possible (otherwise Jisho resolves it), anything else rejected.
export function resolveLookup(input: string): string | null {
  const q = input.trim();
  if (!q) return null;
  if (JAPANESE.test(q)) return q;
  if (!ROMAJI.test(q)) return null;
  const key = romajiKey(q);
  const local = ALL_ENTRIES.find((e) => e.pos !== 'symbol' && romajiKey(toRomaji(e.reading)) === key && e.surface !== e.reading)
    ?? ALL_ENTRIES.find((e) => e.pos !== 'symbol' && romajiKey(toRomaji(e.reading)) === key);
  return local?.surface ?? q;
}
