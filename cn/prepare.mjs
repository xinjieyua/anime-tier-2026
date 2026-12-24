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
  .replace("const titleCount = anime.length;", "const titleCount = " + data.length + ";");
assert.ok(data.every((a, i) => a.id === i + 1));
assert.ok(!vote.includes("anime.json") && vote.includes("const titleCount = " + data.length + ";"));
const page = read("app/page.tsx")
  .replace('"use client";', "")
  .replace('from "./anime.json"', 'from "../lib/anime"')
  .replace('from "./catalog"', 'from "../lib/catalog"')
  .replace('from "./poster"', 'from "../lib/poster"')
  .replace('"/api/vote"', '"/func/vote"');
assert.ok(page.includes('"/func/vote"') && !page.includes('"/api/vote"'));
put("lib/anime.ts", "export default " + JSON.stringify(data) + ";\n");
put("lib/catalog.ts", read("app/catalog.ts"));
put("lib/poster.ts", read("app/poster.ts"));
put("lib/homeQr.ts", read("app/homeQr.ts"));
put("pages/Index.tsx", page);
put("index.css", read("app/globals.css") + "\n" + read("cn/footer.css"));
put("public/favicon.svg", read("public/favicon.svg"));
put("backend/func/vote.ts", vote);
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
