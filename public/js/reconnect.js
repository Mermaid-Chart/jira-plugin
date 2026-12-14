// Reconnect after an expired Mermaid Chart sign-in.
//
// When the stored token no longer works, the Edit or Add dialog shows Mermaid Chart's
// "Invalid/Expired Access Token" page (/oauth/error). Its button posts {action: "logout"}.
// The dialog clears the stored token and closes with RECONNECT_REQUEST; the issue panel then
// reloads, which shows "Connect to Mermaid" so the user can sign in again.

export const RECONNECT_REQUEST = Object.freeze({ reconnect: true });

export function isLogoutMessage(data) {
  return data?.action === "logout";
}

export function isReconnectRequest(data) {
  return data?.reconnect === true;
}

export async function clearTokenAndClose({ jwt, fetchImpl, close }) {
  try {
    await fetchImpl("/logout", {
      method: "post",
      headers: {
        Authorization: `JWT ${jwt}`,
      },
    });
  } catch {
    // The expired token is replaced when the user signs in again; close anyway.
  }
  close(RECONNECT_REQUEST);
}
