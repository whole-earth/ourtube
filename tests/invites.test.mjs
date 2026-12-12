import test from 'node:test';
import assert from 'node:assert/strict';
import { inviteId, inviteLink, rememberSetup, setupParams } from '../src/lib/invites.ts';
const origin = 'https://ourtube.example';
const id = 'abcdefab-1234-5678-9abc-eeeeeeeeeeee';
test('invite links round trip and reject malformed or foreign links', () => {
  assert.equal(inviteId(inviteLink(origin, id), origin), id);
  assert.equal(inviteId(id.toUpperCase(), origin), id);
  for (const value of [
    '-'.repeat(36),
    origin + '/?person=' + id,
    origin + '.evil/app?person=' + id,
    'javascript:alert(1)',
    origin + '/app?person=',
  ])
    assert.equal(inviteId(value, origin), null);
});
test('OAuth callback restores the setup intent exactly once', () => {
  const storage = new Map();
  globalThis.sessionStorage = {
    setItem: (k, v) => storage.set(k, v),
    getItem: (k) => storage.get(k),
    removeItem: (k) => storage.delete(k),
  };
  globalThis.location = new URL(origin + '/app?view=account');
  globalThis.history = { replaceState() {} };
  rememberSetup(inviteLink(origin, id), 'a'.repeat(32));
  const params = setupParams();
  assert.equal(params.get('person'), id);
  assert.equal(params.get('view'), 'friends');
  assert.equal(params.get('extension'), 'a'.repeat(32));
  assert.equal(setupParams().get('person'), null);
});
