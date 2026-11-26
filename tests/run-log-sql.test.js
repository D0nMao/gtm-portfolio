// Tests for tools/run-log-sql.js. Run: npm test
const { test } = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { parseCsv } = require("../tools/run-log-sql.js");

const SCRIPT = path.join(__dirname, "..", "tools", "run-log-sql.js");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

test("parseCsv handles quoted commas, escaped quotes and newlines", () => {
  const rows = parseCsv('a,b,c\n1,"x, y","say ""hi"""\n2,"line1\nline2",z\n');
  assert.deepStrictEqual(rows, [["a", "b", "c"], ["1", "x, y", 'say "hi"'], ["2", "line1\nline2", "z"]]);
});

test("sample log loads and the named queries run", () => {
  const r = run();
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Loaded 7 run\(s\)/);
  assert.match(r.stdout, /## Runs, deviations and deviation rate by process/);
});

test("sample log totals: 5 credits, 2 deviations", () => {
  const r = run("--sql", "SELECT SUM(credits) AS c, SUM(deviation = 'yes') AS d FROM runs");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /5\s+2/);
});

test("credits without a recorded approver return no rows in the sample", () => {
  const r = run("--sql", "SELECT * FROM runs WHERE credits > 0 AND (approved_by IS NULL OR approved_by = '')");
  assert.match(r.stdout, /\(no rows\)/);
});

test("a CSV missing required columns fails with a clear message", () => {
  const bad = path.join(__dirname, "fixtures", "bad-run-log.csv");
  const r = run(bad);
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /missing columns/);
});
