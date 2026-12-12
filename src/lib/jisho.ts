import { Entry, Level, lookup } from '../data/dictionary';
import { toHiragana } from './romaji';

// Online lookups for words that aren't in the built-in dictionary (for example, words in real video subtitles).
// Uses Jisho.org's public search API. Saved cards keep a local dictionary snapshot.

type JishoResult = {
  slug: string;
  jlpt: string[];
  japanese: { word?: string; reading?: string }[];
  senses: { english_definitions: string[]; parts_of_speech: string[] }[];
};

const pending = new Map<string, Promise<Entry | null>>();
export const JAPANESE = /[ぁ-んァ-ヶー一-龯々]/;

function levelFrom(tags: string[]): Level | 'Other' {
  const levels = tags.map((t) => t.replace('jlpt-', '').toUpperCase()).filter((t) => /^N[1-5]$/.test(t)) as Level[];
  // jisho lists the easiest level first when there are several
  return [...levels].sort((a, b) => b.localeCompare(a))[0] ?? 'Other';
}

export function lookupOnline(surface: string, hint?: { reading?: string; base?: string; pos?: string }): Promise<Entry | null> {
  const known = lookup(surface);
  if (known) return Promise.resolve(known);
  const query = hint?.base && hint.base !== '*' ? hint.base : surface;
  const key = JSON.stringify([surface, query, hint?.reading, hint?.pos]);
  const existing = pending.get(key);
  if (existing) return existing;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const request = Promise.resolve()
    .then(() => fetch(`https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(query)}`, { signal: controller.signal }))
    .then(async (r) => (r.ok ? r.json() : null))
    .then((json: { data: JishoResult[] } | null) => {
      const hit = json?.data?.[0];
      if (!hit) return null;
      const jp = hit.japanese[0] ?? {};
      const sense = hit.senses[0];
      // A romaji search ("arigatou") is saved under the Japanese word, not the letters typed.
      const japanese = JAPANESE.test(surface) ? surface : jp.word ?? jp.reading;
      if (!japanese) return null;
      return {
        surface: japanese,
        reading: toHiragana(hint?.reading ?? jp.reading ?? surface),
        meaning: hit.senses
          .slice(0, 2)
          .map((s) => s.english_definitions.slice(0, 3).join('; '))
          .join(' / '),
        level: levelFrom(hit.jlpt),
        pos: (hint?.pos ?? sense?.parts_of_speech?.[0] ?? 'word').toLowerCase(),
        base: query !== surface && JAPANESE.test(query) ? query : undefined,
      };
    })
    .catch(() => null)
    .finally(() => {
      clearTimeout(timeout);
      pending.delete(key);
    });
  pending.set(key, request);
  return request;
}
