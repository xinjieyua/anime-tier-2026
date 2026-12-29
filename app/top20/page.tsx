"use client";
import { useEffect, useState } from "react";
import { ArrowRight, RefreshCw, Share2, Star, Trophy } from "lucide-react";
import anime from "../anime.json";
import { releaseDate, type Show } from "../catalog";
import { Brand, Cover, SongLinks } from "../common";

type Entry = { id: number; n: number };
const titles: Show[] = anime;

function Cup() {
  return (
    <svg className="cup" viewBox="0 0 240 155" fill="none" stroke="#22232b"
      strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g transform="rotate(8 120 79)">
        <path d="M109 93h22l5 25 16 4v13H88v-13l16-4z" fill="#ffb12b" />
        <path d="M82 34H51q0 45 42 45m65-45h31q0 45-42 45" strokeWidth="14" />
        <path d="M82 34H51q0 45 42 45m65-45h31q0 45-42 45" stroke="#ffda53" strokeWidth="5" />
        <path d="M75 24h90v27c0 64-90 64-90 0z" fill="#ffcd37" />
        <path d="M87 41q-1 20 9 30" stroke="#fff6c8" strokeWidth="7" />
        <rect x="67" y="15" width="106" height="15" rx="6" fill="#fff5bf" />
        <path d="m120 40 6 12 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill="#ff6042" strokeWidth="4" />
        <rect x="79" y="118" width="82" height="24" rx="5" fill="#30313b" />
        <path d="M102 130h36" stroke="#ffda53" />
      </g>
      <path d="m25 76 4 11 12 5-12 4-4 12-4-12-12-4 12-5zM210 12l4 10 10 4-10 4-4 11-4-11-10-4 10-4z" fill="#ff704d" strokeWidth="4" />
      <path d="m43 20-10-9m-4 26-12-1m178 70 13 8m-27 5 6 13" />
    </svg>
  );
}

export default function Top20() {
  const [entries, setEntries] = useState<Entry[]>();
  const [attempt, refresh] = useState(0);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.title = "2026 年度夯榜 TOP 20 · 番top20";
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    setFailed(false);
    async function load() {
      try {
        const res = await fetch("/api/vote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "top20" }),
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const next: Entry[] = await res.json();
        if (!Array.isArray(next) || next.length > 20 ||
            !next.every(r => titles[r.id - 1]?.id === r.id && Number.isSafeInteger(r.n) && r.n > 0)) {
          throw Error();
        }
        if (active) setEntries(next);
      } catch {
        if (active) setFailed(true);
      } finally {
        clearTimeout(timeout);
        if (active) setBusy(false);
      }
    }
    load();
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    const url = location.origin + "/top20";
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      prompt("复制年度夯榜链接", url);
    }
  }

  return (
    <>
      <header>
        <div>
          <Brand />
          <a className="board-link" href="/">去排榜 <ArrowRight size={16} /></a>
          <button className="share" onClick={share}><Share2 size={16} />分享夯榜</button>
        </div>
      </header>
      <main className="leaderboard">
        <section className="hero">
          <div>
            <div className="kicker">★　2026 ANIME RANKING</div>
            <h1>年度夯榜<span>TOP 20</span></h1>
            <p>全年动画按「夯」票数排名，取前 20 部。</p>
          </div>
          <Cup />
        </section>
        <SongLinks />
        <div className="ranking-head">
          <h3 aria-live="polite">全年排名 <small>{entries && entries.length + " 部上榜"}</small></h3>
          <button disabled={busy} onClick={() => refresh(n => n + 1)}>
            <RefreshCw size={15} />{busy ? "更新中" : "刷新榜单"}
          </button>
        </div>
        {failed && (
          <p role="alert">{entries ? "刷新失败，当前显示上次加载的榜单。" : "暂时无法读取夯榜，请点击刷新榜单重试。"}</p>
        )}
        {!entries && busy && <p className="loading-chart" role="status">正在统计夯票…</p>}
        {entries && (entries.length ? (
          <>
            <ol className="standings" aria-label="2026 年度夯榜">
              {entries.map(({ id, n }, i) => {
                const a = titles[id - 1];
                return (
                  <li key={id}>
                    <span className="position">{String(i + 1).padStart(2, "0")}</span>
                    <Cover a={a} />
                    <div className="rank-info">
                      <strong>{a.t}</strong>
                      <small>{a.date ? a.kind + " · " + releaseDate(a.date) : "番剧 · " + a.g}</small>
                    </div>
                    <div className="votes">
                      <strong>{n.toLocaleString("zh-CN")}</strong>
                      <span><Star size={12} fill="currentColor" />夯票</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="ranking-note">仅展示获得夯票的作品。同票按番单编号排序。</p>
          </>
        ) : (
          <section className="empty-chart">
            <Trophy size={44} strokeWidth={1.8} fill="#ffda53" />
            <h2>年度第一票，等你来投</h2>
            <p>把喜欢的动画排进「夯」档，提交后就能在这里看到它。</p>
            <a href="/" className="primary">去选动画 <ArrowRight size={18} /></a>
          </section>
        ))}
        {copied && <div className="toast" role="status">已复制年度夯榜链接</div>}
      </main>
    </>
  );
}
