import { env } from "cloudflare:workers";
import anime from "../../anime.json";
import { matchSql, statsSql } from "./queries";
import { annualTop } from "./top20";

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: Request) {
  const db = env.DB;
  if (!db) return json(null, 503);
  const key = (env as { ADMIN_KEY?: string }).ADMIN_KEY;
  if (req.headers.has("Authorization")) {
    if (!key || req.headers.get("Authorization") !== "Bearer " + key)
      return json(null, 403);
    return json((await db.prepare(statsSql).all()).results);
  }
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return json(null, 415);
  const input = (await req.json().catch(() => null)) as {
    action?: string;
    voter: string;
    ratings: Record<string, number>;
  } | null;
  if (input?.action === "top20") {
    const { results } = await db.prepare(statsSql).all<{ id: string; tier: number; n: number }>();
    return json(annualTop(anime.length, results));
  }
  if (
    !input ||
    typeof input.voter !== "string" ||
    !/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/.test(
      input.voter,
    ) ||
    !input.ratings ||
    typeof input.ratings !== "object" ||
    Array.isArray(input.ratings)
  )
    return json(null, 400);
  const entries = Object.entries(input.ratings);
  if (
    !entries.length ||
    entries.some(
      ([id, tier]) =>
        !anime.some((a) => String(a.id) === id) ||
        ![0, 1, 2, 3, 4].includes(tier),
    )
  )
    return json(null, 400);
  const voter = Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(input.voter),
      ),
    ),
  ).join("-");
  const ratings = JSON.stringify(input.ratings);
  const [, result] = await db.batch([
    db
      .prepare(
        "INSERT INTO ballots(voter,ratings) VALUES (?,?) ON CONFLICT(voter) DO UPDATE SET ratings=excluded.ratings",
      )
      .bind(voter, ratings),
    db.prepare(matchSql).bind(ratings, voter),
  ]);
  return json({ matches: (result.results[0] as { n: number }).n });
}
