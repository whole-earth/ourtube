import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { bundleExtension } from '../scripts/bundle-extension.mjs';

test('a clean checkout can bundle the extension without real project settings', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'ourtube-bundle-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const read = (file) => readFile(join(dir, file), 'utf8');
  const config = {
    appOrigin: 'https://app.example.org',
    url: 'https://backend.example.org',
    key: 'fixture-value-for-bundle-test',
  };
  await bundleExtension(dir, config);
  const manifest = JSON.parse(await read('manifest.json'));
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.deepEqual(manifest.host_permissions, [config.url + '/*']);
  assert.deepEqual(manifest.externally_connectable.matches, [config.appOrigin + '/*']);
  assert.deepEqual(manifest.content_scripts[0].matches, ['https://www.youtube.com/*']);
  const worker = await read(manifest.background.service_worker);
  assert.ok(worker.includes(config.key));
  assert.ok(!worker.includes('__OURTUBE_CONFIG__'));
  for (const file of [
    'manifest.json',
    'popup.js',
    manifest.action.default_popup,
    ...manifest.content_scripts[0].js,
  ]) {
    assert.ok(!(await read(file)).includes(config.key), file);
  }
});
