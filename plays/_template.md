# Play PL00: [name]

A play is one repeatable motion for one brand: a signal that starts it, a rule for who qualifies, what it may cost, what goes out, who approves, and how we will know it worked. Plays use the same sections in every brand so they can be compared and reused; **the data stays with the brand**. A play never reads another brand's leads, lists or results.

| Field | Value |
|---|---|
| ID | PL00 |
| Brand | one only (A, B, ...) |
| Owner (one human) | [name] |
| Status | idea / designed / running / paused / retired |
| Version | v1 (YYYY-MM-DD) |
| Review | every N days (next: YYYY-MM-DD) |

## Trigger signal
What has to be true for a company or person to enter this play, where it is observed, how it is verified for free, and how old it can be before it stops counting.

## Who
Segment (size, geography, role of the decision maker) and the exclusions (competitors, existing clients, bounced addresses, anyone already touched: [P18](../sops/P18-batch-crosscheck.md)).

## Qualification (free checks, before any spend)
The checks that must pass before a credit, a draft or a message is spent. If a check can't run, the lead stops.

## Spend
What one lead is allowed to cost (credits, minutes of human time) and who approves it. Model and token cost are not logged today.

## Message rules
Which voice guide and offer document apply, and which SOP checks the copy ([P19](../sops/P19-copy-qa.md)). The opener, the one-sentence offer, what must not appear.

## Channels and cadence
Where it goes out, from which sender, in which window, with which daily cap and follow-up rhythm. Link to the deliverability rules ([P20](../sops/P20-deliverability.md)).

## Human gates
Every point where the play stops and a person decides, and what the person sees at that point.

## Metrics
| | Metric | Definition |
|---|---|---|
| Leading | | The early signal, measurable in days. State the window |
| Lagging | | The result that matters, measurable late and rarely |
| Guardrail | | What would make us pause the play |

**Stop or change condition.** The rule, fixed before the play runs, for when it is retired, changed or promoted. A result below the threshold is reported as "not enough data".

## Evidence so far
Counts and dates, with the sample size next to every rate. Say what the numbers do and don't show.

## Data
Which files hold this play's records (`touches`, `replies`, run log), where they live, and the one brand they belong to. No emails, names or reply text in the repo.

## Linked SOPs, cases and experiments
