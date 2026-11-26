# 06 · The CRM said "no first touch." Gmail said otherwise.

**Question:** When the record of what happened and the system where it happened disagree, which one do you trust, and how do you stop the disagreement from reaching a prospect?
**Company:** A · **When:** November 2026 · **Stack:** CRM (Claude artifact), Gmail connector, [SOP P18](../../sops/P18-batch-crosscheck.md).

## The problem

By mid-November the CRM held 497 accounts. While preparing a batch I found that 20 accounts marked "no first touch" had already received two emails. If the batch had gone out as the CRM described it, those 20 people would have received a "first" email after two earlier ones. That is exactly what a prospect remembers.

The cause was not a single bug. The CRM is updated after the fact (step 7 of [P17](../../sops/P17-gmail-drafts.md)), by an agent, in a session. Any session that ended early, or any send that happened outside it, left the record behind. Gmail has no such gap: the mail either left or it didn't.

## The same week, a second signal

On 18 Nov a draft addressed to an email that had bounced on 9 Oct was caught and deleted before it sent. It was caught because the check looked at Gmail, not at the CRM, which had no bounce flag on that lead.

## The fix

1. **Gmail is the source of truth for touch history.** The CRM describes the plan; Gmail records what happened.
2. **A read-only cross-check before drafting** ([P18](../../sops/P18-batch-crosscheck.md)): search Gmail per lead, reclassify the touch type, drop bounced and replied leads, and report the mismatches.
3. **A stop rule:** if more than 10% of a batch mismatches, the batch stops and the cause is investigated before anything is drafted.
4. **Separate the decision from the repair.** P18 never writes to the CRM. Fixing the records is its own reviewed step.

## What this proves, and what it doesn't

- **It proves** the drift was found before it reached a prospect, and that the rule is now written where the agent reads it.
- **It doesn't prove** the cross-check scales. It is manual-assisted (A0), and the 10% threshold is my judgment, not a measured value. The test cases in the SOP have not run as an automated suite yet.
- **It doesn't explain** why the CRM drifted in the first place. The reasoning above is the likely cause; a CRM-versus-Gmail reconciliation report would confirm it.

## Lesson

Where two records disagree, trust the one closest to the action, and make the other one prove itself. A CRM field is a belief; a sent message is a fact.
