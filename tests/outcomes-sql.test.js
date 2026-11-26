// Tests for tools/outcomes-sql.js. Run: npm test
const { test } = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const SCRIPT = path.join(__dirname, "..", "tools", "outcomes-sql.js");
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

const TOUCH_HEAD = "lead_id,touch_date,kind,step,arm,signal_type,signal_age_days,size_band,score,verified_date,bounce\n";
const REPLY_HEAD = "lead_id,reply_date,agent_class,agent_objection,agent_confidence,human_class,human_objection,points_to,owner_action,note\n";
const GOOD_TOUCH = "L1,2026-12-01,first,1,A,open_latam,10,11-50,6,2026-11-28,no\n";

// Writes the two CSVs to a temp dir and runs the tool on them (the sample run log is used for --runs).
function withFiles(touches, replies, ...extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "outcomes-"));
  fs.writeFileSync(path.join(dir, "t.csv"), touches);
  fs.writeFileSync(path.join(dir, "r.csv"), replies);
  try {
    return run("--touches", path.join(dir, "t.csv"), "--replies", path.join(dir, "r.csv"), ...extra);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("sample data loads, validates and the named queries run", () => {
  const r = run();
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Loaded 13 touch\(es\), 7 reply\(ies\) and 7 run-log row\(s\)/);
  assert.match(r.stdout, /Validation: ok/);
  assert.match(r.stdout, /## AB-01 primary metric/);
  assert.match(r.stdout, /## Timeline of every lead/);
  assert.match(r.stdout, /## Cost per positive reply/);
});

test("only human-classified replies count as outcomes: 1 positive in the sample", () => {
  const r = run("--sql", "SELECT SUM(positive) AS p FROM lead_outcomes");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /\n1\s*\n/);
});

test("an unreviewed reply is not an outcome, even when the agent called it positive", () => {
  const r = withFiles(
    TOUCH_HEAD + GOOD_TOUCH,
    REPLY_HEAD + "L1,2026-12-02,positive,none,high,,,,,\n",
    "--sql", "SELECT SUM(positive) AS p FROM lead_outcomes",
  );
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /\n0\s*\n/);
});

test("a positive reply after 14 days does not count for the primary metric", () => {
  const r = withFiles(
    TOUCH_HEAD + GOOD_TOUCH,
    REPLY_HEAD + "L1,2026-12-20,positive,none,high,positive,none,none,replied,\n",
    "--sql", "SELECT SUM(positive) AS p FROM lead_outcomes",
  );
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /\n0\s*\n/);
});

test("the timeline shows sends, replies and the owner's action in date order", () => {
  const r = run("--sql", "SELECT event_date, event, detail FROM lead_timeline WHERE lead_id = 'L001' ORDER BY event_date");
  assert.strictEqual(r.status, 0, r.stderr);
  const lines = r.stdout.split("\n").filter(l => /^2026-12/.test(l));
  assert.strictEqual(lines.length, 3);
  assert.match(lines[0], /sent: first touch/);
  assert.match(lines[1], /reply: positive\s+owner: call_booked/);
  assert.match(lines[2], /sent: follow-up 2/);
});

test("replies are credited to the follow-up step that preceded them", () => {
  const r = run();
  // Sample: 7 first touches sent without a bounce, 5 follow-up 2 emails; L004's reply on 12-08 follows step 2.
  assert.match(r.stdout, /1\s+7\s+3\s+1/);
  assert.match(r.stdout, /2\s+5\s+2\s+0/);
});

test("the stale-verification query finds a send long after the contact was verified", () => {
  const r = run();
  assert.match(r.stdout, /L006\s+2026-12-03\s+2026-09-20\s+74/);
});

test("cost per positive reply divides run-log credits by human-confirmed positives", () => {
  const r = run();
  assert.match(r.stdout, /5\s+6\s+1\s+5\s+6/);
});

test("a reply to a lead with no first touch fails validation", () => {
  const r = withFiles(TOUCH_HEAD + GOOD_TOUCH, REPLY_HEAD + "L9,2026-12-02,positive,none,high,positive,none,none,replied,\n");
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /lead_id has no first touch/);
});

test("a lead in two arms fails validation", () => {
  const r = withFiles(
    TOUCH_HEAD + GOOD_TOUCH + "L1,2026-12-03,followup,2,B,,,,,,no\n",
    REPLY_HEAD,
  );
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /more than one arm/);
});

test("a first touch missing its signal or its verification date fails validation", () => {
  const noSignal = withFiles(TOUCH_HEAD + "L1,2026-12-01,first,1,A,,,11-50,6,2026-11-28,no\n", REPLY_HEAD);
  assert.notStrictEqual(noSignal.status, 0);
  assert.match(noSignal.stderr, /missing signal_type/);
  const noVerified = withFiles(TOUCH_HEAD + "L1,2026-12-01,first,1,A,open_latam,10,11-50,6,,no\n", REPLY_HEAD);
  assert.notStrictEqual(noVerified.status, 0);
  assert.match(noVerified.stderr, /verified_date/);
});

test("a verification date after the first touch fails validation", () => {
  const r = withFiles(TOUCH_HEAD + "L1,2026-12-01,first,1,A,open_latam,10,11-50,6,2026-12-05,no\n", REPLY_HEAD);
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /after the first touch/);
});

test("an unknown reply class fails validation", () => {
  const r = withFiles(TOUCH_HEAD + GOOD_TOUCH, REPLY_HEAD + "L1,2026-12-02,interested,none,high,,,,,\n");
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /agent_class must be one of/);
});

test("a half-reviewed reply fails validation (all four human fields go together)", () => {
  const r = withFiles(TOUCH_HEAD + GOOD_TOUCH, REPLY_HEAD + "L1,2026-12-02,positive,none,high,positive,none,,,\n");
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /all filled, or all empty/);
});

test("an unknown points_to or owner_action fails validation", () => {
  const a = withFiles(TOUCH_HEAD + GOOD_TOUCH, REPLY_HEAD + "L1,2026-12-02,negative,other,high,negative,other,pricing,replied,\n");
  assert.notStrictEqual(a.status, 0);
  assert.match(a.stderr, /points_to must be empty or one of/);
  const b = withFiles(TOUCH_HEAD + GOOD_TOUCH, REPLY_HEAD + "L1,2026-12-02,negative,other,high,negative,other,none,ignored,\n");
  assert.notStrictEqual(b.status, 0);
  assert.match(b.stderr, /owner_action must be empty or one of/);
});

test("an opt-out that was not suppressed fails validation", () => {
  const r = withFiles(TOUCH_HEAD + GOOD_TOUCH, REPLY_HEAD + "L1,2026-12-02,negative,opt_out,high,negative,opt_out,none,replied,\n");
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /opt_out must end with owner_action = suppressed/);
});

test("a missing column fails with a clear message", () => {
  const r = withFiles("lead_id,touch_date\nL1,2026-12-01\n", REPLY_HEAD);
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /missing columns/);
});

test("the bounce guardrail flags a day above 3%", () => {
  const r = run("--sql", "SELECT touch_date FROM touches GROUP BY touch_date HAVING 100.0 * SUM(bounce = 'yes') / COUNT(*) > 3");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /2026-12-03/);
});
