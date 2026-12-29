// Run from the repo root after pulling the Creght workspace into work/china.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const cwd = "work/china";
assert.ok(existsSync(cwd + "/.creght/state.json"), "Pull the Creght workspace first");
const read = path => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const put = (name, content) => writeFileSync(cwd + "/" + name, content);
for (const dir of ["pages", "lib", "backend/func", "public"]) {
  mkdirSync(cwd + "/" + dir, { recursive: true });
}

const data = JSON.parse(read("app/anime.json"));
// Cloud functions run independently of the front-end module tree.
const vote = read("cn/vote.ts")
  .replace('import anime from "../app/anime.json" with { type: "json" };', "")
  .replace('import { annualTop } from "../app/api/vote/top20.ts";',
    read("app/api/vote/top20.ts").replace("export function", "function"))
  .replace("const titleCount = anime.length;", "const titleCount = " + data.length + ";");
assert.ok(data.every((a, i) => a.id === i + 1));
assert.ok(!vote.includes("anime.") && vote.includes("function annualTop("));
const page = path => read(path)
  .replace('"use client";', "")
  .replace(/from "\.\.?\/anime.json"/, 'from "../lib/anime"')
  .replace(/from "\.\.?\/(catalog|common|SongBoard|VideoLink)"/g, 'from "../lib/$1"')
  .replace('from "./poster"', 'from "../lib/poster"')
  .replace('"/api/vote"', '"/func/vote"');
for (const [name, path] of [["Index", "app/page.tsx"], ["Top20", "app/top20/page.tsx"]]) {
  const source = page(path);
  assert.ok(source.includes('"/func/vote"') && !source.includes('"/api/vote"'));
  put("pages/" + name + ".tsx", source);
}
put("lib/anime.ts", "export default " + JSON.stringify(data) + ";\n");
put("lib/catalog.ts", read("app/catalog.ts"));
put("lib/common.tsx", read("app/common.tsx"));
put("lib/poster.ts", read("app/poster.ts"));
put("lib/homeQr.ts", read("app/homeQr.ts"));
put("index.css", read("app/globals.css") + "\n" + read("cn/footer.css"));
put("public/favicon.svg", read("public/favicon.svg"));
put("backend/func/vote.ts", vote);
const songs = JSON.parse(read("app/songs.json"));
const ids = songs.map(song => song.id);
assert.equal(new Set(ids).size, ids.length);
assert.ok(songs.every(song => /^(op|ed)\d+$/.test(song.id) && data[song.show - 1]));
const core = read("app/api/songs/core.ts")
  .replace('import songs from "../../songs.json" with { type: "json" };', "")
  .replace('songs.map(song => song.id)', JSON.stringify(ids))
  .replaceAll('export ', '');
const songFunc = read("cn/songs.ts")
  .replace('import { songTop, songVoter, validSongRequest } from "../app/api/songs/core.ts";', core);
assert.ok(songFunc.includes('function songTop(') && !songFunc.includes('songs.json'));
put("backend/func/songs.ts", songFunc);
put("lib/songs.ts", "export default " + JSON.stringify(songs) + ";\n");
put("lib/song-videos.ts", "export default " + read("app/song-videos.json") + ";\n");
put("lib/VideoLink.tsx", read("app/VideoLink.tsx").replace('"use client";', "")
  .replace('from "./songs.json"', 'from "./songs"').replace('from "./song-videos.json"', 'from "./song-videos"'));
put("lib/SongBoard.tsx", read("app/SongBoard.tsx").replace('"use client";', "")
  .replace('from "./anime.json"', 'from "./anime"').replace('from "./songs.json"', 'from "./songs"')
  .replace('"/api/songs"', '"/func/songs"'));
for (const name of ["Op", "Ed"]) {
  put("pages/" + name + ".tsx", read("app/" + name.toLowerCase() + "/page.tsx")
    .replace('from "../SongBoard"', 'from "../lib/SongBoard"'));
}
put("talizen.config.ts", `export default {
  metadata: {
    title: "番top20 · 2026 年度动画从夯到拉",
    description: "选出今年看过的动画，排出你的年度榜单，看看有多少人和你五档都撞番。",
    icons: { icon: "/favicon.svg" },
  },
  html: { lang: "zh-CN" },
  viewport: { width: "device-width", initialScale: 1, viewportFit: "cover" },
};
`);
