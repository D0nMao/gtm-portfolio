# Experiment AB-01: copy angle (pre-registered design)

**Status:** designed 26 Nov 2026, angles confirmed by the owner 26 Nov 2026, not yet run. Planned for January 2027. First-touch share of the daily cap approved (20 of 45). Still open: lead supply and the Apollo credits decision (see "Open decisions").
**Company:** A (US, English, cold email, one mailbox).
**Why this exists:** 234 emails under the new copy checks (54 first touches) produced 2 replies and 0 meetings. That is too few to say anything about the copy. This design fixes what will be measured, how big the sample must be, and what counts as a result, **before** any email is sent, so the outcome can't be bent afterward.

## Question

Does a different **angle** in the first touch change the rate of positive replies, with the same segment, signal quality, sender, checks and follow-up rules?

## Arms

| Arm | Angle | First-touch core |
|---|---|---|
| A | Open job posting in LatAm | The company's posting is open to Latin America; we'd find that person there |
| B | Senior role in sales, SDR or support | The posting is for a senior sales/SDR/support seat; we'd find that person in Latin America |

The two arms share everything else: the company-specific opener, a one-sentence offer that differs in every email, one closing question, the approved signature, and the same follow-up cadence.

**Confound to remove.** Angle B only makes sense for companies hiring those roles, and angle A for companies whose posting is open to LatAm. If each arm draws a different kind of company, the test measures the companies, not the copy. So the lead pool is limited to **leads for whom both angles are truthful**, and the arm is assigned by a coin flip within that pool. This shrinks the pool; that is the price of a clean read.

## Unit, assignment and fixed conditions

- **Unit:** the lead (one decision maker at one company). A lead is in one arm for its whole sequence.
- **Assignment:** a seeded random shuffle of the eligible pool, alternating arms. The seed and the assignment list are saved before sending.
- **Segment:** companies of 1 to 50 people, score of 5 or more (the November rule).
- **Excluded:** staffing, EOR and outsourcing firms; any lead already touched (P18 cross-check against Gmail); bounced addresses.
- **Same for both arms:** send window (9:00 to 16:00 ET, Monday to Friday), daily cap, `validate-copy.js` exit 0 and QA approval ([P19](../../sops/P19-copy-qa.md)), the same signature, and the same follow-up days.
- **One change at a time:** no change to voice rules, signature, segment or cap during the test. If a rule must change, the test restarts.

## Metrics

| | Metric | Definition |
|---|---|---|
| **Primary** | Positive reply rate | Leads with a positive reply (asks for a call, asks for pricing, or refers to the right person) within 14 days of the first touch, divided by leads in the arm. Classified by the human, blind to arm when possible |
| Secondary | Any human reply rate | Replies from a person, excluding auto-replies |
| Secondary | "We hire directly / no agencies" rate | The objection that showed up in three of the first six replies |
| Guardrail | Bounce rate | Above 3% in a day triggers the brake in [P20](../../sops/P20-deliverability.md) for both arms |

Meetings booked is **not** the primary metric: at this volume it will stay near zero in both arms and can't discriminate.

## Sample size: the honest part

The original plan said "100+ emails per arm." That is not enough. Positive replies are rare, and a small sample can't separate a real effect from luck. Approximate leads **per arm** for 80% power at a 5% significance level (normal approximation, two-sided):

| Baseline positive rate | Rate the better arm would need to show | Leads per arm |
|---|---|---|
| 1% | 3% | ~770 |
| 1% | 4% | ~425 |
| 1% | 6% | ~210 |
| 3% | 8% | ~325 |
| 3% | 10% | ~195 |

Our baseline is uncertain: about 1% for any reply in the first month, and from 3 to 18 Nov, 1 positive reply in 234 emails (183 unique people). Roughly, **to detect a doubling-to-tripling of a ~1% rate you need several hundred leads per arm.**

