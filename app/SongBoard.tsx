"use client";
import { useEffect, useState } from "react";
import { Check, ArrowRight, ExternalLink, RefreshCw, Search, Share2, Trophy, X } from "lucide-react";
import { Brand, browserId, Cover, SongLinks } from "./common";
import { songsForSelection, type Show } from "./catalog";
import anime from "./anime.json";
import songs from "./songs.json";

type Kind = "op" | "ed";
type Rank = { id: string; n: number };
const shows: Show[] = anime;
const normalize = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\s/g, "");
const catalog = songs.map(song => {
  const show = shows[song.show - 1];
  return { ...song, show, key: normalize([song.title, song.artist, show.t, ...(show.aliases || [])].join("|")) };
});
const byId = new Map(catalog.map(song => [song.id, song]));
type Song = typeof catalog[number];

function Label({ song }: { song: Song }) {
  return (
    <>
      <Cover a={song.show} />
      <span className="rank-info">
        <strong>{song.title}</strong>
        <span className="singer">{song.artist}</span>
        <small>{song.show.t}</small>
      </span>
    </>
  );
}

function Vinyl() {
  return (
    <svg className="cup" viewBox="0 0 232 150" aria-hidden="true" fill="#23232b">
      <g stroke="#23232b" strokeWidth="4" strokeLinejoin="round">
        <g transform="rotate(-10 102 75)">
          <rect x="34" y="19" width="112" height="116" rx="9"/>
          <rect x="28" y="12" width="112" height="116" rx="9" fill="var(--sleeve)" />
          <path d="m27 86 38-37 36 36 38-37v80H36q-8 0-8-8z" fill="#fff5dc"/>
          <path d="M46 29h38m-38 9h23" strokeLinecap="round"/>
        </g>
        <circle cx="143" cy="78" r="59"/>
        {[37,44,51].map(r => <circle key={r} cx="143" cy="78" r={r} stroke="#575863" strokeWidth="2" fill="none" />)}
        <circle cx="143" cy="78" r="29" fill="var(--sleeve)" />
        <circle cx="143" cy="78" r="6" fill="#fff5dc" />
        <path d="m201 5 5 13 13 5-13 5-5 13-5-13-13-5 13-5zM60 73l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" fill="#ffda53"/>
      </g>
    </svg>
  );
}

async function requestSongs(kind: Kind, vote?: { voter: string; picks: string[] }, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, 16000);
  try {
    const res = await fetch("/api/songs", {
      method: "POST", cache: "no-store", signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(vote ? { kind, action: "save", ...vote } : { kind, action: "chart" }),
    });
    if (!res.ok) throw Error();
    const next: Rank[] = await res.json();
    if (!Array.isArray(next) || next.length > 10 ||
        !next.every(row => row.id.startsWith(kind) && byId.has(row.id) && Number.isSafeInteger(row.n) && row.n > 0)) throw Error();
    return next;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

function readBallot(key: string, kind: Kind, fallback: string[]) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(value) && value.length <= 10 && new Set(value).size === value.length &&
        value.every(id => typeof id === "string" && id.startsWith(kind) && byId.has(id))) return value as string[];
  } catch {}
  return fallback;
}

export function SongBallot({ kind, selected, back, busy, wait, say }: {
  kind: Kind; selected: Show[]; back: () => void; busy: boolean;
  wait: (pending: boolean) => void; say: (message: string) => void;
}) {
  const code = kind.toUpperCase();
  const label = kind === "op" ? "片头曲" : "片尾曲";
  const store = "fan26." + kind;
  const eligible = songsForSelection(catalog, kind, selected);
  const allowed = new Set(eligible.map(song => song.id));
  const [saved, setSaved] = useState(() => readBallot(store + ".saved", kind, []));
  const [picks, choose] = useState(() =>
    readBallot(store + ".draft", kind, saved).filter(id => allowed.has(id)));
  const [query, search] = useState("");
  const [only, filter] = useState(false);
  const words = query.trim().split(/\s+/).map(normalize);
  const results = eligible.filter(song => (!only || picks.includes(song.id)) &&
    words.every(word => song.key.includes(word)));
  const dropped = saved.filter(id => !allowed.has(id)).length;
  const dirty = saved.length !== picks.length || picks.some(id => !saved.includes(id));

  function toggle(id: string) {
    if (busy || !allowed.has(id)) return;
    const next = picks.includes(id) ? picks.filter(s => s !== id) : [...picks, id];
    if (next.length > 10) { say("最多选 10 首，请先取消一首。"); return; }
    say("");
    choose(next);
    if (!next.length) filter(false);
    try { localStorage.setItem(store + ".draft", JSON.stringify(next)); } catch {}
  }
  async function submit() {
    if (busy || !dirty || picks.some(id => !allowed.has(id))) return;
    wait(true);
    say("");
    try {
      const voter = (localStorage[store + ".voter"] ||= browserId());
      await requestSongs(kind, { voter, picks });
      setSaved(picks);
      try {
        localStorage.setItem(store + ".saved", JSON.stringify(picks));
        localStorage.setItem(store + ".draft", JSON.stringify(picks));
      } catch {}
      say(picks.length ? code + " 已投票 · " + picks.length + " 首" : code + " 已撤票");
      filter(false);
      search("");
      window.scrollTo(0, 0);
    } catch {
      say("未能确认投票，请重试。重复提交不叠加。");
    } finally {
      wait(false);
    }
  }
  return (
    <section className={"music candidates " + kind + "-board"}>
      <div className="ranking-head">
        <h3>我的年度{label} <small>{eligible.length} 首候选</small></h3>
        <a href={"/" + kind}>看总榜 <ArrowRight size={15} /></a>
      </div>
      {dropped > 0 && <p className="song-empty">之前投的 {dropped} 首歌已不在选番范围内。确认提交后才会撤掉这些票。</p>}
      {eligible.length ? (
        <>
          <p>来自你选的 {selected.length} 部动画。最多选 10 首，每首 1 票。</p>
          {eligible.length > 10 && (
            <label>
              <Search size={17} />
              <input value={query} placeholder="在候选中搜索曲名、歌手或动画"
                onChange={e => { search(e.target.value); filter(false); }} />
              {query && <button aria-label="清除搜索" onClick={() => search("")}><X size={16} /></button>}
            </label>
          )}
          {!results.length && <p>已选动画中没找到匹配的歌曲。</p>}
          <div className="song-grid">
            {results.map(song => (
              <div className="song" key={song.id}>
                <button aria-pressed={picks.includes(song.id)} disabled={busy} onClick={() => toggle(song.id)}>
                  <Label song={song} />
                  <i>{picks.includes(song.id) && <Check size={15} strokeWidth={4} />}</i>
                </button>
                <a href={"https://search.bilibili.com/all?keyword=" + encodeURIComponent(song.show.t + " " + code + " " + song.title)}
                  target="_blank" rel="noopener noreferrer" aria-label={"去 B 站搜索 " + song.title}>B站 <ExternalLink size={12} /></a>
              </div>
            ))}
          </div>
        </>
      ) : <p className="song-empty">你选的动画暂未收录{label}，可以返回选番或切换榜单。</p>}
      <footer><div>
        <button disabled={busy} onClick={back}>← 返回选番</button>
        <button className="next" disabled={!picks.length} aria-pressed={only}
          onClick={() => { filter(!only); search(""); window.scrollTo(0, 0); }}>
          {only ? "全部候选" : "已选 " + picks.length + "/10"}
        </button>
        <button className="primary" disabled={busy || !dirty} onClick={submit}>
          {busy ? "提交中…" : !dirty && saved.length ? "已投票" : !picks.length && saved.length ? "确认撤票" : saved.length ? "更新投票" : "提交投票"}
        </button>
      </div></footer>
    </section>
  );
}

