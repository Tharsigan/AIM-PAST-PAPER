import assert from "node:assert/strict";
import test from "node:test";
import {
  detectLanguage,
  extractMathExpressions,
  parseAnswerKeyText,
  segmentPaperText,
} from "./parser.ts";

test("detectLanguage identifies Tamil and English text", () => {
  assert.equal(detectLanguage("ஒரு பொருள் $v$ வேகத்துடன் செல்கிறது."), "ta");
  assert.equal(detectLanguage("A particle moves with uniform velocity."), "en");
});

test("segmentPaperText extracts Paper 1 MCQs with five options and math", () => {
  const sample = `
1. A particle of mass $m$ moves with speed $v$. Its kinetic energy is:
(1) $\\frac{1}{2}mv$
(2) $\\frac{1}{2}mv^2$
(3) $mv^2$
(4) $2mv^2$
(5) $m^2v$

2. In the diagram shown below, calculate the current $I$.
(1) 1 A (2) 2 A (3) 3 A (4) 4 A (5) 5 A
`;
  const questions = segmentPaperText(sample, 1);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].questionNumber, "1");
  assert.equal(questions[0].kind, "mcq");
  assert.equal(questions[0].options.length, 5);
  assert.ok(questions[0].mathExpressions.includes("m"));
  assert.equal(questions[1].hasDiagramHint, true);
});

test("segmentPaperText classifies Paper 2 structured and essay questions", () => {
  const sample = `
1. (a) Define simple harmonic motion. [4 marks]
(b) Find the period of oscillation.

2. Derive the expression for gravitational potential energy. [15 marks]
`;
  const questions = segmentPaperText(sample, 2);
  assert.equal(questions.length, 2);
  assert.equal(questions[0].kind, "structured");
  assert.equal(questions[0].marks, 4);
  assert.equal(questions[1].kind, "essay");
  assert.equal(questions[1].marks, 15);
});

test("parseAnswerKeyText parses common DOE marking scheme formats", () => {
  const key = parseAnswerKeyText("1. (3)  2 - 5\nQ3: 1\n04) (2)");
  assert.equal(key.get("1"), 3);
  assert.equal(key.get("2"), 5);
  assert.equal(key.get("3"), 1);
  assert.equal(key.get("4"), 2);
});

test("extractMathExpressions captures inline and display LaTeX", () => {
  const math = extractMathExpressions("Given $F = ma$ and $$E = mc^2$$.");
  assert.deepEqual(math.sort(), ["E = mc^2", "F = ma"]);
});

test("segmentPaperText handles Tamil MCQs with chemical notation and table hints", () => {
  const tamilSample = `
1. கீழே உள்ள அட்டவணைப்படி $H_2SO_4$ அமிலத்தின் மூலர் திணிவு யாது?
(1) $98\\text{ g mol}^{-1}$
(2) $49\\text{ g mol}^{-1}$
(3) $64\\text{ g mol}^{-1}$
(4) $32\\text{ g mol}^{-1}$
(5) $18\\text{ g mol}^{-1}$
`;

  const taRes = segmentPaperText(tamilSample, 1);
  assert.equal(taRes.length, 1);
  assert.equal(taRes[0].options.length, 5);
  assert.ok(taRes[0].mathExpressions.includes("H_2SO_4"));
  assert.equal(taRes[0].hasTableHint, true);
});