**Capacity check.** From 3 to 18 Nov (12 business days) the mailbox sent 54 first touches and 180 follow-ups, so about 4.5 first touches a day. At that mix, 200 leads per arm (400 total) is about 90 business days, which is well past January. Two things set the pace: how many follow-ups share the daily cap, and how many verified leads exist. The second is tied to the Apollo credits decision.

## Decision rules (fixed in advance)

Because the test can't be conclusive in one month, it runs in **stages**, and each stage has a pre-agreed meaning:

| Stage | Leads per arm | What it can do |
|---|---|---|
| 1 | 100 | Sanity check only. Catches a broken arm (an arm at 0 while the other works, a bounce problem). **No winner is declared** |
| 2 | 200 | If one arm has at least 3x the positive replies of the other **and** at least 6 positive replies in total, adopt it as the default and keep testing a new challenger |
| 3 | 400 | Standard read: report both rates with a confidence interval. Adopt the better arm if the interval excludes zero difference; otherwise call it a tie and keep the simpler angle |

- The stage 2 rule is a practical heuristic, not a significance test: at 200 per arm a 3x gap can still be luck, which is why it only changes the default and stage 3 does the real read.
- No peeking decisions between stages: results are looked at only at the stage boundaries.
- A tie is a valid result. It still goes in the case.
- Whatever the outcome, the numbers go in [case 02](../../cases/02-copy-qa-without-templates/) and the README, including zeros.

## What I log

Two tables, loaded and checked by `npm run outcomes` ([tools/outcomes-sql.js](../../tools/outcomes-sql.js), queries in [sql/outcome-queries.sql](../../sql/outcome-queries.sql)):

- **`touches.csv`**, one row per email sent: lead, date, first touch or follow-up, step, arm (A or B), the signal that qualified the lead (type and age in days), company size band, score, the date its contact was last verified, and bounce. The lead's attributes live on its first-touch row.
- **`replies.csv`**, one row per reply: the agent's proposed class, objection and confidence next to the human's decision, what the reply points to (positioning, personalization, content gap, offer gap, targeting) and what the owner did about it ([SOP P21](../../sops/P21-reply-classification.md)). Only the human's class counts as an outcome. Classes: positive, neutral, negative, auto-reply.

The shape is shown with synthetic data in `data/sample-touches.csv` and `data/sample-replies.csv`; the numbers in them are made up and mean nothing. Recipient emails, names and reply text never go in the repo: `lead_id` is an internal reference.

Capture starts with the first AB-01 send, so the arm and the signal are recorded at send time rather than reconstructed later.

## Risks and how they're handled

| Risk | Handling |
|---|---|
| Lead supply runs out (credits paused since 18 Nov) | Decide the credits question first (issue on Apollo credits). The ATS radar finds signals but its list skews to large companies, so it isn't the lead list on its own |
| Follow-ups crowd out first touches | Reserve a fixed share of the daily cap for first touches during the test, and record it |
| Reply classification is subjective | Classify against the written definition above, ideally blind to arm |
| Seasonality (January hiring surge) | Both arms run at the same time, so the effect is shared |
| Domain reputation shifts mid-test | Guardrail on bounces and the weekly seed test; if the brake triggers, pause both arms together |
| Small numbers tempt a story | Decision rules above are fixed; a result below the stage threshold is reported as "not enough data" |

## Open decisions for the owner

1. ~~Confirm the two angles.~~ **Confirmed 26 Nov 2026:** A (open posting in LatAm) and B (senior sales, SDR or support role).
2. ~~Decide the reserved first-touch share of the daily cap.~~ **Approved 26 Nov 2026 (20 of 45):** reserve 20 of the 45 daily sends for first touches at the start (about 10 a day per arm), and lower it as follow-ups for those leads come due, recording the real split each day. At 10 first touches a day, stage 1 (100 per arm, 200 leads) takes about 20 business days, so it fits January only if lead supply holds.
3. Decide how the Apollo credits question is resolved, since it limits lead supply ([decision 001](../decisions/001-lead-sourcing-and-credits.md)).
4. Optional second test later: one signal vs two stacked signals in scoring. Not in this experiment, to keep one change at a time.
