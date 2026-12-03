import { ensureSvgPixelDimensions } from './svgImage.js';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

/**
 * Download a diagram attachment as the signed-in Jira user.
 *
 * The Connect panel used the attachment URL directly, which relied on the Jira session cookie.
 * A Forge Custom UI iframe runs on another origin, so fetch it with requestJira instead.
 * `redirect=false` returns the bytes rather than a redirect to the media host.
 *
 * New diagrams are SVG; ones attached before that are PNG. Jira may send either as
 * application/octet-stream, so the kind comes from the bytes, not the Content-Type.
 * Returns null for a chart saved without an attachment.
 */
async function downloadDiagram(attachmentId, requestJira) {
  if (!attachmentId) {
    return null;
  }
  const res = await requestJira(`/rest/api/2/attachment/content/${encodeURIComponent(attachmentId)}?redirect=false`);
  if (!res.ok) {
    const err = new Error(`Failed to load attachment ${attachmentId} (${res.status})`);
    err.status = res.status;
    throw err;
  }
  const blob = await res.blob();
  const head = new Uint8Array(await blob.slice(0, PNG_SIGNATURE.length).arrayBuffer());
  if (PNG_SIGNATURE.every((byte, i) => head[i] === byte)) {
    return { kind: 'png', blob };
  }
  const text = await blob.text();
  return /<svg[\s>]/i.test(text) ? { kind: 'svg', svg: text } : { kind: 'png', blob };
}

/**
 * An object URL for an <img> (the issue panel tiles). SVG gets an image/svg+xml type, which
 * <img> needs, and pixel dimensions, because an SVG sized in % collapses to nothing in an <img>.
 * Returns null for a chart saved without an attachment.
 */
export async function loadThumbnail(attachmentId, { requestJira, createObjectURL }) {
  const diagram = await downloadDiagram(attachmentId, requestJira);
  if (!diagram) {
    return null;
  }
  if (diagram.kind === 'svg') {
    return createObjectURL(new Blob([ensureSvgPixelDimensions(diagram.svg)], { type: 'image/svg+xml' }));
  }
  return createObjectURL(diagram.blob);
}

/**
 * What the full-screen viewer needs: SVG markup (mounted inline so zoom stays sharp) or, for a
 * diagram attached as PNG, an object URL. Returns null for a chart saved without an attachment.
 */
export async function loadDiagram(attachmentId, { requestJira, createObjectURL }) {
  const diagram = await downloadDiagram(attachmentId, requestJira);
  if (!diagram) {
    return null;
  }
  return diagram.kind === 'svg' ? diagram : { kind: 'png', src: createObjectURL(diagram.blob) };
}
