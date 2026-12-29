"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronUp, ExternalLink, RefreshCw, Search, Share2, Trophy, X } from "lucide-react";
import { Brand, browserId, Cover, SongLinks } from "./common";
import type { Show } from "./catalog";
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

export default function SongBoard({ kind }: { kind: Kind }) {
  const code = kind.toUpperCase();
  const label = kind === "op" ? "片头曲" : "片尾曲";
  const store = "fan26." + kind;
  const valid = (id: string) => typeof id === "string" && id.startsWith(kind) && byId.has(id);
  const [entries, setEntries] = useState<Rank[]>();
  const [picks, choose] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [query, search] = useState("");
  const [only, filter] = useState(false);
  const [month, season] = useState(0);
  const [message, say] = useState("");
  const [failed, fail] = useState(false);
  const [busy, wait] = useState(false);
  const [loading, load] = useState(true);
  const candidates = useRef<HTMLElement>(null);
  const request = useRef<AbortController | null>(null);
  const words = query.trim().split(/\s+/).map(normalize);
  const results = catalog.filter(song => song.id.startsWith(kind) &&
    (!only || picks.includes(song.id)) && (!month || song.show.m === month) &&
    words.every(word => song.key.includes(word)));
  const dirty = saved.length !== picks.length || picks.some(id => !saved.includes(id));

  async function update(save: boolean) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 16000);
    if (save) wait(true);
    load(true);
    fail(false);
    try {
      const body = save ? { kind, action: "save", picks, voter: (localStorage[store + ".voter"] ||= browserId()) }
        : { kind, action: "chart" };
      const res = await fetch("/api/songs", {
        method: "POST", cache: "no-store", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!res.ok) throw Error();
      const next: Rank[] = await res.json();
      if (!Array.isArray(next) || next.length > 10 ||
          !next.every(row => valid(row.id) && Number.isSafeInteger(row.n) && row.n > 0)) throw Error();
      if (request.current !== controller) return;
      setEntries(next);
      if (save) {
        setSaved(picks);
        try { localStorage.setItem(store + ".saved", JSON.stringify(picks)); } catch {}
        say(picks.length ? code + " 已投票 · " + picks.length + " 首" : code + " 已撤票");
        filter(false);
        window.scrollTo(0, 0);
      }
    } catch {
      if (request.current === controller) {
        if (save) say("未能确认投票，请重试。重复提交不叠加。");
        else fail(true);
      }
    } finally {
      clearTimeout(timer);
      if (request.current === controller) { wait(false); load(false); }
    }
  }

  useEffect(() => {
    document.title = "2026 最佳" + label + " · " + code + " TOP 10 · 番top20";
    function read(name: string, fallback: string[]) {
      try {
        const items = JSON.parse(localStorage.getItem(store + name) || "null");
        if (Array.isArray(items) && items.length <= 10 && new Set(items).size === items.length && items.every(valid)) return items;
      } catch {}
      return fallback;
    }
    const submitted = read(".saved", []);
    setSaved(submitted);
    choose(read(".draft", submitted));
    update(false);
    return () => { const pending = request.current; request.current = null; pending?.abort(); };
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => say(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);

  function toggle(id: string) {
    if (busy) return;
    const next = picks.includes(id) ? picks.filter(s => s !== id) : [...picks, id];
    if (next.length > 10) { say("最多选 10 首，请先取消一首。"); return; }
    choose(next);
    try { localStorage.setItem(store + ".draft", JSON.stringify(next)); } catch {}
  }
  async function share() {
    const url = location.origin + "/" + kind;
    try { await navigator.clipboard.writeText(url); say("已复制 " + code + " 榜链接"); }
    catch { prompt("复制 " + code + " 榜链接", url); }
  }
  function jump(selected: boolean) {
    filter(selected);
    search("");
    season(0);
    candidates.current?.scrollIntoView();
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
          <button disabled={loading} onClick={() => update(false)}><RefreshCw size={15} />{loading ? "更新中" : "刷新榜单"}</button>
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
        <section ref={candidates} className="candidates">
          <div className="ranking-head">
            <h3>选{code}投票 <small>{results.length} 首</small></h3>
            <button onClick={() => window.scrollTo(0, 0)}>看榜单 <ChevronUp size={15} /></button>
          </div>
          <label>
            <Search size={17} />
            <input value={query} placeholder="搜索曲名、歌手或动画" onChange={e => { search(e.target.value); filter(false); season(0); }} />
            {query && <button aria-label="清除搜索" onClick={() => search("")}><X size={16} /></button>}
          </label>
          <nav aria-label="候选歌曲筛选">
            {[0,1,4,7,10].map(m => <button key={m} className={!only && month === m ? "on" : ""}
              onClick={() => { filter(false); season(m); }}>{m ? m + "月" : "全年"}</button>)}
            <button className={only ? "on" : ""} onClick={() => jump(!only)}>已选</button>
          </nav>
          {!results.length && <p>{only ? "还没选歌，点击全年查看候选曲。" : "没找到匹配的歌曲，试试更短的关键词。"}</p>}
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
          <p className="source">曲目信息参考 <a href="https://oto-atlas.com/ja/anime/seasons/2026-winter/">オトアトラス</a>、<a href="https://anime-song-info.com/">アニしま</a> 和作品官网。OP 和 ED 分开计票，重复提交仅更新本榜。</p>
        </section>
        <footer><div>
          <button onClick={() => jump(true)}>{code} 已选 {picks.length}/10</button>
          <button className="next" onClick={() => jump(false)}>选歌</button>
          <button className="primary" disabled={busy || !dirty} onClick={() => update(true)}>
            {busy ? "提交中…" : !dirty && saved.length ? "已投票" : !picks.length && saved.length ? "确认撤票" : saved.length ? "更新投票" : "提交投票"}
          </button>
        </div></footer>
      </main>
      {message && <button className="toast" role="status" onClick={() => say("")}>{message}</button>}
    </>
  );
}
