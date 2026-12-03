import type { Level } from './dictionary';
import { OFFICIAL_CLIPS } from './officialClips';
import { GENERATED_REELS } from './reels.generated';

// A token from the subtitle tokenizer: surface, reading (hiragana), dictionary form, part of speech.
export type ReelToken = { s: string; r?: string; b?: string; p?: string };
export type ReelLine = { start: number; end: number; tokens: ReelToken[]; en?: string };

export type Reel = {
  id: string;
  videoId: string; // YouTube video id, played through YouTube's official embedded player
  title: string;
  channel: string; // credited on screen
  level: Level | 'Other';
  start?: number;
  end?: number;
  lines?: ReelLine[]; // timed Japanese subtitles, made with scripts/import-subtitles.ts
  show?: string; // officialClips Show.id
  jaCaptions?: boolean; // YouTube has Japanese captions for it
};

// The official clips, with tap-to-learn subtitles merged in where they have been imported,
// followed by any other imported videos.
const generated = new Map(GENERATED_REELS.map((r) => [r.videoId, r]));
export const REELS: Reel[] = [
  ...OFFICIAL_CLIPS.map((c) => {
    const g = generated.get(c.videoId);
    return { ...c, id: `clip-${c.videoId}`, ...(g?.lines?.length ? { lines: g.lines, start: g.start, end: g.end } : {}) };
  }),
  ...GENERATED_REELS.filter((r) => !OFFICIAL_CLIPS.some((c) => c.videoId === r.videoId)),
];

export function reelLineAt(lines: ReelLine[], now: number): ReelLine | undefined {
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line.start <= now && now < line.end) return line;
  }
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com']);
const EMBED_HOSTS = new Set(['youtube-nocookie.com', 'www.youtube-nocookie.com']);

export function parseYouTubeId(input: string): string | null {
  const value = input.trim();
  if (VIDEO_ID.test(value)) return value;

  let url: URL;
  try {
    url = new URL(/^[\w-]+(\.[\w-]+)+\//.test(value) ? `https://${value}` : value);
  } catch {
    return null;
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return null;

  const host = url.hostname;
  const path = url.pathname.replace(/\/$/, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = path.slice(1);
  } else if (YOUTUBE_HOSTS.has(host)) {
    id = path === '/watch' ? url.searchParams.get('v') : /^\/(?:shorts|embed|live)\/([^/]+)$/.exec(path)?.[1] ?? null;
  } else if (EMBED_HOSTS.has(host)) {
    id = /^\/embed\/([^/]+)$/.exec(path)?.[1] ?? null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}
