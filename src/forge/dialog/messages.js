const MERMAID_HOST = /(^|\.)(mermaidchart\.com|mermaid\.ai)$/;

/**
 * Only Mermaid Chart pages may post a diagram to the dialog: https mermaidchart.com / mermaid.ai
 * hosts, or the configured Mermaid Chart origin (local dev).
 */
export function isMermaidOrigin(origin, baseUrl) {
  try {
    if (baseUrl && origin === new URL(baseUrl).origin) {
      return true;
    }
    const url = new URL(origin);
    return url.protocol === 'https:' && MERMAID_HOST.test(url.hostname);
  } catch {
    return false;
  }
}

/**
 * What a message from the Mermaid Chart iframe asks the dialog to do (same messages as Connect:
 * plugin.js posts `{action: 'save', data}` and, from the expired sign-in page, `{action: 'logout'}`;
 * the Jira back button posts `mermaid-chart-jira-back`).
 */
export function interpretMessage(data) {
  if (!data || typeof data !== 'object') {
    return { type: 'ignore' };
  }
  if (data.type === 'mermaid-chart-jira-back' && data.action === 'navigateBack') {
    return { type: 'back' };
  }
  if (data.action === 'save' && data.data && typeof data.data === 'object') {
    return { type: 'save', chart: data.data };
  }
  // Mermaid Chart's expired sign-in page (/oauth/error) posts 'logout' from its reconnect button.
  if (data.action === 'logout') {
    return { type: 'reconnect' };
  }
  // 'cancel' did nothing in the Connect dialogs.
  return { type: 'ignore' };
}

/**
 * The Mermaid Chart page shown in the dialog, signed in through /oauth/frame (same pages as Connect).
 * `pluginAction=edit` tells the Mermaid Chart editor that the diagram is already on the issue, so its
 * button reads "Save diagram" rather than "Insert diagram".
 *
 * Every redirect here is another serverless round trip before the editor starts loading, so the URL
 * avoids the two Mermaid Chart would add: `/oauth/frame/` (308 to `/oauth/frame`) and the legacy
 * `/diagrams/:id/version/vX.Y/edit` path (308 to `/diagrams/:id/edit`, which drops the version).
 */
export function buildFrameUrl(baseUrl, accessToken, mode, image) {
  const redirect =
    mode === 'edit'
      ? `/app/projects/${image.projectID}/diagrams/${image.documentID}/edit?pluginSource=jira&pluginAction=edit`
      : `/app/plugins/confluence/select?pluginSource=jira`;
  return `${baseUrl}/oauth/frame?token=${encodeURIComponent(accessToken)}&redirect=${encodeURIComponent(redirect)}`;
}
