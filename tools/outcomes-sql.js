// Loads the outcome tables (touches and replies) into in-memory SQLite, validates them, and runs SQL over them.
// This is the data AB-01 needs: which arm and signal each lead had, and what the human decided each reply was.
// It also loads a run log (table "runs") so cost per outcome can be computed.
// Usage:
//   node tools/outcomes-sql.js                                          # sample data + the named queries in sql/outcome-queries.sql
//   node tools/outcomes-sql.js --touches runs/touches.csv --replies runs/replies.csv --runs runs/2026-12.csv
//   node tools/outcomes-sql.js --sql "SELECT * FROM lead_timeline WHERE lead_id = 'L001'"
//   node tools/outcomes-sql.js --validate-only                          # only the checks; exit 1 if any problem
// Uses node:sqlite (built in to Node 22+). Data stays in memory; nothing is written to disk.
// Recipient emails and reply text never go in these files: lead_id is an internal reference only.
// One set of files per brand. Never load two brands' files into the same run.
process.removeAllListeners("warning");
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { parseCsv, load: loadRuns, COLS: RUN_COLS, NUM: RUN_NUM } = require("./run-log-sql.js");

const ROOT = path.resolve(__dirname, "..");
const TOUCH_COLS = ["lead_id", "touch_date", "kind", "step", "arm", "signal_type", "signal_age_days", "size_band", "score", "verified_date", "bounce"];
const TOUCH_NUM = new Set(["step", "signal_age_days", "score"]);
const REPLY_COLS = ["lead_id", "reply_date", "agent_class", "agent_objection", "agent_confidence", "human_class", "human_objection", "points_to", "owner_action", "note"];

const CLASSES = ["positive", "neutral", "negative", "auto_reply"];
const OBJECTIONS = ["none", "hire_directly_no_agencies", "timing_not_now", "wrong_person", "not_relevant", "price", "opt_out", "other"];
// What a reply points to (what to fix). Set by the human at review.
const POINTS_TO = ["none", "positioning", "personalization", "content_gap", "offer_gap", "targeting"];
// What the owner actually did with the reply.
const OWNER_ACTIONS = ["replied", "call_booked", "referred", "suppressed", "no_action"];
const q = list => list.map(v => `'${v}'`).join(", ");

