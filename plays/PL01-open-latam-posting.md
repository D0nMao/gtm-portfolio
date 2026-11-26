# Play PL01: open job posting in Latin America (Company A)

The first play written on the [play template](_template.md). It describes what Company A already runs; it adds no new claims about results.

| Field | Value |
|---|---|
| ID | PL01 |
| Brand | A (nearshore talent from Latin America to US companies, English, cold email) |
| Owner (one human) | Harold (Head of Sales) |
| Status | running, with first touches paused since 18 Nov 2026 (Apollo credits ran out) |
| Version | v1 (2026-11-26) |
| Review | every 7 days |

## Trigger signal
A job posting from a US company for a role a Latin American professional can do: open to Latin America or worldwide, in Americas time zones, full-time, for the roles Company A places (engineers, support, admin, finance ops). Observed by the radars ([radar-himalayas.js](../tools/radar-himalayas.js), [radar-ats.js](../tools/radar-ats.js)) and by LinkedIn results the owner pastes.

Priority within the signal: 1. already hiring in Latin America · 2. already has remote people outside the US · 3. the role fits and the question is whether they would. A posting open for 14 days or more counts as a difficulty signal (a hypothesis under test, not a finding).

## Who
- Companies of 1 to 50 people (since 16 Nov; 51 or more stopped working), score of 5 or more (was 7).
- A decision maker the free verification can identify (founder or C-level).
- Excluded: staffing, EOR and outsourcing firms (competitors); large companies without a strong signal; leads already touched, checked against Gmail and not against the CRM field ([P18](../sops/P18-batch-crosscheck.md), [case 06](../cases/06-crm-vs-gmail-source-of-truth/)); addresses that bounced.

## Qualification (free checks, before any spend)
1. Dedupe against the CRM and HubSpot by company and domain. An existing account with a new posting moves up as a reason for the next touch.
2. Free verification by the Data agent: one people search per company with the size filter, a decision maker that matches the domain and headquarters.
3. Free email discovery: website, team page, public commits. Marked as confirmed or probable pattern.

## Spend
One Apollo credit per verified decision-maker email, only when the database's person matches the company's domain and headquarters, and only after the owner approves each batch ([decision 001](../docs/decisions/001-lead-sourcing-and-credits.md)). Human minutes are logged per run. Model and token cost are not logged.

## Message rules
The company's own signal is the opener; one sentence of offer, different in every email; no days or dates; no "15 minutes" ask; no sign-off; only facts that are in the lead record. Checked by `validate-copy.js` and the QA agent ([P19](../sops/P19-copy-qa.md)).

## Channels and cadence
Cold email from one mailbox, one approved draft at a time, 9:00 to 16:00 ET on weekdays, daily cap of 45 with 20 reserved for first touches during AB-01, follow-ups as replies in the original thread ([P17](../sops/P17-gmail-drafts.md), [P20](../sops/P20-deliverability.md)). LinkedIn is manual.

## Human gates
Credits (the owner approves the count and the remaining balance), the approved batch (nothing is drafted before QA and the owner approve it), a voice rule changing while drafts are queued, and every reply (classified and decided by the owner, [P21](../sops/P21-reply-classification.md)).

## Metrics
| | Metric | Definition |
|---|---|---|
| Leading | Positive reply rate | Positive replies within 14 days of the first touch, over leads, classified by the human ([AB-01](../docs/experiments/ab-01-copy-angle.md)) |
| Lagging | Meetings booked | Calls that happened. Rare at this volume, so it can't be the test metric |
| Guardrail | Bounce rate | Above 3% in a day brakes the cap ([P20](../sops/P20-deliverability.md)) |

**Stop or change condition.** The stage rules of AB-01: no winner at stage 1, a heuristic at stage 2, an interval at stage 3. Whatever the result, it is reported, including zeros.

## Evidence so far
As of 18 Nov 2026, from one mailbox over about seven weeks:
- One morning's run: 6,240 postings → 297 candidates → 7 qualified accounts → 5 verified decision-maker emails for 5 credits ([case 01](../cases/01-signal-based-outbound/)).
- About 500 emails in the first month and 234 more from 3 to 18 Nov, with about 1.2% bounces and 0 of 234 in the second period.
- Replies: about 1% in the first month; 2 from 3 to 18 Nov, one of them the first positive reply to this angle.
- **Meetings booked: 0.** The sample is too small to say anything about the signal or the copy, which is why AB-01 exists.

## Data
`touches.csv`, `replies.csv` and the run log for Company A only, loaded with `npm run outcomes`. Shape shown with synthetic data in `data/`.

## Linked SOPs, cases and experiments
[Case 01](../cases/01-signal-based-outbound/) · [Case 02](../cases/02-copy-qa-without-templates/) · [Case 06](../cases/06-crm-vs-gmail-source-of-truth/) · [AB-01](../docs/experiments/ab-01-copy-angle.md) · [P17](../sops/P17-gmail-drafts.md) · [P18](../sops/P18-batch-crosscheck.md) · [P19](../sops/P19-copy-qa.md) · [P20](../sops/P20-deliverability.md) · [P21](../sops/P21-reply-classification.md)
