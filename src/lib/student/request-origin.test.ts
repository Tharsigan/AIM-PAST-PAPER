import assert from "node:assert/strict";
import test from "node:test";
import { hasSameOrigin } from "../supabase/request-origin.ts";

test("same-origin request guard accepts matching origins", () => {
  const request = new Request("https://aim.example/en/api/v1/profile", {
    method: "PATCH",
    headers: { origin: "https://aim.example" },
  });
  assert.equal(hasSameOrigin(request), true);
});

test("same-origin request guard rejects cross-origin and missing origins", () => {
  const crossOrigin = new Request("https://aim.example/api/v1/profile", {
    method: "PATCH",
    headers: { origin: "https://malicious.example" },
  });
  const missingOrigin = new Request("https://aim.example/api/v1/profile", {
    method: "PATCH",
  });
  assert.equal(hasSameOrigin(crossOrigin), false);
  assert.equal(hasSameOrigin(missingOrigin), false);
});
