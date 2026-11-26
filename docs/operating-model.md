# Operating model

The agents are the easy part. What decides whether the output is consistent is the process layer around them. I diagnosed a common failure in my own system:
- rules lived scattered across chat history and memory;
- some of them contradicted each other;
- wherever a rule was missing, the model improvised.

This layer fixes that. It is adapted from standard process management: SOPs, RACI and the PDCA cycle.

Status in November 2026: the registry, the SOP template, the run log and the copy validator (now with tests) are **live**. Five SOPs are written on the template ([P17](../sops/P17-gmail-drafts.md), [P18](../sops/P18-batch-crosscheck.md), [P19](../sops/P19-copy-qa.md), [P20](../sops/P20-deliverability.md), [P21](../sops/P21-reply-classification.md), the last one new and not yet run on real replies); the SOPs for the rest of the processes and the watchers are **in progress**.

## 1. Process registry

The registry has one row per process (30 today). Each row records:
- ID and area;
- the owner: always one human;
- the executor;
- maturity and automation level;
- irreversible actions;
- review cadence.

An agent executes a process. It never owns one.

## 2. Two axes per process

| Maturity | Meaning |
|---|---|
| Tacit | It is done, but nothing is written down |
| Written | Rules exist, but not in the template |
| SOP | Written on the template |
| Tested | Passes its test cases |
| Measured | Has an outcome metric and time saved |

| Automation | How it runs |
|---|---|
| A0 Assisted | The human asks in a session; the agent runs it with the SOP |
| A1 On request | One command; it runs alone |
| A2 Scheduled | It runs on a schedule and stops at every gate for approval |
| A3 Autonomous | It runs with no approval |

**Promotion rules:**
- A0 → A1: 3 clean runs in a row.
- A1 → A2: 5 clean runs.
- A2 → A3: 10 clean runs.
- Every promotion needs the owner's sign-off.
- A deviation demotes the process one level.
- **Anything that reaches a prospect is capped at A2.**

## 3. SOP template

Every SOP has the same sections:
- when to use it;
- inputs and preconditions (tools and connectors; if one is missing, the run stops);
- permissions;
- steps, each with an owner;
- gates;
- prohibitions with the reason behind each one;
- outputs;
- known deviations and test cases;
- a Mermaid diagram.

See [sops/](../sops/).

## 4. Run log

There is one CSV row per run, written even when the run fails. Columns:
- date and process;
- SOP version;
- executor and model;
- inputs and outputs;
- deviation (yes/no);
- who approved;
- credits spent;
- human minutes.

This is what turns "it feels like it works" into numbers. `tools/run-log-sql.js` loads the log into SQLite and answers the monthly-review questions: deviation rate by process and executor, credits and human minutes, and any credit spent without an approver (`npm run sql`).

## 5. Deviations become test cases

When a step doesn't go as the SOP says, or someone had to fix it by hand:
1. The deviation is logged.
2. The SOP is fixed.
3. The case is added to the tests.

Examples from October:
- Copy drifting into a template (case 02).
- A promise in a follow-up that the offer doesn't support.
- Follow-ups addressed to the wrong recipient (case 05).

## 6. Watchers (in progress)

Watchers are scheduled jobs that look and report. They never change anything. Each one runs even when it finds nothing ("no findings" is a result).

| Watcher | Job | Cadence |
|---|---|---|
| V0 Discovery | Read the week's sessions and list work done without an SOP | Weekly |
| V1 Signals | Check whether accounts in follow-up or nurture posted new jobs, which is a reason to reach out again | Weekly |
| V2 Deliverability | Bounces, seed-test placement, queue against the daily cap | Daily |
| VV | Flag any scheduled job that didn't leave a run | Daily |

## 7. Review

- **Per run:** check for deviations.
- **Per process:** a review date based on risk. The riskiest processes (copy, drafts) are reviewed every 7 days.
- **Monthly:** a 15-minute report with processes by level, runs, open deviations, overdue reviews and candidates to promote or retire. The owner decides, and the decision is written down.

## 8. Leading and lagging indicators

Every play ([plays/](../plays/)) names both, because a lagging result alone arrives too late to learn from, and time saved alone says nothing about whether the work produced anything.

| | What it is | Example in Company A |
|---|---|---|
| Lagging (the result that matters) | Late, rare, and the reason the play exists | Meetings booked (0 so far) |
| Leading (the early signal) | Measurable in days, and believed to move the lagging one | Positive reply rate within 14 days, classified by the human |
| Guardrail | What pauses the play | Bounce rate above 3% in a day |

Time saved is reported as an estimate with its assumptions, never as the outcome. The outcome is what the play produced.

## 9. Evidence rules for changing the system

A rule, an angle or a source changes only when the evidence clears a bar that was written **before** the data came in.

- **Fix the bar first.** Stages, thresholds and what counts as a result are written in the experiment design ([AB-01](experiments/ab-01-copy-angle.md)) before anything is sent.
- **No reading between stages.** At small volume a daily adjustment follows noise. Results are read at the stage boundaries only.
- **Replicate before believing.** A pattern seen in one stage is a candidate. It becomes a rule when the next stage shows it again, or the owner writes down why one stage was enough.
- **The agent proposes, the human decides.** Agents may propose a change with its evidence; only the owner approves one. How far a change may reach: copy angles and signal sources can be proposed for change; the daily send cap, the offer's promises and the approval rules cannot be changed by an agent.
- **A disagreement is a test case.** Where an agent and the owner differ, the case is added to the SOP's tests ([P21](../sops/P21-reply-classification.md)).
- **Autonomy is earned per task**, starting with the lowest-judgment ones, and a disagreement sends the task back to per-item confirmation.

## 10. One record per lead, with a freshness date

Each lead has a timeline derived from what actually happened (`touches` and `replies`, built from Gmail, not from the CRM field): every email sent, every reply, and what the owner did about it (`lead_timeline` in `npm run outcomes`). Each lead also carries a `verified_date`: the day its contact data was last verified. People change jobs, so an email sent long after the verification is a risk; the check "emails sent more than N days after verification" exists, and N is a placeholder until the owner sets it from evidence.

Matching by company domain, and one record per lead, are meant to keep the CRM and Gmail from drifting apart again ([case 06](../cases/06-crm-vs-gmail-source-of-truth/)).

## 11. Several brands, one design

The same architecture, SOP template, play template and tools serve each brand. **Nothing else is shared**: no lead, list, reply or result crosses from one brand to another. Each brand has its own files and its own run log; the tools load one brand at a time. A play is portable, the data is not. Anything that belongs to an employer or a client stays inside that employer's or client's systems.
