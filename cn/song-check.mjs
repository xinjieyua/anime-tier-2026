import { songTotalsSQL } from "../app/api/songs/sql.ts";

import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { main } from "./songs.ts";
import { songTop } from "../app/api/songs/core.ts";
import songs from "../app/songs.json" with { type: "json" };
import shows from "../app/anime.json" with { type: "json" };
import videos from "../app/song-videos.json" with { type: "json" };
import { bilibiliUrl, songsForSelection } from "../app/catalog.ts";

const catalog = songs.map(song => ({ ...song, show: shows[song.show - 1] }));
const selected = shows.filter(show => [11, 172].includes(show.id));
for (const kind of ["op", "ed"]) {
  const candidates = songsForSelection(catalog, kind, selected);
  assert.deepEqual(candidates.map(song => song.id),
    songs.filter(song => [11, 172].includes(song.show) && song.id.startsWith(kind)).map(song => song.id));
  assert.ok(candidates.filter(song => song.show.id === 172).length > 1);
  assert.equal(songsForSelection(catalog, kind, [selected[0]]).length, 1);
  assert.deepEqual(songsForSelection(catalog, kind, []), []);
  assert.deepEqual(songsForSelection(catalog, kind, [shows[0]]), []);
}
console.log("PASS: only selected titles, multiple songs, deselected titles and missing tracks");

const keys = new Set();
for (const s of songs) {
  const k = (s.title + "|" + s.artist).normalize("NFKC").toLowerCase().replace(/\s/g, "");
  assert.ok(!keys.has(k), s.title);
  keys.add(k);
  assert.ok(shows[s.show - 1]?.id === s.show && s.title && s.artist);
}
assert.equal(new Set(songs.map(s => s.id)).size, songs.length);
const destinations = new Set();
const cids = new Set();
for (const [id, video] of Object.entries(videos)) {
  assert.ok(songs.some(song => song.id === id), "Unlisted song " + id);
  const url = bilibiliUrl(video);
  assert.ok(url && url === "https://www.bilibili.com/video/" + video.bvid + "/?p=" + video.page, id);
  assert.ok(!destinations.has(url), "Repeated video " + id);
  assert.ok(Number.isSafeInteger(video.cid) && video.cid > 0 && !cids.has(video.cid), id);
  destinations.add(url);
  cids.add(video.cid);
}
assert.equal(bilibiliUrl(), undefined);
assert.equal(bilibiliUrl({...videos.op010, page: 0}), undefined);
assert.equal(bilibiliUrl({...videos.op010, bvid: "https://example.org/"}), undefined);
assert.equal(bilibiliUrl(videos.op020), "https://www.bilibili.com/video/BV1tmc5z6Eoq/?p=70");
assert.equal(bilibiliUrl(videos.ed023), "https://www.bilibili.com/video/BV1tmc5z6Eoq/?p=69");
assert.deepEqual(["op172","op173","op174"].map(id => videos[id].page), [11,12,13]);
assert.deepEqual(["op260","ed300"].map(id => videos[id].page), [20,21]);
assert.ok(songs.filter(s => s.show === 220 && s.id.startsWith("ed")).length === 1);
assert.ok(!songs.some(s => s.id === "ed264"));
console.log("PASS: distinct Bilibili pages, missing links, reversed OP/ED order and multi-opening seasons");
const tables = { opvotes: [], edvotes: [] };
const db = {
  query(table, { where, limit, offset = 0 }) {
    const rows = tables[table].filter(r => !where || where.voter === r.voter);
    return { list: rows.slice(offset, offset + Math.min(limit, 2)), total: rows.length };
  },
  insert(table, row) { tables[table].push({ ...row, id: randomUUID() }); },
  update(table, key, row) { Object.assign(tables[table].find(r => r.id === key), row); },
};
async function call(input, status = 200, method = "POST") {
  const res = await main(input, { db, request: { method } });
  assert.equal(res.status, status);
  assert.match(res.headers.get("Cache-Control"), /no-store/);
  return res.json();
}
const voter = randomUUID();
const chart = kind => call({ kind, action: "chart" });
const save = (kind, picks, who = voter, status = 200) =>
  call({ kind, action: "save", picks, voter: who }, status);
