export type Show = {
  id: number;
  m: number; // First month of the broadcast or release quarter.
  t: string;
  p: string;
  g: string;
  kind?: string;
  date?: string;
  aliases?: string[];
  ticket?: boolean; // The publisher permits display but does not offer CORS for canvas.
};

export const formats = ["全部", "番剧", "剧场版", "OVA"];

export function songsForSelection<T extends { id: string; show: { id: number } }>(
  catalog: T[], kind: "op" | "ed", selected: { id: number }[],
) {
  const shows = new Set(selected.map(a => a.id));
  return catalog.filter(song => song.id.startsWith(kind) && shows.has(song.show.id));
}

export function releaseDate(date: string) {
  const [, month, day] = date.split("-");
  return Number(month) + "月" + Number(day) + "日";
}

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
}

export function indexCatalog(list: Show[]) {
  return list.map(a => ({
    a,
    format: a.kind || "番剧",
    title: normalize(a.t),
    tags: [a.kind || "番剧", ...a.g.split("/")].map(normalize),
    aliases: (a.aliases || []).map(name => ({ name, key: normalize(name) })),
  }));
}

// Search the whole year, but keep the selected-only view scoped to the board.
export function findShows(
  index: ReturnType<typeof indexCatalog>, query: string, month: number,
  selection?: Record<number, number>,
) {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  return index.flatMap(({ a, format, title, tags, aliases }) => {
    if (selection ? !(a.id in selection) : !query.trim() && a.m !== month) return [];
    let alias = "";
    for (const word of words) {
      if (title.includes(word) || tags.some(tag => tag.includes(word))) continue;
      const match = aliases.find(item => item.key.includes(word));
      if (!match) return [];
      alias = match.name;
    }
    return [{ a, format, alias }];
  });
}

export type VideoSource = { bvid: string; page: number; cid: number; version?: string };

export function bilibiliUrl(source?: VideoSource) {
  if (!source || !/^BV[a-zA-Z0-9]{10}$/.test(source.bvid) ||
      !Number.isSafeInteger(source.page) || source.page < 1) return;
  return "https://www.bilibili.com/video/" + source.bvid + "/?p=" + source.page;
}
