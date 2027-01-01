import assert from "node:assert/strict";
import test from "node:test";
import {
  canTransitionQuestion,
  getWorkflowPermission,
} from "./authorization.ts";

test("question workflow enforces role-specific approval and publishing", () => {
  assert.equal(canTransitionQuestion("editor", "draft", "review"), true);
  assert.equal(canTransitionQuestion("editor", "review", "approved"), false);
  assert.equal(canTransitionQuestion("reviewer", "review", "approved"), true);
  assert.equal(
    canTransitionQuestion("reviewer", "approved", "published"),
    false,
  );
  assert.equal(canTransitionQuestion("reviewer", "review", "draft"), true);
  assert.equal(canTransitionQuestion("publisher", "review", "draft"), false);
  assert.equal(
    canTransitionQuestion("publisher", "approved", "published"),
    true,
  );
  assert.equal(canTransitionQuestion("editor", "published", "draft"), true);
});

test("workflow permissions match the destination state", () => {
  assert.equal(getWorkflowPermission("review"), "content:write");
  assert.equal(getWorkflowPermission("approved"), "review:approve");
  assert.equal(getWorkflowPermission("published"), "workflow:publish");
  assert.equal(getWorkflowPermission("draft"), "content:write");
  assert.equal(getWorkflowPermission("draft", "review"), "review:approve");
});
