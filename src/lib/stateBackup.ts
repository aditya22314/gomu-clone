import { Entry, LEVELS } from '../data/dictionary';
import { OFFICIAL_CLIPS, showById } from '../data/officialClips';
import type { Card } from './srs';
import type { DayStats, Profile, State, UserReel } from './store';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isNonnegative = (value: unknown): value is number => isFiniteNumber(value) && value >= 0;
const inRange = (value: unknown, min: number, max: number): value is number =>
  isFiniteNumber(value) && value >= min && value <= max;
const isIntegerInRange = (value: unknown, min: number, max: number): value is number =>
  inRange(value, min, max) && Number.isInteger(value);
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString);
const isLevel = (value: unknown): value is Profile['level'] => LEVELS.some((level) => level === value);

const profileChecks = {
  level: isLevel,
  reasons: isStringArray,
  challenges: isStringArray,
  dailyGoalMin: (value: unknown) => isIntegerInRange(value, 5, 60),
  reminderOn: isBoolean,
  reminderHour: (value: unknown) => isIntegerInRange(value, 0, 23),
  reminderMinute: (value: unknown) => isIntegerInRange(value, 0, 59),
  showFurigana: isBoolean,
  showRomaji: isBoolean,
  showEnglish: isBoolean,
  slowAudio: isBoolean,
} satisfies Record<keyof Profile, (value: unknown) => boolean>;

function isProfile(value: unknown): value is Partial<Profile> {
  return isRecord(value) && Object.entries(profileChecks).every(([key, check]) => value[key] === undefined || check(value[key]));
}

function isEntry(value: unknown, surface: string): value is Entry {
  return isRecord(value) && value.surface === surface && isString(value.reading) && isString(value.meaning) &&
    (isLevel(value.level) || value.level === 'Other') && isString(value.pos) && (value.base === undefined || isString(value.base));
}

function isCard(value: unknown, key: string): value is Card {
  return isRecord(value) && key.length > 0 && value.word === key &&
    isNonnegative(value.addedAt) && isNonnegative(value.due) && isNonnegative(value.interval) &&
    isFiniteNumber(value.ease) && value.ease > 0 && isNonnegative(value.reps) && isNonnegative(value.lapses) &&
    isString(value.clipId) && isString(value.lineJp) && isString(value.lineEn) &&
    (value.entry === undefined || isEntry(value.entry, key));
}

function legacyGlossaryEntry(card: Card): Entry | undefined {
  if (!card.clipId.startsWith('yt:')) return;
  const clip = OFFICIAL_CLIPS.find((item) => item.videoId === card.clipId.slice(3));
  const word = showById(clip?.show)?.words.find((item) => item.w === card.word);
  if (word) return { surface: word.w, reading: word.r, meaning: word.en, level: word.lv ?? 'Other', pos: 'word' };
}

function readCards(value: unknown): Record<string, Card> | null {
  if (!isRecord(value)) return null;
  const cards: [string, Card][] = [];
  for (const [word, card] of Object.entries(value)) {
    if (!isCard(card, word)) return null;
    const entry = card.entry ?? legacyGlossaryEntry(card);
    cards.push([word, entry && !card.entry ? { ...card, entry } : card]);
  }
  return Object.fromEntries(cards);
}

function isDayStats(value: unknown): value is DayStats {
  return isRecord(value) && isNonnegative(value.seconds) && isNonnegative(value.reviews) && isNonnegative(value.clips);
}

function isDayMap(value: unknown): value is State['days'] {
  return isRecord(value) && Object.entries(value).every(([date, stats]) => /^\d{4}-\d\d-\d\d$/.test(date) && isDayStats(stats));
}

function isAchievementMap(value: unknown): value is State['achievements'] {
  return isRecord(value) && Object.values(value).every(isNonnegative);
}

function isLevelQuiz(value: unknown): value is State['levelQuiz'] {
  return isRecord(value) && Object.entries(value).every(([level, score]) => isLevel(level) && inRange(score, 0, 100));
}

function isUserReel(value: unknown): value is UserReel {
  return isRecord(value) && isString(value.videoId) && /^[A-Za-z0-9_-]{11}$/.test(value.videoId) &&
    value.id === `user-${value.videoId}` && isString(value.title) && isNonnegative(value.addedAt);
}

function isReelList(value: unknown): value is UserReel[] {
  return Array.isArray(value) && value.every(isUserReel) && new Set(value.map((reel) => reel.id)).size === value.length;
}

// Older v1 backups can omit settings and collections added after the first release.
export function readStoredState(value: unknown, defaults: State): State | null {
  if (!isRecord(value)) return null;
  const { version, onboarded, profile, days, watched, achievements, levelQuiz, userReels } = value;
  const cards = readCards(value.cards);
  if (!cards || (version !== undefined && version !== defaults.version) ||
    (onboarded !== undefined && !isBoolean(onboarded)) || (profile !== undefined && !isProfile(profile)) ||
    (days !== undefined && !isDayMap(days)) || (watched !== undefined && !isStringArray(watched)) ||
    (achievements !== undefined && !isAchievementMap(achievements)) || (levelQuiz !== undefined && !isLevelQuiz(levelQuiz)) ||
    (userReels != null && !isReelList(userReels))) return null;
  return {
    version: defaults.version,
    onboarded: onboarded ?? defaults.onboarded,
    profile: { ...defaults.profile, ...profile },
    cards,
    days: days ?? defaults.days,
    watched: watched ?? defaults.watched,
    achievements: achievements ?? defaults.achievements,
    levelQuiz: levelQuiz ?? defaults.levelQuiz,
    userReels: userReels ?? defaults.userReels,
  };
}

export function readBackup(text: string, defaults: State): State | null {
  try {
    const backup: unknown = JSON.parse(text);
    if (!isRecord(backup) || backup.app !== 'mimi') return null;
    const state = readStoredState(backup.state, defaults);
    return state ? { ...state, onboarded: true } : null;
  } catch {
    return null;
  }
}
