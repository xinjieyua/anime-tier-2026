import type { TalizenFuncContext } from "talizen/func-runtime";
import { songTop, songVoter, validSongRequest } from "../app/api/songs/core.ts";

function reply(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
  });
}

export async function main(input: unknown, ctx: TalizenFuncContext) {
  if (ctx.request.method !== "POST") return reply(null, 405);
  if (!validSongRequest(input)) return reply(null, 400);
  const table = input.kind === "op" ? "opvotes" : "edvotes";
  const order_by = "sort asc, id asc";
  if (input.action !== "chart") {
    const voter = await songVoter(input.kind, input.voter);
    const picks = JSON.stringify(input.action === "rank" ? input.tiers : input.picks);
    const existing = ctx.db.query(table, { where: { voter }, order_by, limit: 1 }).list[0];
    if (!existing && picks !== "[]") ctx.db.insert(table, { voter, picks });
    else if (existing && existing.picks !== picks) ctx.db.update(table, existing.id, { picks });
  }
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  for (let offset = 0; ; ) {
    const page = ctx.db.query(table, { order_by, offset, limit: 500 });
    for (const row of page.list as { voter: string; picks: string }[]) {
      if (seen.has(row.voter)) continue;
      seen.add(row.voter);
      const votes = JSON.parse(row.picks);
      const best: string[] = Array.isArray(votes) ? votes : Object.keys(votes).filter(id => votes[id] === 0);
      for (const id of new Set(best.map(id => id === "ed264" ? "ed263" : id))) counts.set(id, (counts.get(id) || 0) + 1);
    }
    offset += page.list.length;
    if (!page.list.length || offset >= page.total) break;
  }
  return reply(songTop(input.kind, counts));
}
