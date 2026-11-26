// Tests for tools/validate-copy.js. Run: npm test
const { test } = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const VALIDATOR = path.join(__dirname, "..", "tools", "validate-copy.js");
const fx = name => path.join(__dirname, "fixtures", name);
const run = (...files) => {
  const r = spawnSync(process.execPath, [VALIDATOR, ...files], { encoding: "utf8" });
  return { code: r.status, out: r.stdout };
};

test("clean batch exits 0 with no errors", () => {
  const { code, out } = run(fx("clean.md"));
  assert.strictEqual(code, 0, out);
  assert.match(out, /2 emails checked · 0 errors/);
});

test("template drift (case 02 sample) exits 1 and flags the repeated phrase", () => {
  const { code, out } = run(path.join(__dirname, "..", "data", "sample-batch.md"));
  assert.strictEqual(code, 1);
  assert.match(out, /template: ".*" repeats in 3 emails/);
});

test("banned phrase is an error", () => {
  const { code, out } = run(fx("banned.md"));
  assert.strictEqual(code, 1);
  assert.match(out, /banned phrases: dedicated/);
});

test("no arguments exits 2 with usage", () => {
  const r = spawnSync(process.execPath, [VALIDATOR], { encoding: "utf8" });
  assert.strictEqual(r.status, 2);
  assert.match(r.stderr, /Usage/);
});
