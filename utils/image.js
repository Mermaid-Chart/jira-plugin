const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

/**
 * The editor sends diagrams as SVG; diagrams saved before that were PNG. A PNG always starts
 * with the same 4 bytes, so anything else that contains `<svg` is SVG.
 * PNG keeps the type this app has always used.
 */
export function detectImage(buffer) {
  const bytes = Buffer.from(buffer);
  const isPng = bytes.subarray(0, 4).equals(PNG_SIGNATURE);
  if (!isPng && bytes.subarray(0, 4096).toString("utf8").includes("<svg")) {
    return { contentType: "image/svg+xml", extension: "svg" };
  }
  return { contentType: "image/x-png", extension: "png" };
}
