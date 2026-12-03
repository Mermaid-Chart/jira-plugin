import { test } from 'node:test';
import assert from 'node:assert/strict';

import { loadThumbnail, loadDiagram } from './thumbnail.js';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20"/></svg>';
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

// Jira can serve attachment bytes as octet-stream, which <img> will not render as SVG.
const svgResponse = (type = 'application/octet-stream') =>
  new Response(SVG, { status: 200, headers: { 'Content-Type': type } });

test('an SVG attachment becomes an image/svg+xml object URL even when Jira sends another type', async () => {
  const blobs = [];
  const url = await loadThumbnail('10001', {
    requestJira: async () => svgResponse(),
    createObjectURL: (blob) => {
      blobs.push(blob);
      return 'blob:panel/svg';
    },
  });
  assert.equal(url, 'blob:panel/svg');
  assert.equal(blobs[0].type, 'image/svg+xml');
  assert.match(await blobs[0].text(), /<svg/);
});

test('loadDiagram returns the SVG markup for an SVG attachment', async () => {
  const diagram = await loadDiagram('10001', {
    requestJira: async () => svgResponse('image/svg+xml'),
    createObjectURL: () => assert.fail('SVG is mounted inline, no object URL needed'),
  });
  assert.equal(diagram.kind, 'svg');
  assert.match(diagram.svg, /^<svg/);
});

test('loadDiagram returns an object URL for an older PNG attachment', async () => {
  const diagram = await loadDiagram('10001', {
    requestJira: async () => new Response(PNG_BYTES, { status: 200, headers: { 'Content-Type': 'image/png' } }),
    createObjectURL: () => 'blob:panel/png',
  });
  assert.deepEqual(diagram, { kind: 'png', src: 'blob:panel/png' });
});

test('loadDiagram returns null for a chart saved without an attachment', async () => {
  const diagram = await loadDiagram(undefined, {
    requestJira: () => assert.fail('must not request'),
    createObjectURL: () => assert.fail('must not create a URL'),
  });
  assert.equal(diagram, null);
});

test('loadDiagram rejects with the status when the download fails', async () => {
  await assert.rejects(
    loadDiagram('10001', {
      requestJira: async () => new Response('gone', { status: 404 }),
      createObjectURL: () => assert.fail('must not create a URL'),
    }),
    (err) => err.status === 404,
  );
});

test('the attachment bytes are fetched as the user and turned into an object URL', async () => {
  const paths = [];
  const blobs = [];
  const url = await loadThumbnail('10001', {
    requestJira: async (path) => {
      paths.push(path);
      return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'image/png' } });
    },
    createObjectURL: (blob) => {
      blobs.push(blob);
      return 'blob:panel/1';
    },
  });
  assert.equal(url, 'blob:panel/1');
  assert.deepEqual(paths, ['/rest/api/2/attachment/content/10001?redirect=false']);
  assert.deepEqual([...new Uint8Array(await blobs[0].arrayBuffer())], [1, 2, 3]);
});

test('a failed download rejects with the status', async () => {
  await assert.rejects(
    loadThumbnail('10001', {
      requestJira: async () => new Response('gone', { status: 404 }),
      createObjectURL: () => assert.fail('must not create a URL'),
    }),
    (err) => err.status === 404,
  );
});

test('a chart saved without an attachment gets no thumbnail and makes no request', async () => {
  const url = await loadThumbnail(undefined, {
    requestJira: () => assert.fail('must not request'),
    createObjectURL: () => assert.fail('must not create a URL'),
  });
  assert.equal(url, null);
});
