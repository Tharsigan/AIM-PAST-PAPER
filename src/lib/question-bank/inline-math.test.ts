import assert from "node:assert/strict";
import test from "node:test";
import { parseInlineMath } from "./inline-math.ts";

test("parseInlineMath splits inline and display LaTeX expressions", () => {
  const segments = parseInlineMath(
    "The force is $F = ma$ and energy is $$E = mc^2$$.",
  );
  assert.deepEqual(segments, [
    { type: "text", value: "The force is " },
    { type: "math", value: "F = ma", display: false },
    { type: "text", value: " and energy is " },
    { type: "math", value: "E = mc^2", display: true },
    { type: "text", value: "." },
  ]);
});

test("parseInlineMath preserves escaped dollar signs", () => {
  const segments = parseInlineMath("Price is \\$100 and $x = 2$.");
  assert.deepEqual(segments, [
    { type: "text", value: "Price is " },
    { type: "text", value: "$" },
    { type: "text", value: "100 and " },
    { type: "math", value: "x = 2", display: false },
    { type: "text", value: "." },
  ]);
});
