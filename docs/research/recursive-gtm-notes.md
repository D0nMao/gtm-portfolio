# Notes: what "recursive GTM" asks of this system

**Source.** Five sessions of the *Recursive GTM* AI Practice Sessions (Hard Skill Exchange, 15 Oct 2026), read from the event's AI-generated transcripts: Gainsight, ZoomInfo, Metadata (with a customer, Docebo), Vivun and SlateCX. These notes are my own summaries, not the transcripts, which are third-party content and are not kept in this repo.

**How to read them.** Every session is a vendor presenting its own product, so what each one concludes is what it sells. I use the ideas and treat the vendors' numbers as claims, not facts. Where a result is quoted below it is marked as claimed.

**The question the event asks.** A system where the output of one cycle improves the next. Five open problems: context, value, product, learning and governance. This repo's answer to the last two is the narrowest: a human sits inside the loop, and the loop is allowed to change little.

## What each session offered, and what I took

| Session | Idea | Taken | Left |
|---|---|---|---|
| Gainsight (renewal agent) | When a human takes over from the agent, capture what they did and why, and feed it back. They lost the loop when the escalation went to someone outside their view. Start with low-judgment tasks and earn autonomy per task | `owner_action` in `replies.csv`, so what the owner did next is recorded. Per-class autonomy in [P21](../../sops/P21-reply-classification.md) | The service model (owning the outcome), which is a business model and not a design for this repo |
| ZoomInfo (context graph) | One entity-resolved view of an account, kept fresh; contacts who change jobs; cost control by not re-pulling data | One record per lead, a `verified_date`, the stale-verification check, and cost per positive reply ([operating model, section 10](../operating-model.md)) | Buying a context graph: the right-sized version here is a timeline built from Gmail |
| Metadata (recursive marketing) | Each round starts from the context of the last, and stops on a condition. Replicate an analysis across two periods before trusting it | The stop condition and "replicate before believing" ([operating model, section 9](../operating-model.md)); replies by follow-up step in `npm run outcomes` | Daily adjustment: with a handful of replies it would follow noise. Their headline result (won deals showed about three times the impressions in the last 90 days, claimed) is a correlation, since deals that are moving are also more visible |
| Vivun (one seller) | Codify routines as persistent skills; memory built from every interaction; measure whether deals move, not how much time was saved | Outcome over time saved ([operating model, section 8](../operating-model.md)) | Live-call assistance, which depends on sub-two-second latency and doesn't apply to asynchronous email |
| SlateCX (buyer questions) | A question teaches more than a click. Sort each one by what it points to (positioning, personalization, content gap, product gap). Anything a buyer reads is approved by a person | `points_to` in `replies.csv`; the same approval rule that already governs copy | Their study of 108 websites (claimed: about half of serious questions answered, 4% explaining how the product works) is theirs and unverified; the testable part is to ask AI search the questions real buyers asked and see what it answers |

## Where this system differs from the picture

- **It is not recursive in the strict sense.** The system does not rewrite itself. It records outcomes, proposes changes with evidence, and the owner approves them. That is a loop with a human in it, and it is deliberate: the one thing the sessions agreed on is that the cases where an agent goes wrong are the high-judgment ones.
- **The sample is too small to learn from yet.** A handful of replies cannot support any automatic adjustment. What can be done now is capture the data correctly from the first send of AB-01, so the experiment is valid when the leads exist.
- **One brand at a time.** The design is shared across brands; the data is not ([operating model, section 11](../operating-model.md)).

## What changed in the repo because of these notes

| Change | Where |
|---|---|
| Outcome tables with arm, signal, verification date, reply class, `points_to`, `owner_action` | [tools/outcomes-sql.js](../../tools/outcomes-sql.js), [sql/outcome-queries.sql](../../sql/outcome-queries.sql), `data/sample-*.csv` |
| Reply classification SOP with autonomy by class | [P21](../../sops/P21-reply-classification.md) |
| Replies by follow-up step, lead timeline, stale verification, cost per positive reply | [sql/outcome-queries.sql](../../sql/outcome-queries.sql) |
| A common play template and the first play written on it | [plays/](../../plays/) |
| Leading and lagging indicators, evidence rules, one record per lead, several brands | [operating model, sections 8 to 11](../operating-model.md) |

## Still open

- The thresholds in P21 (30 reviewed replies per class, the weekly sample) and the 60-day verification limit are placeholders for the owner to set.
- Cost per positive reply counts credits and human minutes. Model and token cost are not logged yet.
- A second play, for another brand, written on the same template, to test that the template really travels.
