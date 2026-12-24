import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { main } from "./vote.ts";
import anime from "../app/anime.json" with { type: "json" };
import { findShows, indexCatalog, releaseDate } from "../app/catalog.ts";

const index = indexCatalog(anime);
assert.ok(anime.every((show, i) => show.id === i + 1));
const added = anime.filter(a => a.kind);
assert.equal(new Set(added.map(a => a.t)).size, added.length);
for (const a of added) {
  assert.ok(["剧场版", "OVA"].includes(a.kind));
  assert.doesNotMatch(a.t, /先行|预映/);
  assert.ok(a.date.startsWith("2026-"));
  const date = new Date(a.date);
  assert.equal(date.toISOString().slice(0, 10), a.date);
  assert.equal(a.m, 1 + Math.floor(date.getUTCMonth() / 3) * 3);
  assert.equal(releaseDate(a.date), (date.getUTCMonth() + 1) + "月" + date.getUTCDate() + "日");
}
for (const m of [1, 4, 7, 10]) {
  const shows = findShows(index, "", m);
  assert.ok(shows.every(({ a }) => a.m === m));
  assert.ok(shows.some(r => r.format === "剧场版"));
  assert.ok(shows.some(r => r.format === "OVA"));
  const dates = shows.filter(r => r.a.date).map(r => r.a.date);
  assert.deepEqual(dates, [...dates].sort());
}
const ids = query => findShows(index, query, 1).map(r => r.a.id);
assert.deepEqual(ids("被流放的开挂魔术师讴歌随心所欲第二人生"), [258]);
assert.deepEqual(ids("被流放的超能附魔师"), [258]);
assert.deepEqual(ids("チート付与魔術師"), [258]);
assert.deepEqual(ids("开挂魔术师  第二人生"), [258]);
assert.equal(findShows(index, "cloudy beach", 1)[0].a.date, "2026-07-10");
assert.equal(ids("４４：CLOUDY BEACH").length, 1);
assert.equal(ids("社畜 OVA").length, 1);
assert.ok(!ids("社畜 OVA").includes(51));
assert.equal(findShows(index, "", 1, { 258: 0, 266: -1 }).length, 2);
console.log("PASS: stable IDs, release dates and quarters, aliases, formats, selections");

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
const top = () => request({ action: "top20" });
assert.deepEqual(await stats(), []);
assert.deepEqual(await top(), []);
await request({}, "Bearer bad", "POST", 403);
await request({}, null, "GET", 405);
for (const ratings of [{}, [], { 1: -1 }, { [anime.length + 1]: 0 }, { 1: "2" }, { "01": 2 }]) {
  await request({ voter: a, ratings }, null, "POST", 400);
}
assert.deepEqual(await vote(a, board), { matches: 0 });
assert.notEqual(records[0].voter, a);
assert.deepEqual(await vote(b, { ...board, 1: 4 }), { matches: 1 });
assert.deepEqual(await top(), [{ id: 6, n: 2 }, { id: 1, n: 1 }]);
assert.equal((await stats()).find(r => r.id === "2").n, 2);
assert.deepEqual(await vote(b, { ...board, 5: 0 }), { matches: 0 });
assert.deepEqual(await vote(b, { 1: 0 }), { matches: 0 });
assert.deepEqual(await top(), [{ id: 1, n: 2 }, { id: 6, n: 1 }]);
assert.equal((await stats()).find(r => r.id === "2").n, 1);
assert.equal(records.length, 2);
for (let i = 0; i < 510; i++) db.insert("ballots", {voter: randomUUID(), ratings: JSON.stringify(board)});
db.insert("ballots", { ...records[1], ratings: JSON.stringify(board) });
assert.deepEqual(await vote(a, board), { matches: 510 });
assert.deepEqual(await top(), [{ id: 1, n: 512 }, { id: 6, n: 511 }]);
assert.equal((await stats()).find(r => r.id === "2").n, 511);
const mixed = { 258: 0, 44: 1, 266: 2, [added.find(a => a.kind === "OVA").id]: 3, [anime.length]: 4 };
assert.deepEqual(await vote(a, mixed), { matches: 0 });
assert.deepEqual(await vote(b, mixed), { matches: 1 });
assert.equal((await stats()).find(r => r.id === String(anime.length) && r.tier === 4).n, 2);
await vote(a, Object.fromEntries(anime.map(a => [a.id, 1])));
assert.equal(new Set((await stats()).map(r => r.id)).size, anime.length);
console.log("PASS: private stats, validation, changes, five-tier matches, paging, duplicate suppression");

// A single cutoff applies to the entire year, including films and OVAs.
records.length = 0;
const leaders = [1, 4, 7, 10].map(m => anime.filter(a => a.m === m).at(-1).id);
await vote(a, Object.fromEntries(anime.map(a => [a.id, 0])));
await vote(b, Object.fromEntries(leaders.map(id => [id, 0])));
const publicRows = await top();
assert.deepEqual(publicRows, [
  ...leaders.map(id => ({ id, n: 2 })),
  ...anime.slice(0, 16).map(a => ({ id: a.id, n: 1 })),
]);
assert.deepEqual(await request({ action: "top20", tier: 1, limit: 999 }), publicRows);
assert.deepEqual(await request({ action: "top20", voter: b, ratings: { 1: 4 } }), publicRows);
await request({ action: "stats" }, null, "POST", 400);
await request({ action: "top20" }, "Bearer bad", "POST", 403);
await vote(a, { 1: 3 });
assert.deepEqual(await top(), leaders.map(id => ({ id, n: 1 })));
assert.equal((await stats()).find(r => r.id === "1").tier, 3);
console.log("PASS: one annual public top 20, tie cutoff, no zero votes or private fields");