function load(db, table, cols, numCols, file) {
  const rows = parseCsv(fs.readFileSync(file, "utf8"));
  const head = rows.shift();
  const missing = cols.filter(c => !head.includes(c));
  if (missing.length) throw new Error(`${file}: missing columns: ${missing.join(", ")}`);
  const ins = db.prepare(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`);
  let n = 0;
  for (const r of rows) {
    const rec = Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()]));
    ins.run(...cols.map(c => (numCols.has(c) ? (rec[c] === "" ? null : Number(rec[c])) : rec[c])));
    n++;
  }
  return n;
}

function createSchema(db) {
  db.exec(`
    CREATE TABLE touches (${TOUCH_COLS.map(c => `${c} ${TOUCH_NUM.has(c) ? "INTEGER" : "TEXT"}`).join(", ")});
    CREATE TABLE replies (${REPLY_COLS.map(c => `${c} TEXT`).join(", ")});
    CREATE TABLE runs (${RUN_COLS.map(c => `${c} ${RUN_NUM.has(c) ? "INTEGER" : "TEXT"}`).join(", ")});
    CREATE VIEW leads AS
      SELECT lead_id, touch_date AS first_date, arm, signal_type, signal_age_days, size_band, score, verified_date, bounce
      FROM touches WHERE kind = 'first' AND step = 1;
    CREATE VIEW lead_outcomes AS
      SELECT l.*,
        EXISTS (SELECT 1 FROM replies r WHERE r.lead_id = l.lead_id AND r.human_class = 'positive'
                AND julianday(r.reply_date) - julianday(l.first_date) <= 14) AS positive,
        EXISTS (SELECT 1 FROM replies r WHERE r.lead_id = l.lead_id
                AND r.human_class IN ('positive', 'neutral', 'negative')) AS human_reply,
        EXISTS (SELECT 1 FROM replies r WHERE r.lead_id = l.lead_id
                AND r.human_objection = 'hire_directly_no_agencies') AS hire_directly
      FROM leads l;
    -- One line per event on a lead: each email sent, each reply, and what the owner did about it.
    CREATE VIEW lead_timeline AS
      SELECT lead_id, touch_date AS event_date,
             CASE kind WHEN 'first' THEN 'sent: first touch' ELSE 'sent: follow-up ' || step END ||
             CASE WHEN bounce = 'yes' THEN ' (bounced)' ELSE '' END AS event,
             'arm ' || arm AS detail
      FROM touches
      UNION ALL
      SELECT lead_id, reply_date,
             'reply: ' || CASE WHEN human_class <> '' THEN human_class ELSE 'unreviewed (agent: ' || agent_class || ')' END,
             CASE WHEN owner_action <> '' THEN 'owner: ' || owner_action ELSE '' END
      FROM replies;
  `);
}

// Each check returns the number of offending rows; any non-zero is a problem.
const CHECKS = [
  ["touches: invalid date", `SELECT COUNT(*) FROM touches WHERE date(touch_date) IS NULL`],
  ["touches: kind must be first or followup", `SELECT COUNT(*) FROM touches WHERE kind NOT IN ('first', 'followup')`],
  ["touches: arm must be A, B or none", `SELECT COUNT(*) FROM touches WHERE arm NOT IN ('A', 'B', 'none')`],
  ["touches: bounce must be yes or no", `SELECT COUNT(*) FROM touches WHERE bounce NOT IN ('yes', 'no')`],
  ["touches: a first touch (step 1) is missing signal_type, signal_age_days, size_band, score or verified_date",
    `SELECT COUNT(*) FROM touches WHERE kind = 'first' AND step = 1 AND (signal_type = '' OR signal_age_days IS NULL OR size_band = '' OR score IS NULL OR verified_date = '')`],
  ["touches: verified_date is not a valid date, or is after the first touch",
    `SELECT COUNT(*) FROM touches WHERE kind = 'first' AND step = 1 AND verified_date <> '' AND (date(verified_date) IS NULL OR julianday(verified_date) > julianday(touch_date))`],
  ["touches: kind 'first' must be step 1 and 'followup' must be step 2 or higher",
    `SELECT COUNT(*) FROM touches WHERE (kind = 'first' AND step <> 1) OR (kind = 'followup' AND step < 2)`],
  ["touches: a lead appears in more than one arm",
    `SELECT COUNT(*) FROM (SELECT lead_id FROM touches GROUP BY lead_id HAVING COUNT(DISTINCT arm) > 1)`],
  ["touches: a lead has more than one first touch",
    `SELECT COUNT(*) FROM (SELECT lead_id FROM touches WHERE kind = 'first' GROUP BY lead_id HAVING COUNT(*) > 1)`],
  ["touches: a follow-up has no first touch",
    `SELECT COUNT(*) FROM touches t WHERE kind = 'followup' AND NOT EXISTS (SELECT 1 FROM touches f WHERE f.lead_id = t.lead_id AND f.kind = 'first')`],
  ["replies: lead_id has no first touch", `SELECT COUNT(*) FROM replies r WHERE NOT EXISTS (SELECT 1 FROM leads l WHERE l.lead_id = r.lead_id)`],
  ["replies: invalid date", `SELECT COUNT(*) FROM replies WHERE date(reply_date) IS NULL`],
  ["replies: reply dated before the lead's first touch",
    `SELECT COUNT(*) FROM replies r JOIN leads l ON l.lead_id = r.lead_id WHERE julianday(r.reply_date) < julianday(l.first_date)`],
  [`replies: agent_class must be one of ${CLASSES.join(", ")}`, `SELECT COUNT(*) FROM replies WHERE agent_class NOT IN (${q(CLASSES)})`],
  [`replies: human_class must be empty or one of ${CLASSES.join(", ")}`, `SELECT COUNT(*) FROM replies WHERE human_class <> '' AND human_class NOT IN (${q(CLASSES)})`],
  [`replies: agent_objection must be one of ${OBJECTIONS.join(", ")}`, `SELECT COUNT(*) FROM replies WHERE agent_objection NOT IN (${q(OBJECTIONS)})`],
  [`replies: human_objection must be empty or one of ${OBJECTIONS.join(", ")}`, `SELECT COUNT(*) FROM replies WHERE human_objection <> '' AND human_objection NOT IN (${q(OBJECTIONS)})`],
  [`replies: points_to must be empty or one of ${POINTS_TO.join(", ")}`, `SELECT COUNT(*) FROM replies WHERE points_to <> '' AND points_to NOT IN (${q(POINTS_TO)})`],
  [`replies: owner_action must be empty or one of ${OWNER_ACTIONS.join(", ")}`, `SELECT COUNT(*) FROM replies WHERE owner_action <> '' AND owner_action NOT IN (${q(OWNER_ACTIONS)})`],
  ["replies: agent_confidence must be high, medium or low", `SELECT COUNT(*) FROM replies WHERE agent_confidence NOT IN ('high', 'medium', 'low')`],
  ["replies: a reviewed reply needs human_class, human_objection, points_to and owner_action together (all filled, or all empty)",
    `SELECT COUNT(*) FROM replies WHERE (human_class = '') + (human_objection = '') + (points_to = '') + (owner_action = '') NOT IN (0, 4)`],
  ["replies: an auto_reply cannot carry an objection other than none",
    `SELECT COUNT(*) FROM replies WHERE (agent_class = 'auto_reply' AND agent_objection <> 'none') OR (human_class = 'auto_reply' AND human_objection NOT IN ('', 'none'))`],
  ["replies: an opt_out must end with owner_action = suppressed (SOP P21 step 7)",
    `SELECT COUNT(*) FROM replies WHERE human_objection = 'opt_out' AND owner_action <> 'suppressed'`],
];

function validate(db) {
  const problems = [];
  for (const [msg, sql] of CHECKS) {
    const n = Object.values(db.prepare(sql).get())[0];
    if (n) problems.push(`${msg} (${n} row${n === 1 ? "" : "s"})`);
  }
  return problems;
}

function show(rows) {
  if (!rows.length) { console.log("(no rows)"); return; }
  const keys = Object.keys(rows[0]);
  const w = keys.map(k => Math.max(k.length, ...rows.map(r => String(r[k] ?? "").length)));
  console.log(keys.map((k, i) => k.padEnd(w[i])).join("  "));
  console.log(w.map(n => "-".repeat(n)).join("  "));
  for (const r of rows) console.log(keys.map((k, i) => String(r[k] ?? "").padEnd(w[i])).join("  "));
}

function namedQueries(file) {
  return fs.readFileSync(file, "utf8").split(/^-- name: /m).slice(1).map(block => {
    const [title, ...rest] = block.split("\n");
    return { title: title.trim(), sql: rest.filter(l => !l.startsWith("--")).join("\n").trim() };
  });
}

function option(args, name) {
  const i = args.indexOf(name);
  return i > -1 ? args[i + 1] : null;
}

function main() {
  const args = process.argv.slice(2);
  const touchesFile = option(args, "--touches") || path.join(ROOT, "data", "sample-touches.csv");
  const repliesFile = option(args, "--replies") || path.join(ROOT, "data", "sample-replies.csv");
  const runsFile = option(args, "--runs") || path.join(ROOT, "data", "sample-run-log.csv");
  const adhoc = option(args, "--sql");

  const db = new DatabaseSync(":memory:");
  createSchema(db);
  const nt = load(db, "touches", TOUCH_COLS, TOUCH_NUM, touchesFile);
  const nr = load(db, "replies", REPLY_COLS, new Set(), repliesFile);
  const nu = loadRuns(db, runsFile);
  console.log(`Loaded ${nt} touch(es), ${nr} reply(ies) and ${nu} run-log row(s).\n`);

  const problems = validate(db);
  if (problems.length) {
    console.error("VALIDATION FAILED:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  console.log("Validation: ok\n");
  if (args.includes("--validate-only")) return;

  const queries = adhoc ? [{ title: "Ad hoc query", sql: adhoc }] : namedQueries(path.join(ROOT, "sql", "outcome-queries.sql"));
  for (const qy of queries) {
    console.log(`## ${qy.title}`);
    show(db.prepare(qy.sql).all());
    console.log();
  }
}

if (require.main === module) main();
module.exports = { CLASSES, OBJECTIONS, POINTS_TO, OWNER_ACTIONS };
