// Tests for tools/eval-copy.js. Run: npm test
const { test } = require("node:test");
const assert = require("node:assert");
const { evaluate, categories } = require("../tools/eval-copy.js");

test("categories maps validator output lines to finding categories", () => {
  const out = [
    "ERROR  T1 | A | a@a.example.com | s", "       banned phrases: dedicated",
    'WARN   T1 | A | a@a.example.com | s', '       "full-time" appears 0 times (expected 1)',
    "WARN   T1 | A | a@a.example.com | s", "       12 words (T1 range: 30-65)",
    'ERROR  template: "x y z" repeats in 3 emails:', 'WARN   template: "p q r" repeats in 2 emails:',
  ].join("\n");
  assert.deepStrictEqual([...categories(out)].sort(), ["banned", "fulltime", "length", "template-error", "template-warn"]);
});

test("golden set: every case matches its label", () => {
  const { total, failures } = evaluate();
  assert.ok(total >= 13);
  assert.deepStrictEqual(failures, []);
});

test("golden set: the paraphrase gap is documented, not hidden", () => {
  const { gaps } = evaluate();
  assert.ok(gaps.some(g => g.id === "known-gap-paraphrase"));
});

test("every category has at least one positive case in the golden set", () => {
  const { stats } = evaluate();
  for (const [category, s] of Object.entries(stats)) assert.ok(s.tp > 0, `no positive case for ${category}`);
});
