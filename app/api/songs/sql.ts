// The same browser may have scored both titles of the same ending before
// they were merged. Count it once, whether stored as an array or grades.
export function songTotalsSQL(table: "opvotes" | "edvotes") {
  return `WITH top_grades AS (
    SELECT v.voter, CASE WHEN j.type = 'text' THEN j.value ELSE j.key END AS track
    FROM ${table} v, json_each(v.picks) j
    WHERE j.type = 'text' OR j.value = 0
  )
  SELECT CASE track WHEN 'ed264' THEN 'ed263' ELSE track END AS id, count(DISTINCT voter) AS n
  FROM top_grades GROUP BY 1`;
}
