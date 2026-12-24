import type { TalizenFuncContext } from "talizen/func-runtime";
import anime from "../app/anime.json" with { type: "json" };
import { annualTop } from "../app/api/vote/top20.ts";

const titleCount = anime.length;
type Board = Record<string, number>;
type Ballot = { voter: string; ratings: string; id: string };
type Vote = { voter: string; ratings: Board; action?: string };

function valid(input: Vote) {
  if (!input || typeof input.voter !== "string" ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(input.voter) ||
      !input.ratings || typeof input.ratings !== "object" || Array.isArray(input.ratings)) return false;
  const ids = Object.keys(input.ratings);
  return ids.length > 0 && ids.length <= titleCount && ids.every(id =>
    /^[1-9][0-9]{0,2}$/.test(id) && Number(id) <= titleCount &&
    [0, 1, 2, 3, 4].includes(input.ratings[id]));
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" }
  });
}

// Creght JSON tables do not enforce uniqueness. Keep the first row for
// concurrent first-time submissions, both for updates and for counting.
function eachBallot(ctx: TalizenFuncContext, visit: (voter: string, ratings: Board) => void) {
  const seen = new Set<string>();
  let offset = 0;
  for (;;) {
    const page = ctx.db.query("ballots", { order_by: "sort asc, id asc", offset, limit: 250 });
    for (const record of page.list as Ballot[]) {
      if (seen.has(record.voter)) continue;
      seen.add(record.voter);
      visit(record.voter, JSON.parse(record.ratings));
    }
    offset += page.list.length;
    if (!page.list.length || offset >= page.total) break;
  }
}

function stats(ctx: TalizenFuncContext) {
  const totals: Record<string, number[]> = {};
  eachBallot(ctx, (_, board) => {
    for (const id of Object.keys(board)) {
      if (!totals[id]) totals[id] = [0, 0, 0, 0, 0];
      totals[id][board[id]]++;
    }
  });
  const rows = [];
  for (const id of Object.keys(totals)) {
    for (let tier = 0; tier < 5; tier++) {
      const n = totals[id][tier];
      if (n) rows.push({ id, tier, n });
    }
  }
  return rows;
}

export async function main(input: Vote, ctx: TalizenFuncContext) {
  if (ctx.request.method !== "POST") return json(null, 405);
  const auth = ctx.request.headers.get("Authorization");
  if (auth !== null && auth !== undefined && auth !== "") {
    if (!process.env.ADMIN_KEY || auth !== "Bearer " + process.env.ADMIN_KEY) return json(null, 403);
    return json(stats(ctx));
  }
  if (input?.action === "top20") return json(annualTop(titleCount, stats(ctx)));
  if (!valid(input)) return json(null, 400);
  const bytes = new Uint8Array(input.voter.split("").map(c => c.charCodeAt(0)));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const voter = Array.from(new Uint8Array(digest)).join("-");
  const ratings = JSON.stringify(input.ratings);
  const previous = ctx.db.query("ballots", {
    where: { voter }, order_by: "sort asc, id asc", limit: 1
  }).list[0];
  if (!previous) ctx.db.insert("ballots", { voter, ratings });
  else if (previous.ratings !== ratings) ctx.db.update("ballots", previous.id, { ratings });

  let matches = 0;
  if (new Set(Object.values(input.ratings)).size === 5) {
    eachBallot(ctx, (other, board) => {
      if (other === voter) return;
      let common = 0;
      for (const id of Object.keys(board)) {
        if (board[id] === input.ratings[id]) common |= 1 << board[id];
        if (common === 31) {
          matches++;
          break;
        }
      }
    });
  }
  return json({ matches });
}
