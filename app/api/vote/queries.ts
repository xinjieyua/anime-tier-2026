// A match requires at least one shared title in each of the five tiers.
export const matchSql = `WITH mine AS (SELECT key,value FROM json_each(?))
 SELECT count(*) n FROM (
 SELECT b.voter FROM ballots b, json_each(b.ratings) r
 JOIN mine m ON r.key=m.key AND r.value=m.value
 WHERE b.voter<>? GROUP BY b.voter HAVING count(DISTINCT r.value)=5)`;
export const statsSql = `SELECT r.key id,r.value tier,count(*) n
 FROM ballots b,json_each(b.ratings) r GROUP BY r.key,r.value`;
