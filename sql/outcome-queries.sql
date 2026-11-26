-- Named queries over the outcome tables. Run: node tools/outcomes-sql.js
-- Tables:  touches (one row per email sent), replies (one row per reply received)
-- Views:   leads          one row per lead, from its first touch (arm, signal, size, score, bounce)
--          lead_outcomes  leads + positive / human_reply / hire_directly (0 or 1), HUMAN-classified replies only,
--                         positive counted within 14 days of the first touch (AB-01 definition)
-- The agent's class never counts as an outcome: only human_class does (SOP P21).

-- name: AB-01 progress: leads per arm and the stage each arm has reached
SELECT arm,
       COUNT(*) AS leads,
       CASE WHEN COUNT(*) < 100 THEN 'below stage 1: no read'
            WHEN COUNT(*) < 200 THEN 'stage 1: sanity check only, no winner'
            WHEN COUNT(*) < 400 THEN 'stage 2: heuristic, may change the default'
            ELSE 'stage 3: full read with interval' END AS stage
FROM leads
WHERE arm IN ('A', 'B')
GROUP BY arm
ORDER BY arm;

-- name: AB-01 primary metric: positive reply rate within 14 days, by arm
SELECT arm,
       COUNT(*)                                  AS leads,
       SUM(positive)                             AS positive,
       ROUND(100.0 * SUM(positive) / COUNT(*), 1) AS positive_pct
FROM lead_outcomes
WHERE arm IN ('A', 'B')
GROUP BY arm
ORDER BY arm;

-- name: AB-01 secondary metrics: any human reply and the "we hire directly" objection, by arm
SELECT arm,
       COUNT(*)                                       AS leads,
       SUM(human_reply)                               AS human_replies,
       ROUND(100.0 * SUM(human_reply) / COUNT(*), 1)  AS human_reply_pct,
       SUM(hire_directly)                             AS hire_directly,
       ROUND(100.0 * SUM(hire_directly) / COUNT(*), 1) AS hire_directly_pct
FROM lead_outcomes
WHERE arm IN ('A', 'B')
GROUP BY arm
ORDER BY arm;

-- name: Exploratory (not a test): positive replies by signal type and signal age. Look at n before reading anything
SELECT signal_type,
       CASE WHEN signal_age_days >= 14 THEN '14+ days open' ELSE 'under 14 days' END AS signal_age,
       COUNT(*)      AS leads,
       SUM(positive) AS positive
FROM lead_outcomes
GROUP BY signal_type, signal_age
ORDER BY signal_type, signal_age;

-- name: Exploratory (not a test): positive replies by company size band
SELECT size_band,
       COUNT(*)      AS leads,
       SUM(positive) AS positive
FROM lead_outcomes
GROUP BY size_band
ORDER BY size_band;

-- name: Objections the humans recorded (what to fix in the copy or the targeting)
SELECT human_objection AS objection,
       COUNT(*)        AS replies
FROM replies
WHERE human_class <> '' AND human_objection NOT IN ('', 'none')
GROUP BY human_objection
ORDER BY replies DESC, objection;

-- name: Replies waiting for human review (they do not count as outcomes until reviewed)
SELECT lead_id, reply_date, agent_class, agent_objection, agent_confidence
FROM replies
WHERE human_class = ''
ORDER BY reply_date, lead_id;

-- name: Agent vs human agreement on reviewed replies, by the agent's stated confidence
SELECT agent_confidence,
       COUNT(*)                                            AS reviewed,
       SUM(agent_class = human_class)                      AS same_class,
       ROUND(100.0 * SUM(agent_class = human_class) / COUNT(*), 1) AS same_class_pct
FROM replies
WHERE human_class <> ''
GROUP BY agent_confidence
ORDER BY CASE agent_confidence WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END;

-- name: Where the agent and the human disagreed (each one is a candidate test case for SOP P21)
SELECT lead_id, reply_date, agent_class, human_class, agent_objection, human_objection, note
FROM replies
WHERE human_class <> '' AND (agent_class <> human_class OR agent_objection <> human_objection)
ORDER BY reply_date, lead_id;

-- name: Bounce guardrail by day (above 3% triggers the brake in SOP P20)
SELECT touch_date,
       COUNT(*)                                        AS sent,
       SUM(bounce = 'yes')                             AS bounced,
       ROUND(100.0 * SUM(bounce = 'yes') / COUNT(*), 1) AS bounce_pct,
       CASE WHEN 100.0 * SUM(bounce = 'yes') / COUNT(*) > 3 THEN 'BRAKE' ELSE 'ok' END AS status
FROM touches
GROUP BY touch_date
ORDER BY touch_date;

-- name: What the human-reviewed replies point to (what to fix: positioning, personalization, content, offer, targeting)
SELECT points_to,
       COUNT(*) AS replies
FROM replies
WHERE human_class <> '' AND points_to <> 'none'
GROUP BY points_to
ORDER BY replies DESC, points_to;

-- name: Replies by follow-up step (a reply is credited to the last email sent to that lead on or before the reply date)
WITH sent AS (
  SELECT step, COUNT(*) AS sent FROM touches WHERE bounce = 'no' GROUP BY step
), got AS (
  SELECT t.step,
         SUM(r.human_class IN ('positive', 'neutral', 'negative')) AS human_replies,
         SUM(r.human_class = 'positive')                           AS positive
  FROM replies r
  JOIN touches t ON t.lead_id = r.lead_id
   AND t.touch_date = (SELECT MAX(t2.touch_date) FROM touches t2 WHERE t2.lead_id = r.lead_id AND t2.touch_date <= r.reply_date)
  WHERE r.human_class <> ''
  GROUP BY t.step
)
SELECT sent.step AS email_step,
       sent.sent,
       COALESCE(got.human_replies, 0) AS human_replies,
       COALESCE(got.positive, 0)      AS positive
FROM sent LEFT JOIN got ON got.step = sent.step
ORDER BY sent.step;

-- name: Timeline of every lead (for one lead: --sql "SELECT * FROM lead_timeline WHERE lead_id = 'L001' ORDER BY event_date")
SELECT lead_id, event_date, event, detail
FROM lead_timeline
ORDER BY lead_id, event_date, event;

-- name: Stale verification: emails sent more than 60 days after the lead's contact was verified (60 is a placeholder, the owner sets the real rule)
SELECT t.lead_id, t.touch_date, l.verified_date,
       CAST(julianday(t.touch_date) - julianday(l.verified_date) AS INTEGER) AS days_since_verified
FROM touches t
JOIN leads l ON l.lead_id = t.lead_id
WHERE julianday(t.touch_date) - julianday(l.verified_date) > 60
ORDER BY days_since_verified DESC, t.lead_id;

-- name: Cost per positive reply (credits and human minutes from the run log; model and token cost are not logged)
-- Use one brand's run log with that brand's outcome files. The sample pairs unrelated synthetic data, so the ratio means nothing there.
SELECT c.credits,
       c.human_minutes,
       p.positives,
       ROUND(1.0 * c.credits / NULLIF(p.positives, 0), 2)       AS credits_per_positive,
       ROUND(1.0 * c.human_minutes / NULLIF(p.positives, 0), 1) AS human_minutes_per_positive
FROM (SELECT SUM(credits) AS credits, SUM(human_minutes) AS human_minutes FROM runs) c,
     (SELECT SUM(positive) AS positives FROM lead_outcomes) p;
