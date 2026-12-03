import assert from 'node:assert/strict';
import { lookup } from '../src/data/dictionary';
import { OFFICIAL_CLIPS } from '../src/data/officialClips';
import { newCard, schedule } from '../src/lib/srs';
import { readBackup, readStoredState } from '../src/lib/stateBackup';
import type { State } from '../src/lib/store';

const defaults: State = {
  version: 1,
  onboarded: false,
  profile: {
    level: 'N5', reasons: [], challenges: [], dailyGoalMin: 10,
    reminderOn: false, reminderHour: 20, reminderMinute: 0,
    showFurigana: true, showRomaji: true, showEnglish: true, slowAudio: false,
  },
  cards: {}, days: {}, watched: [], achievements: {}, levelQuiz: {}, userReels: [],
};

const naruto = OFFICIAL_CLIPS.find((clip) => clip.show === 'naruto');
assert.ok(naruto);
const card = newCard('忍者', `yt:${naruto.videoId}`, '忍者', 'ninja', 1000);
const backup = (state: unknown) => JSON.stringify({ app: 'mimi', state });

const legacy = readBackup(backup({ cards: { [card.word]: card }, profile: { level: 'N3' } }), defaults);
assert.ok(legacy);
assert.equal(legacy.onboarded, true);
assert.equal(legacy.profile.level, 'N3');
assert.equal(legacy.profile.dailyGoalMin, 10);
assert.deepEqual(legacy.userReels, []);
assert.equal(legacy.cards[card.word].entry?.meaning, 'ninja');
assert.equal(legacy.cards[card.word].due, card.due);
assert.deepEqual(readStoredState(JSON.parse(JSON.stringify(legacy)), defaults), legacy);
assert.equal(lookup('constructor'), undefined);

const otherVideoId = 'CmsXraEmC90';
const canonicalReel = { id: `user-${otherVideoId}`, videoId: otherVideoId, title: 'Example', addedAt: 0 };
assert.deepEqual(readBackup(backup({ ...defaults, userReels: [canonicalReel] }), defaults)?.userReels, [canonicalReel]);

for (const corrupted of [
  { cards: null },
  { cards: [] },
  { cards: { [card.word]: null } },
  { cards: { [card.word]: { ...card, entry: { surface: card.word } } } },
  { cards: { wrong: card } },
  { ...defaults, profile: { reasons: null } },
  { ...defaults, profile: { reminderHour: 24 } },
  { ...defaults, days: { '2026-12-01': { seconds: '30', reviews: 1, clips: 1 } } },
  { ...defaults, version: 2 },
  { ...defaults, userReels: [{ ...canonicalReel, id: `clip-${otherVideoId}` }] },
  { ...defaults, userReels: [canonicalReel, canonicalReel] },
]) {
  assert.equal(readBackup(backup(corrupted), defaults), null);
}

const unusuallyLongCard = { ...card, interval: Number.MAX_VALUE, ease: Number.MAX_VALUE, reps: 12 };
assert.ok(Number.isFinite(schedule(unusuallyLongCard, 'easy').due));
console.log('OK: backup validation, legacy glossary recovery and review scheduling');
