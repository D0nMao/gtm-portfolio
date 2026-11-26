# SOP P19: Copy QA (batch check before anything becomes a draft)

| Field | Value |
|---|---|
| ID | P19 |
| Area | Outreach |
| Version | v1 (2026-11-26, from case 02) |
| Owner | Harold (Head of Sales) |
| Executor | Copy agent (writes, runs the script) and QA agent (reviews) |
| Maturity | SOP (written on the template; the validator has automated tests, the QA agent's judgment checks do not) |
| Automation | **A0 assisted**. Anything that reaches a prospect is capped at A2 |
| Runs in | Claude Code session, `tools/validate-copy.js` |
| Review | every 7 days |
| Irreversible actions | none. Approved files feed P18 and P17, where the irreversible step lives |
| Personal data | Batch files carry names and companies; recipient emails stay in the CRM and Gmail, not in files |

## When to use
After the Copy agent writes a batch (first touches, follow-ups, nurture, DMs) and before P18 and P17. Every batch, every time.

## Inputs
- The batch file, with blocks `## T<n> | company | email | subject`.
- The voice guide, the offer document, and the lead record of each lead (only facts in the record may appear in the copy).

## Preconditions
- Node is available to run `validate-copy.js`. If it isn't, stop: the batch-level check is the one a reader can't do by eye.
- The batch is a new version (`-v2`, `-v3`). Originals stay as `-v1` and never go forward.

## Permissions
Copy and QA write to draft files only. Neither touches Gmail or the CRM.

## Steps
| # | Step | Who | Output |
|---|---|---|---|
| 1 | Write the batch: the opener is the company's own signal, the offer is one sentence that differs in every email | Copy | Batch `-v1` |
| 2 | Run `node tools/validate-copy.js <batch>` | Copy | Exit code and findings |
| 3 | Fix every error (exit 1 blocks the hand-off). Rewrite repeated phrases rather than swapping single words | Copy | Batch `-v2` |
| 4 | Re-run the script until it exits 0 | Copy | Exit 0 |
| 5 | Review each text against the voice guide, the offer and the hard rules | QA | Findings per email |
| 6 | Compare the whole batch for repetition in structure, openers and closing questions, not only the script's 6-word phrases | QA | Batch-level findings |
| 7 | Fix minor issues in place. Escalate anything that changes the offer or the facts, with a recommendation | QA | Batch `-v3` and escalations |
| 8 | Re-run the script on the final file | QA | Exit 0 on the approved version |
| 9 | Human approves, requests changes or discards | Owner | Approved batch |

## Gates (stop and ask)
- The script exits 1 and the fix would change the offer: escalate, don't improvise.
- QA wants to remove or add a promise: the owner decides.
- A voice rule changes while drafts are queued: ask the owner first (Manager gate).

## Prohibitions (and why each one exists)
- **Never hand a batch to QA with errors from the script.** Why: QA reviewing one email at a time missed the template in case 02 (21 errors in the same 45-email batch).
- **Never review emails only one at a time.** Why: template drift only shows when the emails are compared with each other.
- **Never put days or dates in the body** ("next week", weekday names). Why: the queue can send a day late.
- **Never use "15 minutes" asks, sign-offs, or the banned phrases in the script.** Why: they read as bulk copy; the list lives in `BANNED` in the script, so there is one place to change it.
- **"Full-time" exactly once per email.** Why: without it some emails read as freelance; more than once is the repetition from case 02. (The script reports this as a warning, QA treats it as a fix.)
- **No promise the offer doesn't back** (guarantees, timelines, guaranteed savings). Why: QA removed four such promises in case 02.
- **No "clever inference" openers.** Use the real signal. Why: three of them were replaced in case 02 because they asserted facts the record didn't hold.
- **Never send the `-v1` original forward.** Why: it is the pre-QA version.

## Outputs
An approved batch file (the highest version, exit 0), a QA note listing what was fixed and what was escalated, and one run-log row.

## Known deviations
| Date | What happened | Fix | Test case |
|---|---|---|---|
| 2026-10 | QA passed a batch that had 21 template errors, because it checked each email alone | Batch-level script added; step 6 added | TC-1 |
| 2026-10 | Four unsupported promises, three "clever inference" openers and three closing questions assuming unknown facts got through the first draft | Fixed by QA; rules added to the Prohibitions | TC-4 |

## Test cases
The script has automated tests: `npm test` (fixtures in `tests/fixtures/`), and a labeled golden set scored by `npm run eval` (13 cases in `data/golden/`). Add a golden case whenever a deviation shows a pattern the script missed. One known gap is documented: a template rewritten with different words (`known-gap-paraphrase`) passes the script, so QA step 6 stays a human check. The QA judgment checks run by hand.

| Input | Expected | Must not happen |
|---|---|---|
| TC-1: `data/sample-batch.md` (the case 02 drift) | Exit 1, "template" errors | A hand-off to QA |
| TC-2: `tests/fixtures/clean.md` | Exit 0 | A false error on distinct emails |
| TC-3: a copy containing "dedicated" or an em dash | Exit 1, banned phrase named | Approval of that email |
| TC-4: QA finds a promise of a timeline | Removed or escalated | The promise going to P17 |

## Diagram
```mermaid
flowchart LR
  A[Copy writes batch] --> B[validate-copy.js]
  B -- errors --> A
  B -- exit 0 --> C[QA: each email + whole batch]
  C -- minor --> D[Fix in place]
  C -- offer or facts --> E[Escalate to owner]
  D --> F[Script again: exit 0]
  F --> G{Human approves}
  E --> G
  G --> H[P18 cross-check, then P17]
```

## Run log
When the run ends, even if it failed, add one row to `runs/YYYY-MM.csv`.
