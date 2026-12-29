import songs from "../../songs.json" with { type: "json" };

const songIds = new Set(songs.map(song => song.id));
// Keep accepting old clients' grades for the abbreviated title of ed263.
const acceptedIds = new Set([...songIds, "ed264"]);
type Ballot = { kind: "op" | "ed"; action: "save"; voter: string; picks: string[] };
type Ranking = { kind: "op" | "ed"; action: "rank"; voter: string; tiers: Record<string, number> };
type Chart = { kind: "op" | "ed"; action: "chart" };

export function validSongRequest(input: unknown): input is Ballot | Ranking | Chart {
  if (!input || typeof input !== "object") return false;
  const { kind, action, voter, picks } = input as Partial<Omit<Ballot, "action">> & { action?: string };
  if (kind !== "op" && kind !== "ed") return false;
  if (action === "chart") return true;
  if (typeof voter !== "string" || !
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(voter)) return false;
  if (action === "rank") {
    const { tiers } = input as Ranking;
    return !!tiers && typeof tiers === "object" && !Array.isArray(tiers) &&
      Object.entries(tiers).every(([id, tier]) => id.startsWith(kind) && acceptedIds.has(id) && Number.isInteger(tier) && tier >= 0 && tier < 5);
  }
  return action === "save" &&
    Array.isArray(picks) && picks.length <= 10 && new Set(picks).size === picks.length &&
    picks.every(id => typeof id === "string" && id.startsWith(kind) && acceptedIds.has(id));
}

export async function songVoter(kind: string, voter: string) {
  const bytes = new Uint8Array((kind + ":" + voter).split("").map(c => c.charCodeAt(0)));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).join("-");
}

export function songTop(kind: string, counts: Map<string, number>) {
  return Array.from(counts, ([id, n]) => ({ id, n }))
    .filter(row => row.id.startsWith(kind) && songIds.has(row.id) && row.n > 0)
    .sort((a, b) => b.n - a.n || Number(a.id.slice(2)) - Number(b.id.slice(2)))
    .slice(0, 10);
}
