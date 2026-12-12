import { ALL_ENTRIES, Entry, hasKanji, joinTokens } from '../data/dictionary';

type QType = 'meaning' | 'reading' | 'listen' | 'context';
export type Question = { entry: Entry; type: QType; choices: string[]; answer: string; sentence?: { jp: string; en: string } };
type Context = { jp: string; en: string };

export const POOL = ALL_ENTRIES.filter((e) => e.pos !== 'symbol' && e.pos !== 'name');

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export function buildQuestion(entry: Entry, ctx?: Context, canListen = true): Question {
  const types: QType[] = canListen ? ['meaning', 'listen'] : ['meaning'];
  if (hasKanji(entry.surface)) types.push('reading');
  // the sentence the word was saved from makes a fill-in-the-blank question
  const tokens = ctx?.jp.split(' ') ?? [];
  const canBlank = tokens.length > 1 && tokens.includes(entry.surface);
  if (canBlank) types.push('context', 'context');
  const type = types[Math.floor(Math.random() * types.length)];
  const field = (e: Entry) => (type === 'meaning' ? e.meaning : type === 'reading' ? e.reading : e.surface);
  const answer = field(entry);
  const candidates = shuffle(
    POOL.filter(
      (e) =>
        e.surface !== entry.surface &&
        field(e) !== answer &&
        (type !== 'reading' || hasKanji(e.surface)) &&
        // words that sound the same can't be told apart by ear
        (type !== 'listen' || e.reading !== entry.reading),
    ),
  );
  // prefer distractors from the same level so the quiz isn't too easy
  const others = [...candidates.filter((e) => e.level === entry.level), ...candidates.filter((e) => e.level !== entry.level)];
  const distractors: string[] = [];
  for (const o of others) {
    const v = field(o);
    if (!distractors.includes(v)) distractors.push(v);
    if (distractors.length === 3) break;
  }
  const sentence =
    type === 'context' && ctx ? { jp: joinTokens(tokens.map((t) => (t === entry.surface ? '＿＿' : t)).join(' ')), en: ctx.en } : undefined;
  return { entry, type, answer, choices: shuffle([answer, ...distractors]), sentence };
}

