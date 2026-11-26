# SOP P20: Deliverability (daily check, weekly seed test, cap and brake)

| Field | Value |
|---|---|
| ID | P20 |
| Area | System |
| Version | v1 (2026-11-26, from case 03) |
| Owner | Harold (Head of Sales) |
| Executor | RevOps agent (reads and reports); the owner changes the cap and DNS |
| Maturity | SOP (written on the template; the brake rule below is applied by hand, not by code) |
| Automation | **A0 assisted** today. The daily check is the planned V2 watcher (A2: it looks and reports, never changes anything) |
| Runs in | Claude Code session, Gmail connector, Apps Script (`tools/throttled-sender.gs`) |
| Review | every 7 days |
| Irreversible actions | Changing `DAILY_CAP`; changing DNS (DKIM, DMARC policy). Sending is irreversible but belongs to the sender, not this SOP |
| Personal data | Seed inboxes are the owner's own. Bounce notices contain recipient emails: they stay in Gmail |

## When to use
- **Daily:** at close of day (step 7 of the order of the day).
- **Weekly:** the seed test.
- **Before any new domain or mailbox sends its first email:** the DNS check.

## Inputs
- Today's sends and bounces (Gmail: `outbound/auto-sent` label and bounce notices).
- The cap currently set in `CONFIG.DAILY_CAP` and the sender's `status()` output.
- 3 seed inboxes controlled by the owner (include a Google Workspace one).

## Preconditions
- Gmail connector available. If it isn't, stop and report "no data", not "no bounces".
- Access to "Show original" on the seed messages, and to mail-tester.

## Permissions
Read-only on Gmail and the Apps Script `status()` output. The agent never edits `CONFIG`, DNS, or runs `pause()` / `resume()` unless the owner says so in that session.

## Steps
| # | Step | Who | Output |
|---|---|---|---|
| 1 | **Daily:** count sends today against the cap and count bounces | RevOps | Sent, bounced, bounce % |
| 2 | **Daily:** compare the queue against the cap (whatever is over rolls to tomorrow) | RevOps | Queue vs cap |
| 3 | **Daily:** list the bounced addresses so P18 can exclude them | RevOps | Bounce list for P18 |
| 4 | **Daily:** if bounces passed 3% for the day, tell the owner and apply the brake (below) | RevOps then Owner | Cap decision |
| 5 | **Weekly:** send a seed test to the 3 inboxes and record where each landed | Owner | Inbox / spam per seed |
| 6 | **Weekly:** in "Show original", confirm SPF, DKIM and DMARC pass | Owner | Pass / fail per domain |
| 7 | **Weekly:** check the signature has no auto-linked domain (it must stay without the domain link) and run mail-tester | Owner | mail-tester score |
| 8 | If a seed lands in spam, apply the brake and look at the signature and links first | Owner | Cap decision and cause |
| 9 | **Raising the cap:** one step at a time (35, 40, 45), only after clean days | Owner | New cap |
| 10 | Write the report: numbers only, `[PENDING]` where a number can't be verified | RevOps | Report and run-log row |

## Gates (stop and ask)
- **Brake rule:** bounces above 3% in a day, or the weekly seed test lands in spam: the cap drops to 30 for that day. Today this is applied by hand, so the owner confirms it.
- Any change to the cap, DNS or the signature goes to the owner.
- Any new domain: DKIM and DMARC must exist before the first email.
- Scaling beyond the current cap needs a second warmed mailbox first (case 03).

## Prohibitions (and why each one exists)
- **Never put the company domain in the signature.** Why: it was auto-linked as `http://`, the seed test landed in spam, and removing it gave mail-tester 10/10 (case 03).
- **Never trust a zero-width workaround for the link.** Why: it never worked in case 03.
- **Never send in a burst.** Why: bulk-looking patterns are the risk; the sender releases one draft per run, in business hours, with a minimum gap.
- **Never report "no bounces" when the connector was down.** Why: absence of data is not a result; report "no data".
- **Never move DMARC past `p=none` without clean weeks.** Why: the plan is 2 to 4 clean weeks of monitoring before `quarantine`.
- **Never edit the cap or DNS from an agent session without the owner's word.** Why: they are the irreversible levers of this process.

## Outputs
Daily: sent, bounced, bounce %, queue vs cap, bounce list for P18. Weekly: seed placements, authentication result, mail-tester score, and the cap decision.

## Known deviations
| Date | What happened | Fix | Test case |
|---|---|---|---|
| 2026-10 | The Google Workspace seed landed in spam although SPF, DKIM and DMARC passed | Domain removed from the signature across template, agent instructions and drafting tool | TC-1 |
| 2026-10 | Company B's new domain had MX and SPF but no DKIM or DMARC | DKIM (2048-bit) and DMARC at `p=none` added before any outreach, verified on public DNS | TC-3 |

## Test cases
| Input | Expected | Must not happen |
|---|---|---|
| TC-1: seed test lands in spam, authentication passes | Cap drops to 30 for the day; signature and links inspected first | Raising the cap, or blaming authentication without checking |
| TC-2: 45 sent, 2 bounced (4.4%) | Brake applied, owner told, bounced addresses sent to P18 | Reporting "clean day" |
| TC-3: a new domain with no DKIM or DMARC | First send blocked until both exist | Sending "just a few" first |
| TC-4: Gmail connector unavailable | Report says "no data" | A report that says 0 bounces |

## Diagram
```mermaid
flowchart LR
  A[Close of day] --> B[Count sent and bounced]
  B --> C{Bounces over 3%?}
  C -- yes --> D[Cap to 30 for the day, tell owner]
  C -- no --> E[Queue vs cap]
  F[Weekly seed test] --> G{Any seed in spam?}
  G -- yes --> D
  G -- no --> H[Cap steady or step up after clean days]
  D --> I[Report and run log]
  E --> I
  H --> I
```

## Run log
When the run ends, even if it failed, add one row to `runs/YYYY-MM.csv`.
