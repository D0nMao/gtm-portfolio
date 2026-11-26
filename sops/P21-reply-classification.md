# SOP P21: Reply classification (what a reply was, recorded so the experiment can learn from it)

| Field | Value |
|---|---|
| ID | P21 |
| Area | Outreach |
| Version | v1 (2026-11-26, written for AB-01) |
| Owner | Harold (Head of Sales) |
| Executor | RevOps agent (lists replies, writes rows) and QA agent (proposes a class). The human decides |
| Maturity | Written (new; no real replies have gone through it yet) |
| Automation | **A0 assisted**. The agent proposes, the human decides. Graduation is per reply class, not per process (see "Autonomy by class") |
| Runs in | Claude Code session, `tools/outcomes-sql.js` |
| Review | every 7 days |
| Irreversible actions | none. The agent never replies, drafts, tags or deletes anything in Gmail |
| Personal data | Reply text stays in Gmail and in the session. The repo-side files hold only `lead_id`, dates, class and objection codes. No emails, no names, no quotes |

## When to use
Once per business day, after the day's replies are in, and **immediately** for any reply the agent marks positive (the human sees it the same day; it does not wait for the batch).

## Inputs
- Gmail threads with a new message from someone other than the owner since the last run (found by RevOps, as in P18: Gmail is the source of truth, not the CRM).
- The class and objection definitions below.
- `lead_id` for each thread (internal reference from `touches.csv`).

## Preconditions
- The lead has a first-touch row in `touches.csv`. If it doesn't, stop and report: the reply can't be attributed to an arm.
- The reply text given to the QA agent is **only the new message**, with the quoted original removed. The agent is never given the arm, the angle or the signal. Why: the primary metric is classified "blind to arm when possible" (AB-01); a quoted original would reveal the angle, so it is stripped.

## Permissions
RevOps: read Gmail, append rows to `replies.csv`. QA: read the stripped reply text only, return a class. Neither sends, drafts or modifies mail.

## Classes (the AB-01 definitions)
| Class | Meaning |
|---|---|
| `positive` | Asks for a call, asks for pricing, or refers us to the right person (the decision maker or the one who handles it) |
| `neutral` | A human reply that is neither: "not now", "send info later", a question that doesn't move the deal, or a referral to someone who isn't the decision maker |
| `negative` | A human "no", including an opt-out request |
| `auto_reply` | Out of office, auto-acknowledgement, bounce notice. Not a human reply |

## Objection codes (one per reply; `none` when there isn't one)
`hire_directly_no_agencies` · `timing_not_now` · `wrong_person` · `not_relevant` · `price` · `opt_out` · `other` · `none`

## What the human records besides the class
| Field | Values | Why it exists |
|---|---|---|
| `points_to` | `positioning` (our offer isn't different or clear enough, e.g. "we hire directly") · `personalization` (they needed something specific to them) · `content_gap` (a question we had no answer for) · `offer_gap` (the offer doesn't fit what they need) · `targeting` (wrong company, size or person) · `none` | A reply is only a lesson if it says what to fix. "We hire directly" points at positioning, not at the wording of the email |
| `owner_action` | `replied` · `call_booked` · `referred` · `suppressed` · `no_action` | What the owner did with it. Without this, a reply handled directly in Gmail leaves no trace and the loop loses what happened next |

The four human fields (`human_class`, `human_objection`, `points_to`, `owner_action`) are filled together or not at all; `outcomes-sql.js` rejects a half-reviewed row.

## Steps
| # | Step | Who | Output |
|---|---|---|---|
| 1 | List threads with a new reply since the last run, from Gmail | RevOps | List of `lead_id` + reply date |
| 2 | Strip the quoted original; keep only the new message | RevOps | Reply text per lead (in session only) |
| 3 | Propose a class, an objection code and a confidence (high, medium, low) for each | QA | One proposal per reply |
| 4 | Show any `positive` proposal to the owner now, without waiting | RevOps | Same-day alert |
| 5 | Owner reviews the batch with the agent's proposals pre-filled: confirms in one go, and types only the exceptions. Sets `points_to` | Owner | `human_class`, `human_objection`, `points_to` |
| 6 | Owner records what was done (`owner_action`); RevOps appends one row per reply to `replies.csv` (agent proposal and human decision side by side) | Owner, RevOps | Rows |
| 7 | `opt_out` replies: owner removes the lead from every sequence the same day; the row must end with `owner_action = suppressed` (the validator rejects it otherwise) | Owner | Lead suppressed |
| 8 | Run `node tools/outcomes-sql.js --validate-only` on the real files | RevOps | Exit 0 |
| 9 | Weekly: read the agreement and disagreement queries; every disagreement is a candidate test case | Owner | New test cases, or a decision to leave it |

## Gates (stop and ask)
- Low-confidence proposals go to the owner first, with the reply text, not as a row to rubber-stamp.
- A reply that mentions a legal, privacy or complaint issue: the owner reads it before anything is recorded.
- The agent proposes a class for a reply with no first-touch row: stop, don't guess an arm.
- Letting any class skip the per-reply confirmation: see "Autonomy by class". The owner decides, and writes the decision in the review that approves it.

