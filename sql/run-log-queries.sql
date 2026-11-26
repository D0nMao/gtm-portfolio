-- Named queries over the run log (table: runs). Run: node tools/run-log-sql.js
-- Columns: date, process, sop_version, executor, model, inputs, outputs, deviation, approved_by, credits, human_minutes, note

-- name: Runs, deviations and deviation rate by process
SELECT process,
       COUNT(*)                                             AS runs,
       SUM(deviation = 'yes')                               AS deviations,
       ROUND(100.0 * SUM(deviation = 'yes') / COUNT(*), 1)  AS deviation_pct
FROM runs
GROUP BY process
ORDER BY deviations DESC, runs DESC;

-- name: Cost and human time by process
SELECT process,
       SUM(credits)       AS credits,
       SUM(human_minutes) AS human_minutes
FROM runs
GROUP BY process
HAVING SUM(credits) > 0 OR SUM(human_minutes) > 0
ORDER BY credits DESC, human_minutes DESC;

-- name: Deviation rate by executor (who needs a closer look)
SELECT executor,
       COUNT(*)                                             AS runs,
       SUM(deviation = 'yes')                               AS deviations,
       ROUND(100.0 * SUM(deviation = 'yes') / COUNT(*), 1)  AS deviation_pct
FROM runs
GROUP BY executor
ORDER BY deviation_pct DESC, runs DESC;

-- name: Weekly totals (runs, credits, human minutes, deviations)
SELECT strftime('%Y-W%W', date) AS week,
       COUNT(*)                 AS runs,
       SUM(credits)             AS credits,
       SUM(human_minutes)       AS human_minutes,
       SUM(deviation = 'yes')   AS deviations
FROM runs
GROUP BY week
ORDER BY week;

-- name: Open deviations (each one should map to a test case in its SOP)
SELECT date, process, sop_version, note
FROM runs
WHERE deviation = 'yes'
ORDER BY date, process;

-- name: Credits that were spent without a recorded approver (should be empty)
SELECT date, process, credits
FROM runs
WHERE credits > 0 AND (approved_by IS NULL OR approved_by = '');
