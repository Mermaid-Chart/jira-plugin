/**
 * Reconnect after an expired Mermaid Chart sign-in.
 *
 * When the stored token no longer works, the Edit or Add window shows Mermaid Chart's
 * "Invalid/Expired Access Token" page (/oauth/error). Its button posts `{action: 'logout'}`;
 * the dialog then closes with RECONNECT_REQUEST and the panel calls reconnect().
 */
export const RECONNECT_REQUEST = Object.freeze({ reconnect: true });

/** True when a dialog was closed to ask for a new sign-in (and not to save a chart). */
export function isReconnectRequest(payload) {
  return payload?.reconnect === true;
}

/**
 * Clear the expired token, start the panel's own sign-in, and reopen the dialog once signed in.
 *
 * @param {object} deps
 * @param {(path: string, options?: object) => Promise<unknown>} deps.remote Calls the app server.
 * @param {() => Promise<void>} deps.clearSession Drops Mermaid Chart's frame cookie.
 * @param {() => Promise<object|undefined>} deps.load Reloads the panel; resolves to /forge/panel-init data.
 * @param {(options: object) => void} deps.signIn startSignIn, with openUrl and remote already bound.
 * @param {(data: object) => void} deps.reopen Opens the dialog again with the fresh panel data.
 */
export async function reconnect({ remote, clearSession, load, signIn, reopen }) {
  try {
    await remote('/forge/logout', { method: 'POST' });
  } catch {
    // The token is cleared again when the new one is saved; sign-in can still go ahead.
  }
  await clearSession();

  // With no valid token, panel-init returns a fresh login URL (and the panel shows Connect to Mermaid).
  const signedOut = await load();
  if (!signedOut?.loginURL) {
    return;
  }

  signIn({
    loginURL: signedOut.loginURL,
    loginState: signedOut.loginState,
    onLogin: async () => {
      const signedIn = await load();
      if (signedIn?.mcAccessToken) {
        reopen(signedIn);
      }
    },
  });
}