export default function SongBoard({ kind }: { kind: Kind }) {
  const code = kind.toUpperCase();
  const label = kind === "op" ? "片头曲" : "片尾曲";
  const [entries, setEntries] = useState<Rank[]>();
  const [message, say] = useState("");
  const [failed, fail] = useState(false);
  const [loading, load] = useState(true);
  const [attempt, refresh] = useState(0);

  useEffect(() => {
    document.title = "2026 最佳" + label + " · " + code + " TOP 10 · 番top20";
    const controller = new AbortController();
    fail(false);
    load(true);
    requestSongs(kind, undefined, controller.signal)
      .then(rows => { if (!controller.signal.aborted) setEntries(rows); })
      .catch(() => { if (!controller.signal.aborted) fail(true); })
      .finally(() => { if (!controller.signal.aborted) load(false); });
    return () => controller.abort();
  }, [kind, code, label, attempt]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => say(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);

  async function share() {
    const url = location.origin + "/" + kind;
    try { await navigator.clipboard.writeText(url); say("已复制 " + code + " 榜链接"); }
    catch { prompt("复制 " + code + " 榜链接", url); }
  }
  return (
    <>
      <header><div>
        <Brand />
        <a className="board-link" href="/top20"><Trophy size={16} />年度夯榜</a>
        <button className="share" onClick={share}><Share2 size={16} />分享{code}榜</button>
      </div></header>
      <main className={"leaderboard music " + kind + "-board"}>
        <section className="hero">
          <div>
            <div className="kicker">★　2026 最佳{label}</div>
            <h1>{code}<span>TOP 10</span></h1>
            <p>每人可选 1–10 首，每首计 1 票。</p>
          </div>
          <Vinyl />
        </section>
        <SongLinks current={kind} />
        <div className="ranking-head">
          <h3>年度{label}榜</h3>
          <button disabled={loading} onClick={() => refresh(n => n + 1)}><RefreshCw size={15} />{loading ? "更新中" : "刷新榜单"}</button>
        </div>
        {failed && <p role="alert">榜单更新失败，请点刷新榜单重试。</p>}
        {entries?.length === 0 && <p className="song-empty">还没有人投票，来选出你最喜欢的{label}吧！</p>}
        {!!entries?.length && (
          <>
            <ol className="standings" aria-label={code + " TOP 10"}>
              {entries.map(({ id, n }, i) => (
                <li key={id}>
                  <span className="position">{String(i + 1).padStart(2, "0")}</span>
                  <Label song={byId.get(id)!} />
                  <div className="votes"><strong>{n}</strong><span>票</span></div>
                </li>
              ))}
            </ol>
            <p className="ranking-note">按票数降序排列，同票按曲目编号排序。</p>
          </>
        )}
        <div className="song-vote-link">
          <a className="primary" href={"/#" + kind}>从已选动画投{code} <ArrowRight size={18} /></a>
        </div>
        <p className="source">曲目信息参考 <a href="https://oto-atlas.com/ja/anime/seasons/2026-winter/">オトアトラス</a>、<a href="https://anime-song-info.com/">アニしま</a> 和作品官网。OP 和 ED 分开计票，重复提交仅更新本榜。</p>
      </main>
      {message && <button className="toast" role="status" onClick={() => say("")}>{message}</button>}
    </>
  );
}
