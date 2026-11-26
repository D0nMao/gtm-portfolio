# Decision 001: lead sourcing and email credits

**Status:** proposed, not yet decided. The owner decides; nothing here has been purchased.
**Date:** 26 Nov 2026
**Company:** A
**Related:** [experiment AB-01](../experiments/ab-01-copy-angle.md), [case 01](../../cases/01-signal-based-outbound/), [P20 deliverability](../../sops/P20-deliverability.md)

## Context

Apollo credits ran out on 18 Nov, so cold first touches are paused and the daily cap goes to follow-ups. The copy A/B (AB-01) needs hundreds of verified leads per arm. The question was whether to top up Apollo or rely on free signals.

## Finding that reframes the question

Credits are not the bottleneck. **Qualified leads are.**

- In case 01, one run scanned 6,240 postings and produced 7 new qualified companies and 5 verified emails for 5 credits. One credit buys one email.
- If every run gave 7 new companies, 400 leads (200 per arm) would take about 57 runs, roughly 11 weeks. This is one data point and an optimistic one, since postings overlap between runs. Since 16 Nov only companies of 1 to 50 people count, which narrows supply further.
- Signals find accounts; a credit only reveals the email at the end of the funnel. They are two different steps, so "Apollo or free signals" is not a real either/or.

## Options

| | A. Stay on free signals | B. Paid Apollo | C. Hybrid |
|---|---|---|---|
| Cost | $0 in credits, more human time per lead | Basic is listed around $49/month billed annually or about $65 monthly (third-party sources, unconfirmed) | One month of a paid plan on monthly billing, cancel if it doesn't pay off |
| Email quality | Website, team page and public commits: "confirmed" or "probable pattern" | Verified | Verified only where the pattern is doubtful |
| Bounce risk | Higher with probable patterns. Brake at 3% a day ([P20](../../sops/P20-deliverability.md)) | Low (about 1.2% in the first month) | Low |
| Limits the A/B by | The owner's time | Qualified-lead supply, not credits | Qualified-lead supply |
| Does not solve | Lead scarcity | Lead scarcity | Lead scarcity |

## Recommendation

Option C, with these conditions:

1. One month of a paid plan on **monthly billing**. Keep the existing gates: free verification first, and the owner's OK before every reveal. Real spend should be tens of credits a day at most, not thousands.
2. Use Hunter's free tier (about 50 credits a month, per third-party sources) only to check doubtful emails, once its connector is authorized.
3. In parallel, attack the real limit, lead supply. The Apollo connector exposes a job-postings-by-organization lookup that could be tried as a second signal source next to `tools/radar-ats.js`, whose company list skews large.

## Update, 26 Nov: Apollo balance and a failed test

- I tried the job-postings-by-organization lookup on one public company as a second-signal test. It did not run: Apollo returned a credits-exhausted error with a balance of 0. No credit was spent and no postings data came back, so this source is **still untested**.
- The error reports the next billing cycle starts on **30 Nov 2026**. If the plan renews credits each cycle, there is less urgency to pay before then. How many credits arrive is unconfirmed.
- Next steps: after 30 Nov, read the real balance (the usage-stats call costs no credits), then repeat the one-credit job-postings test and record the shape of the data.

## Unconfirmed facts (verify before paying)

- Plan credit allowances conflict across sources: the free plan is quoted anywhere from 900 to 1,200 credits a year, and Basic from 900 to 2,500 a month.
- Prices and credit costs (for example, Hunter's cost per verification) come from third-party pages. Check [Apollo pricing](https://www.apollo.io/pricing?solution=outbound) and [Hunter pricing](https://hunter.io/pricing).

## Decision to record

| Field | Value |
|---|---|
| Decision | _pending_ |
| Decided by | Harold (Head of Sales) |
| Date | _pending_ |
| Weekly credit budget | _pending_ |
| Review date | _pending_ |

Close the "Decide Apollo credits" issue when the table above is filled in.
