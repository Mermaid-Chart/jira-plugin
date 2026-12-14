import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isReconnectRequest, reconnect } from './reconnect.js';

test('only a dialog closed for an expired sign-in asks for a reconnect', () => {
  assert.equal(isReconnectRequest({ reconnect: true }), true);
  for (const payload of [undefined, null, {}, { chart: { documentID: 'd' }, replace: true }, { reconnect: 'yes' }]) {
    assert.equal(isReconnectRequest(payload), false, JSON.stringify(payload));
  }
});

/** Records the order of calls; `signIn` succeeds at once, and `signedIn()` waits for its onLogin. */
function fakes({ afterLogout = { mcAccessToken: '', loginURL: 'https://test.mermaid.ai/login', loginState: 's1' } } = {}) {
  const calls = [];
  let loads = 0;
  let loggedIn = Promise.resolve();
  return {
    calls,
    signedIn: () => loggedIn,
    deps: {
      remote: async (path, options) => {
        calls.push(['remote', path, options?.method]);
        return { ok: true };
      },
      clearSession: async () => calls.push(['clearSession']),
      load: async () => {
        loads += 1;
        calls.push(['load', loads]);
        return loads === 1 ? afterLogout : { mcAccessToken: 'fresh-token', MC_BASE_URL: 'https://test.mermaid.ai' };
      },
      signIn: ({ loginURL, loginState, onLogin }) => {
        calls.push(['signIn', loginURL, loginState]);
        loggedIn = onLogin('fresh-token');
      },
      reopen: (data) => calls.push(['reopen', data.mcAccessToken]),
    },
  };
}

test('reconnect clears the expired token, signs in again and reopens the dialog with the new token', async () => {
  const { calls, deps, signedIn } = fakes();
  await reconnect(deps);
  await signedIn();
  assert.deepEqual(calls, [
    ['remote', '/forge/logout', 'POST'],
    ['clearSession'],
    ['load', 1],
    ['signIn', 'https://test.mermaid.ai/login', 's1'],
    ['load', 2],
    ['reopen', 'fresh-token'],
  ]);
});

test('reconnect still restarts sign-in when clearing the stored token fails', async () => {
  const { calls, deps, signedIn } = fakes();
  deps.remote = async (path) => {
    calls.push(['remote', path]);
    throw Object.assign(new Error('logout failed'), { status: 500 });
  };
  await reconnect(deps);
  await signedIn();
  assert.deepEqual(
    calls.map(([name]) => name),
    ['remote', 'clearSession', 'load', 'signIn', 'load', 'reopen'],
  );
});

test('without a login URL the panel is left showing Connect to Mermaid, and nothing reopens', async () => {
  const { calls, deps } = fakes({ afterLogout: { mcAccessToken: '', loginURL: '', loginState: '' } });
  await reconnect(deps);
  assert.deepEqual(
    calls.map(([name]) => name),
    ['remote', 'clearSession', 'load'],
  );
});

test('the dialog is not reopened when the new sign-in did not give the panel a token', async () => {
  const { calls, deps, signedIn } = fakes();
  deps.load = async () => {
    calls.push(['load']);
    return { mcAccessToken: '', loginURL: 'u', loginState: 's' };
  };
  await reconnect(deps);
  await signedIn();
  assert.equal(calls.some(([name]) => name === 'reopen'), false);
});
