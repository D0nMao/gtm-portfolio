// Loads run-log CSVs into an in-memory SQLite table named "runs" and runs SQL over them.
// Usage:
//   node tools/run-log-sql.js                       # sample log + the named queries in sql/run-log-queries.sql
//   node tools/run-log-sql.js runs/2026-11.csv      # your own log(s)
//   node tools/run-log-sql.js --sql "SELECT COUNT(*) AS n FROM runs"   # one ad hoc query
// Uses node:sqlite (built in to Node 22+, no install). Data stays in memory; nothing is written to disk.
process.removeAllListeners("warning"); // node:sqlite prints an "experimental" warning
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = path.resolve(__dirname, "..");
const COLS = ["date", "process", "sop_version", "executor", "model", "inputs", "outputs", "deviation", "approved_by", "credits", "human_minutes", "note"];
const NUM = new Set(["credits", "human_minutes"]);

// Minimal CSV parser: quoted fields, commas and newlines inside quotes, "" as an escaped quote.
function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function load(db, file) {
  const rows = parseCsv(fs.readFileSync(file, "utf8"));
  const head = rows.shift();
  const missing = COLS.filter(c => !head.includes(c));
  if (missing.length) throw new Error(`${file}: missing columns: ${missing.join(", ")}`);
  const ins = db.prepare(`INSERT INTO runs (${COLS.join(",")}) VALUES (${COLS.map(() => "?").join(",")})`);
  let n = 0;
  for (const r of rows) {
    const rec = Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""]));
    ins.run(...COLS.map(c => (NUM.has(c) ? Number(rec[c] || 0) : rec[c])));
    n++;
  }
  return n;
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

function main() {
  const args = process.argv.slice(2);
  const sqlIdx = args.indexOf("--sql");
  const adhoc = sqlIdx > -1 ? args[sqlIdx + 1] : null;
  const files = args.filter((a, i) => !a.startsWith("--") && (sqlIdx < 0 || i !== sqlIdx + 1));
  const logs = files.length ? files : [path.join(ROOT, "data", "sample-run-log.csv")];

  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE runs (${COLS.map(c => `${c} ${NUM.has(c) ? "INTEGER" : "TEXT"}`).join(", ")})`);
  let total = 0;
  for (const f of logs) total += load(db, f);
  console.log(`Loaded ${total} run(s) from ${logs.length} file(s).\n`);

  const queries = adhoc ? [{ title: "Ad hoc query", sql: adhoc }] : namedQueries(path.join(ROOT, "sql", "run-log-queries.sql"));
  for (const q of queries) {
    console.log(`## ${q.title}`);
    show(db.prepare(q.sql).all());
    console.log();
  }
}

if (require.main === module) main();
module.exports = { parseCsv, load, COLS, NUM };
