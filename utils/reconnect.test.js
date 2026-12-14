import { test } from "node:test";
import assert from "node:assert/strict";

import {
  RECONNECT_REQUEST,
  isLogoutMessage,
  isReconnectRequest,
  clearTokenAndClose,
} from "../public/js/reconnect.js";

test("the expired sign-in page's button message is recognised", () => {
  // Mermaid Chart's /oauth/error posts this from either plugin.js (MC or CP .invalidateToken()).
  assert.equal(isLogoutMessage({ action: "logout" }), true);
  for (const data of [
    { action: "save", data: {} },
    { action: "cancel" },
    { type: "mermaid-chart-jira-back", action: "navigateBack" },
    "logout",
    null,
    undefined,
  ]) {
    assert.equal(isLogoutMessage(data), false, JSON.stringify(data));
  }
});

test("the dialog clears the stored token, then closes asking the panel to reconnect", async () => {
  const calls = [];
  await clearTokenAndClose({
    jwt: "jwt-1",
    fetchImpl: async (url, options) => {
      calls.push(["fetch", url, options.method, options.headers.Authorization]);
      return { ok: true };
    },
    close: (data) => calls.push(["close", data]),
  });
  assert.deepEqual(calls, [
    ["fetch", "/logout", "post", "JWT jwt-1"],
    ["close", RECONNECT_REQUEST],
  ]);
});

test("the dialog still closes for a reconnect when clearing the token fails", async () => {
  const closed = [];
  await clearTokenAndClose({
    jwt: "jwt-1",
    fetchImpl: async () => {
      throw new Error("network");
    },
    close: (data) => closed.push(data),
  });
  assert.deepEqual(closed, [RECONNECT_REQUEST]);
});

test("only a dialog closed for a reconnect makes the panel reload", () => {
  assert.equal(isReconnectRequest(RECONNECT_REQUEST), true);
  for (const data of [undefined, null, {}, { chart: { documentID: "d" }, replace: true }]) {
    assert.equal(isReconnectRequest(data), false, JSON.stringify(data));
  }
});
