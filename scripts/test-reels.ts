import assert from 'node:assert/strict';
import { parseYouTubeId, type ReelLine, reelLineAt } from '../src/data/reels';

const video = 'CmsXraEmC90';
for (const source of [
  video,
  ` https://www.youtube.com/watch?feature=share&v=${video} `,
  `youtube.com/shorts/${video}/?feature=share`,
  `https://m.youtube.com/live/${video}`,
  `https://music.youtube.com/watch?v=${video}`,
  `https://youtu.be/${video}?t=30`,
  `https://www.youtube-nocookie.com/embed/${video}`,
]) {
  assert.equal(parseYouTubeId(source), video, source);
}
for (const source of [
  'not a video',
  `https://example.org/watch?v=${video}`,
  `https://youtube.com.example.org/shorts/${video}`,
  `https://youtube.com@example.org/watch?v=${video}`,
  `https://user:password@youtube.com/watch?v=${video}`,
  `ftp://youtube.com/watch?v=${video}`,
  `https://youtube.com:8080/watch?v=${video}`,
  `https://youtube.com/shorts/${video}extra`,
  `https://youtu.be/${video}/more`,
]) {
  assert.equal(parseYouTubeId(source), null, source);
}

const lines: ReelLine[] = [
  { start: 1, end: 4, tokens: [{ s: '一' }] },
  { start: 3, end: 5, tokens: [{ s: '二' }] },
  { start: 8, end: 9, tokens: [{ s: '三' }] },
];
assert.equal(reelLineAt(lines, 0.9), undefined);
assert.equal(reelLineAt(lines, 1), lines[0]);
assert.equal(reelLineAt(lines, 3), lines[1]);
assert.equal(reelLineAt(lines, 5), undefined);
assert.equal(reelLineAt(lines, 8), lines[2]);
assert.equal(reelLineAt(lines, 9), undefined);

console.log('Reel links and caption boundaries passed');
