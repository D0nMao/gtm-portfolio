// Evaluation harness for the copy validator (tools/validate-copy.js) against a labeled golden set.
// A model writes the copy; this script scores the check that sits between the model and the prospect.
// For each case in data/golden/labels.json it runs the validator on data/golden/<case>.md, collects the
// finding categories it raised, and compares them to the labels. It reports per-category precision/recall,
// separates real failures from documented known gaps ("human" differs from "expect"), and exits 1 on any failure.
// Usage: node tools/eval-copy.js [--verbose]
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const GOLDEN = path.join(ROOT, "data", "golden");
const VALIDATOR = path.join(ROOT, "tools", "validate-copy.js");
const CATEGORIES = ["banned", "template-error", "template-warn", "fulltime", "length"];
const verbose = process.argv.includes("--verbose");

// Map the validator's output lines to finding categories.
function categories(out) {
  const found = new Set();
  for (const line of out.split(/\r?\n/)) {
    if (/^\s+banned phrases:/.test(line)) found.add("banned");
    else if (/^\s+"full-time" appears/.test(line)) found.add("fulltime");
    else if (/^\s+\d+ words \(/.test(line)) found.add("length");
    else if (/^ERROR\s+template:/.test(line)) found.add("template-error");
    else if (/^WARN\s+template:/.test(line)) found.add("template-warn");
  }
  return found;
}

function evaluate() {
  const labels = JSON.parse(fs.readFileSync(path.join(GOLDEN, "labels.json"), "utf8"));
  const cases = Object.entries(labels).filter(([k]) => !k.startsWith("_"));
  const stats = Object.fromEntries(CATEGORIES.map(c => [c, { tp: 0, fp: 0, fn: 0 }]));
  const failures = [], gaps = [];

  for (const [id, label] of cases) {
    const r = spawnSync(process.execPath, [VALIDATOR, path.join(GOLDEN, `${id}.md`)], { encoding: "utf8" });
    const got = categories(r.stdout);
    const want = new Set(label.expect);
    for (const c of CATEGORIES) {
      if (got.has(c) && want.has(c)) stats[c].tp++;
      else if (got.has(c)) stats[c].fp++;
      else if (want.has(c)) stats[c].fn++;
    }
    const same = got.size === want.size && [...got].every(c => want.has(c));
    if (!same) failures.push({ id, want: [...want], got: [...got] });
    if (label.human && JSON.stringify(label.human) !== JSON.stringify(label.expect)) {
      gaps.push({ id, validator: [...got], human: label.human });
    }
    if (verbose) console.log(`${same ? "ok  " : "FAIL"} ${id}  expected=[${[...want]}] got=[${[...got]}]`);
  }
  return { total: cases.length, stats, failures, gaps };
}

function main() {
  const { total, stats, failures, gaps } = evaluate();
  const pct = (a, b) => (b === 0 ? "n/a" : `${Math.round((100 * a) / b)}%`);

  console.log(`\nGolden set: ${total} cases\n`);
  console.log("category        TP  FP  FN  precision  recall");
  for (const c of CATEGORIES) {
    const { tp, fp, fn } = stats[c];
    console.log(`${c.padEnd(15)} ${String(tp).padStart(2)}  ${String(fp).padStart(2)}  ${String(fn).padStart(2)}  ${pct(tp, tp + fp).padStart(9)}  ${pct(tp, tp + fn).padStart(6)}`);
  }
  console.log(`\nCases matching their labels: ${total - failures.length}/${total}`);
  for (const f of failures) console.log(`  FAIL ${f.id}: expected [${f.want}] got [${f.got}]`);

  if (gaps.length) {
    console.log(`\nKnown gaps (the validator misses what a human would flag; not counted as failures):`);
    for (const g of gaps) console.log(`  ${g.id}: human flags [${g.human}], validator raises [${g.validator}]`);
  }
  process.exit(failures.length ? 1 : 0);
}

if (require.main === module) main();
module.exports = { evaluate, categories };
