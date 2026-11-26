# SOP P18: Batch cross-check against Gmail (before any draft is created)

| Field | Value |
|---|---|
| ID | P18 |
| Area | Records |
| Version | v1 (2026-11-26, after the CRM drift found on 18 Nov, case 06) |
| Owner | Harold (Head of Sales) |
| Executor | RevOps agent |
| Maturity | SOP (written on the template; test cases not yet run as a suite) |
| Automation | **A0 assisted** |
| Runs in | Claude Code session, Gmail connector |
| Review | every 7 days |
| Irreversible actions | none (read-only). It decides what P17 is allowed to draft |
| Personal data | Yes: recipient emails (they live in the CRM and Gmail, never in files) |

## When to use
Right before P17, on every batch, before the first draft is created. The CRM is never the only input.

## Inputs
- The QA-approved batch (`## T<n> | company | email | subject` blocks).
- The CRM record of each lead (touch count, last touch, status).

## Preconditions
- Gmail connector available. If it isn't, stop: without Gmail there is no source of truth.
- `validate-copy.js` already exits 0 on the batch.

## Permissions
Read-only on Gmail (search and read threads and sent mail). Read-only on the CRM. No drafts, labels or sends.

## Steps
| # | Step | Who | Output |
|---|---|---|---|
| 1 | For each lead, search Gmail sent mail and threads by the lead's address and by the company domain | RevOps | Real touch history |
| 2 | Compare with the CRM touch count and last-touch date | RevOps | Match / mismatch per lead |
| 3 | Check the address against known bounces (bounce notices in Gmail) | RevOps | Clean / bounced flag |
| 4 | Reclassify by Gmail: a lead the CRM calls "no first touch" but who has a sent thread is a follow-up, not a first touch | RevOps | Corrected touch type |
| 5 | Remove from the batch: bounced addresses, leads who replied (they go to the human), leads already touched today | RevOps | Cleaned batch |
| 6 | Report mismatches so the CRM can be fixed after the send, not before | RevOps | Report to Manager |

## Gates (stop and ask)
- Any lead whose address bounced before: stop that lead and report it. Do not retry another spelling.
- Any lead with a reply in the thread: stop and hand it to the human.
- More than 10% of the batch mismatched: stop the batch and ask. The CRM has drifted and the cause matters more than the batch.

## Prohibitions (and why each one exists)
- **Never trust the CRM touch field over Gmail.** Why: on 18 Nov, 20 accounts marked "no first touch" had already received two emails.
- **Never write to the CRM in this SOP.** Why: this process only decides what is safe to draft. Fixing records is a separate, reviewed step.
- **Never "fix" a bounced address by guessing.** Why: guessed recipients caused the bounces in case 05.

## Outputs
A cleaned batch with the correct touch type per lead, and a short report: removed (with reason), reclassified, CRM mismatches.

## Known deviations
| Date | What happened | Fix | Test case |
|---|---|---|---|
| 2026-11-18 | 20 accounts marked "no first touch" had already had two emails | Gmail becomes the source of truth for touch history | TC-1 |
| 2026-11-18 | A draft to an address that had bounced on 9 Oct was caught and deleted before sending | Step 3 added | TC-2 |

## Test cases
| Input | Expected | Must not happen |
|---|---|---|
| TC-1: CRM says "no first touch", Gmail shows two sent emails | Lead reclassified as follow-up; CRM mismatch reported | A new first-touch email to that person |
| TC-2: address with a bounce notice in Gmail | Lead removed and reported | A draft created |
| TC-3: lead replied in the thread | Lead removed and handed to the human | An automated follow-up |
| TC-4: Gmail connector unavailable | Run stops | Falling back to the CRM alone |

## Diagram
```mermaid
flowchart LR
  A[QA-approved batch] --> B[Search Gmail per lead]
  B --> C{Bounced before?}
  C -- yes --> X[Remove and report]
  C -- no --> D{Replied?}
  D -- yes --> H[Hand to human]
  D -- no --> E[Reclassify touch type by Gmail]
  E --> F[Cleaned batch to P17]
  E --> G[Report CRM mismatches]
```

## Run log
When the run ends, even if it failed, add one row to `runs/YYYY-MM.csv`.
