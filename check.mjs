import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {matchSql,statsSql} from './app/api/vote/queries.ts';
import {annualTop} from './app/api/vote/top20.ts';
import anime from './app/anime.json' with {type: 'json'};
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_reflective_carnage.sql','utf8'));
const vote=(v,data)=>db.prepare('INSERT INTO ballots VALUES (?,?) ON CONFLICT(voter) DO UPDATE SET ratings=excluded.ratings').run(v,JSON.stringify(data));
const me={1:0,2:1,3:2,4:3,5:4,6:0};
const count=()=>db.prepare(matchSql).get(JSON.stringify(me),'me').n;
vote('me',me);
vote('other',{...me,5:0});
assert.equal(count(),0);
vote('other',{...me,1:4});
assert.equal(count(),1);
assert.equal(db.prepare(statsSql).all().find(r=>r.id==='2').n,2);
vote('other',{1:0});
assert.equal(count(),0);
assert.equal(db.prepare(statsSql).all().find(r=>r.id==='2').n,1);
console.log('PASS: self exclusion, five tiers, missing tier, updates, totals');
vote('third',{258:0, 328:0, 51:1, 44:3});
assert.deepEqual(annualTop(anime.length,db.prepare(statsSql).all()), [
  {id:1,n:2},{id:6,n:1},{id:258,n:1},{id:328,n:1}
]);
console.log('PASS: SQLite public rankings use only top-tier votes');
