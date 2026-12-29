"use client";
import { useEffect, useState } from "react";
import { ArrowRight, RefreshCw, Search, Share2, Trophy, X } from "lucide-react";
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

async function requestSongs(kind: Kind, vote?: { voter: string; tiers: Record<string, number> }, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, 16000);
  try {
    const res = await fetch("/api/songs", {
      method: "POST", cache: "no-store", signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(vote ? { kind, action: "rank", ...vote } : { kind, action: "chart" }),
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

const levels = ["夯", "顶级", "人上人", "NPC", "拉"];
type Grades = Record<string, number>;

function readGrades(key: string, kind: Kind, fallback: Grades) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    if (!raw || typeof raw !== "object") return fallback;
    const data: Grades = Array.isArray(raw) ? Object.fromEntries(raw.map(id => [id, 0])) : raw;
    return Object.fromEntries(Object.entries(data).filter(([id, value]) =>
      id.startsWith(kind) && byId.has(id) && Number.isInteger(value) && levels[value]));
  } catch { return fallback; }
}

async function mediaFile(id: string, file?: File | null): Promise<File | undefined> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("fan26.media", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("songs");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("songs", file === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("songs");
      const req = file === undefined ? store.get(id) : file ? store.put(file, id) : store.delete(id);
      tx.oncomplete = () => resolve(file === undefined ? req.result : file || undefined);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

function Player({ song, close }: { song: Song; close: () => void }) {
  const [file, setFile] = useState<File>();
  const [src, setSrc] = useState("");
  const [error, warn] = useState("");
  const [ready, loaded] = useState(false);
  useEffect(() => {
    let stopped = false;
    mediaFile(song.id).then(value => { if (!stopped) setFile(value); })
      .catch(() => warn("当前浏览器不能记住文件，可临时播放。"))
      .finally(() => loaded(true));
    return () => { stopped = true; };
  }, [song.id]);
  useEffect(() => {
    if (!file) { setSrc(""); return; }
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function change(next: File | null) {
    setFile(next || undefined);
    warn("");
    mediaFile(song.id, next).catch(() => warn(next ? "仅本次播放，浏览器未能保存文件。" : "移除失败，请重试。"));
  }
  return <aside className="track-player" aria-label="歌曲小窗">
    <div><b className="cut">{song.id.slice(0,2).toUpperCase()} · {song.title}</b>
      <button onClick={close} aria-label="关闭小窗"><X size={20}/></button></div>
    <small>{song.artist} · {song.show.t}</small>
    {src && file && <video key={src} controls autoPlay playsInline src={src}
      style={{height: file.type.startsWith("audio/") ? 54 : undefined}}
      onError={() => warn("浏览器无法播放这个文件，请更换格式。")} />}
    {ready && <div>
      <label>{file ? "更换文件" : "选择本机音频或视频"}
        <input type="file" accept="audio/*,video/*" onChange={e => {
          const next = e.target.files?.[0];
          if (next) change(next);
          e.target.value = "";
        }}/>
      </label>
      {file && <button onClick={() => change(null)}>移除文件</button>}
    </div>}
    <small>{error || "文件仅保存在本机浏览器，按歌曲记忆，不上传。"}</small>
  </aside>;
}

export function SongBallot({ kind, selected, back, busy, wait, say }: {
  kind: Kind; selected: Show[]; back: () => void; busy: boolean;
  wait: (pending: boolean) => void; say: (message: string) => void;
}) {
  const code = kind.toUpperCase();
  const store = "fan26." + kind;
  const eligible = songsForSelection(catalog, kind, selected);
  const [saved, setSaved] = useState(() => readGrades(store + ".saved", kind, {}));
  const [board, setBoard] = useState(() => {
    const draft = readGrades(store + ".draft", kind, saved);
    return Object.fromEntries(eligible.filter(s => s.id in draft).map(s => [s.id, draft[s.id]]));
  });
  const [active, select] = useState("");
  const [playing, play] = useState<Song>();
  const [query, search] = useState("");
  const pending = eligible.filter(s => !(s.id in board));
  const dirty = Object.keys(saved).length !== Object.keys(board).length ||
    Object.keys(board).some(id => board[id] !== saved[id]);
  const current = byId.get(active);
  function place(id: string, tier: number) {
    if (busy || !eligible.some(s => s.id === id)) return;
    const next = { ...board };
    if (tier < 0) delete next[id];
    else next[id] = tier;
    setBoard(next);
    select("");
    say("");
    try { localStorage.setItem(store + ".draft", JSON.stringify(next)); } catch {}
  }
  async function submit(withdraw = false) {
    if (busy || (!withdraw && (!dirty || pending.length))) return;
    if (withdraw && !confirm("撤回已提交的 " + code + " 榜？本机草稿会保留。")) return;
    const grades = withdraw ? {} : board;
    wait(true);
    try {
      const voter = (localStorage[store + ".voter"] ||= browserId());
      await requestSongs(kind, { voter, tiers: grades });
      setSaved(grades);
      try {
        localStorage.setItem(store + ".saved", JSON.stringify(grades));
        localStorage.setItem(store + ".draft", JSON.stringify(board));
      } catch {}
      say(code + (!withdraw && eligible.length ? " 排榜已提交" : " 已撤回"));
    } catch { say("未能确认提交，请重试。重复提交不叠加。"); }
    finally { wait(false); }
  }
  function tile(song: Song) {
    return <div key={song.id} className="track" draggable={!busy}
      onDragStart={e => e.dataTransfer.setData("text/plain", song.id)}>
      <button className="tile" aria-pressed={active === song.id} disabled={busy}
        aria-label={song.title + " · " + song.show.t} title={song.title + " · " + song.artist}
        onClick={() => select(active === song.id ? "" : song.id)}>
        <Cover a={song.show}/><small>{song.title}</small>
      </button>
      <button className="listen" aria-label={"小窗播放 " + song.title} onClick={() => play(song)}>▶</button>
    </div>;
  }
  return <section className={"music candidates " + kind + "-board"}>
    <div className="ranking-head">
      <h3>我的年度{kind === "op" ? "片头曲" : "片尾曲"}</h3>
      <a href={"/" + kind}>看总榜 <ArrowRight size={15}/></a>
    </div>
    {eligible.length ? <>
      <p>点歌曲再选档位，电脑可拖动。点 ▶ 用本机文件回听。</p>
      <div className="board">
        {levels.map((name,i) => <div key={name} className="row" onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); place(e.dataTransfer.getData("text/plain"), i); }}>
          <button className="tier" disabled={busy} onClick={() => place(active,i)}>{name}</button>
          <div className="tray" onClick={e => { if (e.target === e.currentTarget) place(active,i); }}>
            {eligible.filter(s => board[s.id] === i).map(tile)}
          </div>
        </div>)}
      </div>
      <h3>待排区 <small>还剩 {pending.length} / {eligible.length} 首</small></h3>
      {eligible.length > 10 && <label><Search size={16}/><input placeholder="搜索待排歌曲、歌手或动画"
        value={query} onChange={e => search(e.target.value)}/>{query && <button onClick={() => search("")}><X/></button>}</label>}
      <div className="tray">{pending.filter(s => s.key.includes(normalize(query))).map(tile)}</div>
      <p>只有「夯」计入年度 {code} TOP 10。重新提交会覆盖上次的 {code} 榜。</p>
    </> : <p>已选动画暂未收录对应歌曲，可返回选番。</p>}
    {Object.keys(saved).some(id => !eligible.some(s => s.id === id)) && <p>更新后将移除上次提交中不在本次选番范围内的歌曲。</p>}
    {!!eligible.length && !!Object.keys(saved).length && <button disabled={busy} onClick={() => submit(true)}>撤回已提交的 {code} 榜</button>}
    <footer><div>{current ? <>
      <b className="cut">{current.title}<br/><small>{current.artist} · {current.show.t}</small></b>
      <button onClick={() => play(current)}>▶ 回听</button>
      <button onClick={() => place(active,-1)}>待排</button>
      <button aria-label="取消选择" onClick={() => select("")}><X/></button>
    </> : <>
      <button disabled={busy} onClick={back}>← 返回选番</button>
      <button className="primary" disabled={busy || !dirty || !!pending.length} onClick={() => submit(!eligible.length)}>
        {busy ? "提交中…" : pending.length ? "还剩 " + pending.length + " 首" : !eligible.length ? "撤回本榜" : dirty ? "完成并提交" : "已提交"}
      </button>
    </>}</div></footer>
    {current && <div className="quick">{levels.map((name,i) =>
      <button key={name} onClick={() => place(active,i)}>{name}</button>)}</div>}
    {playing && <Player key={playing.id} song={playing} close={() => play(undefined)}/>}
  </section>;
}

export default function SongBoard({ kind }: { kind: Kind }) {
  const code = kind.toUpperCase();
  const label = kind === "op" ? "片头曲" : "片尾曲";
  const [playing, play] = useState<Song>();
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
            <p>按全年「夯」的数量取前十。</p>
          </div>
          <Vinyl />
        </section>
        <SongLinks current={kind} />
        <div className="ranking-head">
          <h3>年度{label}榜</h3>
          <button disabled={loading} onClick={() => refresh(n => n + 1)}><RefreshCw size={15} />{loading ? "更新中" : "刷新榜单"}</button>
        </div>
        {failed && <p role="alert">榜单更新失败，请点刷新榜单重试。</p>}
        {entries?.length === 0 && <p className="song-empty">还没有歌曲获得「夯」，来排出你的{label}吧！</p>}
        {!!entries?.length && (
          <>
            <ol className="standings" aria-label={code + " TOP 10"}>
              {entries.map(({ id, n }, i) => (
                <li key={id}>
                  <span className="position">{String(i + 1).padStart(2, "0")}</span>
                  <Label song={byId.get(id)!} />
                  <button aria-label={"小窗播放 " + byId.get(id)!.title} onClick={() => play(byId.get(id)!)}>▶</button>
                  <div className="votes"><strong>{n}</strong><span>夯</span></div>
                </li>
              ))}
            </ol>
            <p className="ranking-note">按夯数降序排列，同数按曲目编号排序。旧版推荐票按夯计入。</p>
          </>
        )}
        <div className="song-vote-link">
          <a className="primary" href={"/#" + kind}>排我的 {code} 榜 <ArrowRight size={18} /></a>
        </div>
        <p className="source">曲目信息参考 <a href="https://oto-atlas.com/ja/anime/seasons/2026-winter/">オトアトラス</a>、<a href="https://anime-song-info.com/">アニしま</a> 和作品官网。OP 和 ED 分开统计，重复提交仅更新本榜。</p>
      </main>
      {playing && <Player key={playing.id} song={playing} close={() => play(undefined)}/>}
      {message && <button className="toast" role="status" onClick={() => say("")}>{message}</button>}
    </>
  );
}