const op = songs.filter(s => s.id.startsWith("op")).map(s => s.id);
const ed = songs.filter(s => s.id.startsWith("ed")).map(s => s.id);
await call(null, 400);
await call({ kind: "op", action: "chart" }, 405, "GET");
await call({ kind: "ballots", action: "chart" }, 400);
for (const picks of [null, {}, [op[0], op[0]], ["op999999"], [ed[0]], op.slice(0,11)]) {
  await save("op", picks, voter, 400);
}
await save("ed", [op[0]], voter, 400);
await save("op", [op[0]], "bad voter", 400);
assert.deepEqual(await chart("op"), []);
assert.deepEqual(await chart("ed"), []);
await save("op", [op[0]]);
await save("op", [op[0]]);
await save("ed", [ed[0]]);
assert.notEqual(tables.opvotes[0].voter, tables.edvotes[0].voter);
assert.equal(tables.opvotes.length, 1);
assert.deepEqual(await chart("op"), [{ id: op[0], n: 1 }]);
await save("op", [op[1]]);
assert.deepEqual(await chart("op"), [{ id: op[1], n: 1 }]);
await save("op", []);
assert.deepEqual(await chart("op"), []);
assert.deepEqual(await chart("ed"), [{ id: ed[0], n: 1 }]);
for (const [kind, ids] of [["op", op], ["ed", ed]]) {
  await save(kind, ids.slice(0,10));
  await save(kind, ids.slice(5,15), randomUUID());
  await save(kind, [ids[12]], randomUUID());
  const rows = tables[kind + "votes"];
  rows.push({ ...rows[0], id: randomUUID() });
  assert.deepEqual(await chart(kind), [
    ...[...ids.slice(5,10),ids[12]].map(id => ({ id, n: 2 })),
    ...ids.slice(0,4).map(id => ({ id, n: 1 })),
  ]);
}
const rank = (kind, tiers, status = 200) => call({ action: "rank", kind, voter, tiers }, status);
for (const bad of [[], null, { [ed[1]]: 0 }, { [op[0]]: -1 }, { [op[0]]: 5 }, { [op[0]]: 1.5 }]) await rank("op", bad, 400);
const other = await chart("ed");
const grades = Object.fromEntries(op.slice(0, 30).map((id, i) => [id, i % 5]));
await rank("op", grades);
assert.deepEqual(JSON.parse(tables.opvotes[0].picks), grades);
assert.deepEqual(await chart("ed"), other);
const before = await chart("op");
assert.deepEqual(await rank("op", grades), before);
await rank("op", { [op[0]]: 4 });
assert.ok(!(await chart("op")).some(row => row.id === op[0]));
await rank("op", grades);
console.log("PASS: five tiers, only top tier counts, unlimited candidates, updates and isolation");
for (const picks of [["ed264","ed263"], ["ed264"], {ed263: 2, ed264: 0}]) {
  tables.edvotes.push({voter: randomUUID(), picks: JSON.stringify(picks)});
}
assert.deepEqual((await chart("ed"))[0], {id: "ed263", n: 3});
assert.ok(!(await chart("ed")).some(row => row.id === "ed264"));
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("drizzle/0001_song_ballots.sql","utf8"));
for (const [table, rows] of Object.entries(tables)) {
  for (const { voter, picks } of rows) {
    sql.prepare("INSERT OR IGNORE INTO " + table + " VALUES (?,?)").run(voter, picks);
  }
  const counts = sql.prepare(songTotalsSQL(table)).all();
  const kind = table.slice(0,2);
  assert.deepEqual(songTop(kind, new Map(counts.map(r => [r.id,r.n]))), await chart(kind));
}
console.log("PASS: OP / ED isolation, mixed IDs rejected, edits and withdrawals, stable top 10, paging and SQLite");
