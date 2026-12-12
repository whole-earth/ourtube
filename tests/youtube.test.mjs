import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYouTubeUrl } from '../src/lib/youtube.ts';

test('accepts watch, Shorts, live and share links with timestamp', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    'https://youtube.com/shorts/jfKfPfyJRdk',
    'https://youtu.be/jfKfPfyJRdk',
    'https://m.youtube.com/live/jfKfPfyJRdk',
  ]) {
    assert.equal(parseYouTubeUrl(url)?.id, 'jfKfPfyJRdk');
  }
  assert.deepEqual(parseYouTubeUrl('https://youtu.be/jfKfPfyJRdk?t=1h2m3s'), {
    id: 'jfKfPfyJRdk',
    start: 3723,
  });
  assert.equal(parseYouTubeUrl('https://youtu.be/jfKfPfyJRdk?t=99999999').start, 86400);
});
test('rejects arbitrary hosts, credentials, malformed IDs and dangerous schemes', () => {
  for (const url of [
    'javascript:alert(1)',
    'https://youtube.com.evil.test/watch?v=jfKfPfyJRdk',
    'https://evil.test/?v=jfKfPfyJRdk',
    'https://user:pass@youtube.com/watch?v=jfKfPfyJRdk',
    'https://youtube.com/watch?v=short',
    'file:///etc/passwd',
    'not a url',
  ])
    assert.equal(parseYouTubeUrl(url), null);
});
