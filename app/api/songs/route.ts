import { env } from "cloudflare:workers";
import { songTop, songVoter, validSongRequest } from "./core";

export async function POST(req: Request) {
  const db = env.DB;
  if (!db) return Response.json(null, { status: 503 });
  const input: unknown = await req.json().catch(() => null);
  if (!validSongRequest(input)) return Response.json(null, { status: 400 });
  const table = input.kind === "op" ? "opvotes" : "edvotes";
  if (input.action !== "chart") {
    const voter = await songVoter(input.kind, input.voter);
    await db.prepare("INSERT INTO " + table + " (voter,picks) VALUES (?,?) " +
      "ON CONFLICT(voter) DO UPDATE SET picks=excluded.picks")
      .bind(voter, JSON.stringify(input.action === "rank" ? input.tiers : input.picks)).run();
  }
  const rows = await db.prepare("SELECT CASE WHEN j.type = 'text' THEN j.value ELSE j.key END id, count(*) n FROM " + table +
    " v, json_each(v.picks) j WHERE j.type = 'text' OR j.value = 0 GROUP BY 1").all<{ id: string; n: number }>();
  const counts = new Map(rows.results.map(r => [r.id, r.n]));
  return Response.json(songTop(input.kind, counts), { headers: { "Cache-Control": "private, no-store" } });
}