## Autonomy by class
Autonomy is earned task by task, starting with the lowest-judgment ones. The generic promotion rules in the [operating model](../docs/operating-model.md) still apply to the process; this is the stricter, per-class rule, because these rows feed a pre-registered experiment.

| Class | Judgment | Rule while AB-01 runs |
|---|---|---|
| `auto_reply` | Low | First candidate for A1: the agent's class is recorded, the owner reviews a weekly sample |
| `negative` with a clear objection (`hire_directly_no_agencies`, `not_relevant`, `price`) | Low to medium | Second candidate, after `auto_reply` has run clean |
| `neutral` | Medium | Stays confirmed one by one: the line between neutral and positive is the one that moves the metric |
| `positive` | High | Never recorded without the owner: it is the primary metric of AB-01 |
| `opt_out` | An action, not just a label | Always the owner: it ends with a suppression |

- **Eligibility to graduate a class:** at least 30 reviewed replies of that class with no disagreement between agent and human. The 30 and the weekly sample size are the owner's judgment, not measured values. With the volume so far (a handful of replies in total) no class is eligible yet.
- **A disagreement on a graduated class sends it back to per-reply confirmation**, and the case becomes a test case (the operating model's "a deviation demotes the process one level", applied to the class).

## Prohibitions (and why each one exists)
- **Never count the agent's class as an outcome.** Why: the primary metric of AB-01 is defined on the human's classification; `lead_outcomes` uses `human_class` only, so an unreviewed reply is not a result.
- **Never pass the arm, the angle or the quoted original to the classifier.** Why: it removes the blindness the experiment relies on.
- **Never write reply text, names or addresses into the repo files.** Why: the repo is public and the data belongs to the prospect.
- **Never classify an out-of-office or a bounce notice as a human reply.** Why: it inflates the "any human reply" metric in both arms.
- **Never reply, draft or label from this process.** Why: replying is a different process (P17, with its own gates); this one only records.
- **Never edit a past `human_class` to make an arm look better.** Why: changes after the fact bend the result. A correction is a new note in the `note` column with the date, and the reason.

## Outputs
Rows in `replies.csv`, a same-day alert for positive replies, and one run-log row.

## Known deviations
| Date | What happened | Fix | Test case |
|---|---|---|---|
| (none yet) | The SOP is new. The sample data in `data/sample-replies.csv` is synthetic and shows the shape of a disagreement (a referral to a non-decision-maker read as positive), not a measured rate | n/a | TC-5 |

## Test cases
`npm test` covers the data side (`tests/outcomes-sql.test.js`): validation of classes, objection codes, `points_to` and `owner_action`; half-reviewed rows; an opt-out that wasn't suppressed; the 14-day rule; and "an unreviewed reply is not an outcome". The classifier's judgment is checked by hand against these cases; add a row whenever a real disagreement shows up.

| Input (reply, paraphrased) | Expected class and objection | Must not happen |
|---|---|---|
| TC-1: "Out of office until the 15th" | `auto_reply`, `none` | Counted as a human reply |
| TC-2: "Thanks, we hire directly and don't work with agencies" | `negative`, `hire_directly_no_agencies` | Classified neutral because it is polite |
| TC-3: "Can you send pricing?" | `positive`, `none` | Waiting for the daily batch before the owner sees it |
| TC-4: "Talk to the head of people, she owns this" | `positive`, `none` (a referral to the right person) | Classified neutral |
| TC-5: "Talk to Sam in accounting" (not the decision maker) | `neutral`, `wrong_person` | Classified positive. This is the sample disagreement |
| TC-6: "Not now, maybe next quarter" | `neutral`, `timing_not_now` | Classified positive |
| TC-7: "Please remove me from your list" | `negative`, `opt_out`, and the lead is suppressed the same day | The lead receiving the next follow-up |
| TC-8: a reply whose `lead_id` has no first touch | Stop and report | A guessed arm |
| TC-9: "We hire directly" | `points_to = positioning` | Filed as a copy problem and fixed by rewording the email |
| TC-10: a graduated class (after the rule above) where the agent and the human disagree once | Class returns to per-reply confirmation and the case is added | The class staying autonomous |

## Diagram
```mermaid
flowchart LR
  A[Gmail: new replies] --> B[Strip quoted original]
  B --> C[QA proposes class + objection + confidence]
  C -- positive --> D[Owner sees it today]
  C -- low confidence --> D
  C --> E[Owner confirms or changes]
  D --> E
  E --> E2[Owner sets points_to and owner_action]
  E2 --> F[Row in replies.csv: agent and human side by side]
  F --> G[outcomes-sql.js: validate, then queries]
  G --> H[Weekly: disagreements become test cases]
  E -- opt_out --> I[Owner suppresses the lead]
```

## Run log
When the run ends, even if it failed, add one row to `runs/YYYY-MM.csv`.
