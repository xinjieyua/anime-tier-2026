import { songTotalsSQL } from "./sql";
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
  const rows = await db.prepare(songTotalsSQL(table)).all<{ id: string; n: number }>();
  const counts = new Map(rows.results.map(r => [r.id, r.n]));
  return Response.json(songTop(input.kind, counts), { headers: { "Cache-Control": "private, no-store" } });
}
