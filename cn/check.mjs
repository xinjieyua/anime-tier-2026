import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { main } from "./vote.ts";

const records = [];
const db = {
  query(table, { where, limit, offset = 0 }) {
    assert.equal(table, "ballots");
    const all = records.filter(r => !where || r.voter === where.voter);
    return { list: all.slice(offset, offset + limit), total: all.length, limit };
  },
  insert(table, data) {
    records.push({ id: randomUUID(), ...data });
  },
  update(table, id, patch) {
    Object.assign(records.find(r => r.id === id), patch);
  },
};
async function request(input, auth = null, method = "POST", status = 200) {
  const res = await main(input, { db, request: { method, headers: new Headers(auth ? { Authorization: auth } : {}) } });
  assert.equal(res.status, status);
  assert.match(res.headers.get("Cache-Control"), /no-store/);
  return res.json();
}
const a = randomUUID(), b = randomUUID();
const board = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 0 };
const vote = (voter, ratings) => request({ voter, ratings });
process.env.ADMIN_KEY = randomBytes(32).toString("hex");
const stats = () => request({}, "Bearer " + process.env.ADMIN_KEY);
assert.deepEqual(await stats(), []);
await request({}, "Bearer bad", "POST", 403);
await request({}, null, "GET", 405);
for (const ratings of [{}, [], { 1: -1 }, { 266: 0 }, { 1: "2" }, { "01": 2 }]) {
  await request({ voter: a, ratings }, null, "POST", 400);
}
assert.deepEqual(await vote(a, board), { matches: 0 });
assert.notEqual(records[0].voter, a);
assert.deepEqual(await vote(b, { ...board, 1: 4 }), { matches: 1 });
assert.equal((await stats()).find(r => r.id === "2").n, 2);
assert.deepEqual(await vote(b, { ...board, 5: 0 }), { matches: 0 });
assert.deepEqual(await vote(b, { 1: 0 }), { matches: 0 });
assert.equal((await stats()).find(r => r.id === "2").n, 1);
assert.equal(records.length, 2);
for (let i = 0; i < 510; i++) db.insert("ballots", {voter: randomUUID(), ratings: JSON.stringify(board)});
db.insert("ballots", { ...records[1], ratings: JSON.stringify(board) });
assert.deepEqual(await vote(a, board), { matches: 510 });
assert.equal((await stats()).find(r => r.id === "2").n, 511);
console.log("PASS: private stats, validation, changes, five-tier matches, paging, duplicate suppression");
