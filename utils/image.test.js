import { test } from "node:test";
import assert from "node:assert/strict";

import { detectImage } from "./image.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4"/></svg>'
);

test("an SVG payload is uploaded as image/svg+xml with a .svg name", () => {
  assert.deepEqual(detectImage(SVG), {
    contentType: "image/svg+xml",
    extension: "svg",
  });
});

test("an SVG with an XML declaration, comment and doctype is still SVG", () => {
  const svg = Buffer.from(
    `\n<?xml version="1.0" encoding="UTF-8"?>\n<!-- made by Mermaid -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n${SVG}`
  );
  assert.equal(detectImage(svg).extension, "svg");
});

test("a PNG from an older client keeps the PNG name and type", () => {
  assert.deepEqual(detectImage(PNG), {
    contentType: "image/x-png",
    extension: "png",
  });
});

test("anything that is not SVG is treated as PNG", () => {
  assert.equal(detectImage(Buffer.from("not an image")).extension, "png");
  assert.equal(detectImage(Buffer.alloc(0)).extension, "png");
});

test("an SVG with a doctype internal subset is still SVG", () => {
  const svg = Buffer.from(
    '<!DOCTYPE svg [<!ENTITY a "b">]><svg xmlns="http://www.w3.org/2000/svg"/>'
  );
  assert.equal(detectImage(svg).extension, "svg");
});

test("processing instructions and a byte order mark before <svg> are skipped", () => {
  const svg = Buffer.from(
    '﻿<?xml version="1.0"?><?xml-stylesheet href="a.css"?><svg xmlns="http://www.w3.org/2000/svg"/>'
  );
  assert.equal(detectImage(svg).extension, "svg");
});

test("many comments and no <svg> are rejected quickly", () => {
  const input = Buffer.from("<!-- a -->".repeat(400) + "x");
  const start = process.hrtime.bigint();
  assert.equal(detectImage(input).extension, "png");
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(ms < 50, `took ${ms} ms`);
});
