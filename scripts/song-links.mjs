// Run with Node 24 from the project root after updating the catalog.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import shows from "../app/anime.json" with { type: "json" };
import songs from "../app/songs.json" with { type: "json" };
import videos from "../app/song-videos.json" with { type: "json" };
import { bilibiliUrl } from "../app/catalog.ts";

const text = value => value.replaceAll("|", "\\|").replaceAll("<", "&lt;");
const metadata = process.argv.find(arg => arg.startsWith("--metadata="))?.slice(11);
const checked = new Map();
const lines = ["# 2026 年动画 OP、ED 视频索引", ""];
const missing = songs.filter(s => !videos[s.id]);
const count = kind => songs.filter(s => videos[s.id] && s.id.startsWith(kind)).length;
lines.push("共 " + songs.length + " 首，已匹配 " + count("op") + " 首 OP 和 " + count("ed") + " 首 ED。下方按动画开播季度列出，点击链接打开 B 站原投稿的对应分 P。", "",
  "[1月](#1月) · [4月](#4月) · [7月](#7月) · [10月](#10月) · [待补充](#待补充)", "",
  "分 P 顺序由投稿者维护，部分链接为同曲其他版本。本站不保存音视频。", "");
for (const month of [1,4,7,10,0]) {
  lines.push("## " + (month ? month + "月" : "待补充"), "",
    "| 编号 | 动画 | 曲名 | 演唱 | B 站 |", "|---|---|---|---|---|");
  for (const song of month ? songs : missing) {
    const show = shows[song.show - 1];
    if (month && show.m !== month) continue;
    const v = videos[song.id];
    let link = "待补充";
    if (v) {
      const url = bilibiliUrl(v);
      assert.ok(url, song.id);
      if (metadata) {
        // Optional local snapshots of the public video metadata. No media requests.
        if (!checked.has(v.bvid)) {
          const {data} = JSON.parse(readFileSync(metadata + "/" + v.bvid + ".json", "utf8"));
          assert.equal(data.bvid, v.bvid);
          assert.equal(data.state, 0);
          checked.set(v.bvid, data.pages);
        }
        const part = checked.get(v.bvid).find(p => p.page === v.page);
        assert.equal(part?.cid, v.cid, song.id + " — check part order");
      }
      link = "[" + (v.version || "视频") + " P" + v.page + "](" + url + ")";
    }
    lines.push("| " + [song.id.toUpperCase(), show.t, song.title, song.artist, link].map(text).join(" | ") + " |");
  }
  lines.push("");
}
const output = lines.join("\n");
if (process.argv.includes("--check")) assert.ok(readFileSync("SONG-LINKS.md", "utf8").replaceAll("\r\n", "\n") === output, "Regenerate SONG-LINKS.md");
else writeFileSync("SONG-LINKS.md", output);
console.log({op: count("op"), ed: count("ed"), missing: missing.length, checkedVideos: checked.size});
