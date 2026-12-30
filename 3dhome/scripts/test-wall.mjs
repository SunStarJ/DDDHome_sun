import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import WebSocket from 'ws';
import { testApplication } from './server-test-helpers.mjs';

test('wall display is scoped to one HA identity and cannot use the managed bridge', async t => {
  const app = await testApplication(t, { addonIngress: true, peerAddress: () => '172.30.32.2', displayUserId: 'wall' });
  const headers = { 'x-remote-user-id': 'wall', 'x-remote-user-groups': 'system-users' };
  const get = (path, opts = headers) => app.request('/api/' + path, 'GET', undefined, opts);
  assert.equal((await get('layout', {})).status, 403);
  assert.equal((await get('layout', { ...headers, 'x-remote-user-id': 'other' })).status, 403);
  assert.equal((await get('layout', { ...headers, 'x-remote-user-groups': 'system-admin' })).json().wallDisplay, undefined);
  assert.equal((await get('layout')).json().wallDisplay, true);
  assert.equal((await get('layout')).json().controlOnly, true);
  assert.deepEqual((await get('settings')).json(), { managed: true, wallUser: 'wall' });
  assert.equal((await get('layout/history')).status, 403);
  for (const path of ['layout', 'layout/import', 'preferences', 'settings']) {
    assert.equal((await app.request('/api/' + path, 'PUT', {}, headers)).status, 403);
  }
  const ws = new WebSocket(app.base.replace('http:', 'ws:') + '/api/ha/websocket', { headers });
  assert.match((await once(ws, 'error'))[0].message, /403/);
});
