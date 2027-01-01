import assert from "node:assert/strict";
import test from "node:test";
import {
  hasPdfSignature,
  MAX_SOURCE_PDF_BYTES,
} from "./source-file-validation.ts";

test("PDF signature is accepted within the first 1024 bytes", () => {
  const bytes = new Uint8Array(405);
  bytes.set(new TextEncoder().encode("%PDF-1.7"), 397);
  assert.equal(hasPdfSignature(bytes), true);
});

test("PDF signature beyond the header window and non-PDF bytes are rejected", () => {
  const bytes = new Uint8Array(1100);
  bytes.set(new TextEncoder().encode("%PDF-1.7"), 1025);
  assert.equal(hasPdfSignature(bytes), false);
  assert.equal(hasPdfSignature(new TextEncoder().encode("not a PDF")), false);
});

test("source PDF size limit is 50 MiB", () => {
  assert.equal(MAX_SOURCE_PDF_BYTES, 50 * 1024 * 1024);
});
