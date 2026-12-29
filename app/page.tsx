"use client";
import { useEffect, useRef, useState } from "react";
import anime from "./anime.json";
import { findShows, formats, indexCatalog, releaseDate, type Show } from "./catalog";
import { Brand, browserId, Cover } from "./common";
import { SongBallot } from "./SongBoard";
import { makePoster } from "./poster";
import {
  ArrowRight,
  Search,
  Check,
  Play,
  Share2,
  ChevronRight,
  X,
  Undo2,
  Star,
  Trophy,
  ImageDown,
} from "lucide-react";

const tiers = ["夯", "顶级", "人上人", "NPC", "拉"],
  months = [1, 4, 7, 10];
const names = ["第一季度", "第二季度", "第三季度", "第四季度"];
const ops: Record<number, string> = {
  11: "BV1iz6oBWEGJ",
  6: "BV1v1kNBLE96",
  10: "BV1aJr5BcEC7",
  12: "BV1es6ZBXEWs",
  25: "BV16aqPBqEYq",
  29: "BV1xqrjB4ENS",
  21: "BV1dpvmB1EU6",
};
type Board = Record<number, number>;
const voteUrl = "/api/vote";


const highlights = [
  11, 6, 10, 12, 16, 29, 25, 21, 79, 109, 67, 78, 140, 172, 171, 212,
];
const list: Show[] = anime
  .slice()
  .sort(
    (a, b) =>
      (highlights.indexOf(a.id) + 1 || 999) -
      (highlights.indexOf(b.id) + 1 || 999),
  );
const catalog = indexCatalog(list);
function Op({ a }: { a: Show }) {
  return (
    <a
      className="op"
      title={ops[a.id] ? "去 B 站看 OP" : "去 B 站搜索 OP"}
      aria-label={a.t + " B站 OP"}
      href={
        ops[a.id]
          ? "https://www.bilibili.com/video/" + ops[a.id] + "/"
          : "https://search.bilibili.com/all?keyword=" +
            encodeURIComponent(a.t + " OP")
      }
      target="_blank"
      rel="noopener noreferrer"
    >
      <Play size={11} fill="currentColor" />
      OP
    </a>
  );
}

function PosterDialog({ selected, board, close }: {
  selected: Show[];
  board: Board;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows] = useState(() => tiers.map((label, tier) => ({
    label,
    shows: selected.filter(a => board[a.id] === tier),
  })));
  const [attempt, retry] = useState(0);
  const [done, progress] = useState(0);
  const [error, setError] = useState("");
  const [image, setImage] = useState<{ src: string; file?: File; missing: number }>();
  const filename = "番top20-2026年度动画榜.jpg";

  useEffect(() => {
    const box = dialog.current!;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (box.showModal) box.showModal();
    else box.setAttribute("open", "");
    return () => {
      box.close?.();
      document.body.style.overflow = oldOverflow;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function generate() {
      setError("");
      progress(0);
      try {
        const { blob, missing } = await makePoster(rows, signal, progress);
        if (signal.aborted) return;
        // A real image with a data URL also works in mobile long-press menus.
        const src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (signal.aborted) return;
        let file: File | undefined;
        try {
          const candidate = new File([blob], filename, { type: blob.type });
          if (navigator.canShare?.({ files: [candidate] })) file = candidate;
        } catch { /* Saving via the image remains available. */ }
        setImage({ src, file, missing });
      } catch {
        if (!signal.aborted) setError("生成失败，请重试或在系统浏览器中打开。");
      }
    }
    generate();
    return () => controller.abort();
  }, [attempt, rows]);

  async function shareFile() {
    if (!image?.file) return;
    try {
      await navigator.share({ files: [image.file] });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("请长按图片保存，或下载后分享。");
    }
  }

  return (
    <dialog className="poster-dialog" ref={dialog} aria-label="榜单长图" onCancel={close}>
      <div className="poster-head">
        <strong>榜单长图</strong>
        <button aria-label="关闭长图" onClick={close}><X size={22} /></button>
      </div>
      {image ? (
        <>
          <div className="poster-scroll">
            <img src={image.src} alt="2026 年度动画五档榜单，底部附番top20首页二维码" />
          </div>
          <div className="poster-bottom">
            <p>{error || "手机可长按保存图片，扫码就能去首页排榜。"}</p>
            {image.missing > 0 && (
              <p>{image.missing} 张封面未加载，已保留番名和档位。
                <button onClick={() => { setImage(undefined); retry(n => n + 1); }}>重新生成</button>
              </p>
            )}
            <div className="poster-actions">
              <a className="primary" href={image.src} download={filename}><ImageDown size={18} />下载长图</a>
              {image.file && <button className="share" onClick={shareFile}><Share2 size={17} />分享图片</button>}
            </div>
          </div>
        </>
      ) : (
        <div className="poster-wait" role="status">
          {error ? <><p>{error}</p><button className="primary" onClick={() => retry(n => n + 1)}>重新生成</button></> :
            <><progress value={done} max={selected.length} /><p>正在生成长图 · {done} / {selected.length}</p></>}
        </div>
      )}
    </dialog>
  );
}

function Admin() {
  const [rows, set] = useState<{ id: string; tier: number; n: number }[]>([]),
    [msg, say] = useState("");
  return (
    <>
      <h2>评价统计</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const key = new FormData(e.currentTarget).get("key");
          try {
            const r = await fetch(voteUrl, {
              method: "POST",
              headers: { Authorization: "Bearer " + String(key).trim(), "Content-Type": "application/json" },
              body: "{}",
            });
            if (!r.ok) throw Error();
            const stats = await r.json();
            if (!Array.isArray(stats)) throw Error();
            set(stats);
            say("已更新");
          } catch {
            say("请检查密钥或网络");
          }
        }}
      >
        <input required name="key" type="password" placeholder="站长密钥" />
        <button className="primary">查看</button>
      </form>
      {msg}
      {msg === "已更新" && (
        <div className="stats-table">
          <table>
            <thead>
              <tr>
                {["动画", "总数", ...tiers].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {anime
                .map((a) => {
                  const counts = tiers.map(
                    (_, i) =>
                      rows.find((r) => +r.id === a.id && r.tier === i)?.n || 0,
                  );
                  return { a, counts, n: counts.reduce((x, y) => x + y, 0) };
                })
                .sort((x, y) => y.n - x.n)
                .map(({ a, counts, n }) => (
                  <tr key={a.id}>
                    <td>{a.t}</td>
                    <td>{n}</td>
                    {counts.map((c, i) => (
                      <td key={i}>{c}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
export default function Home() {
  const [showPoster, setShowPoster] = useState(false);
  const [tab, switchTab] = useState<"anime" | "op" | "ed">("anime");
  const [mode, go] = useState("pick"),
    [m, month] = useState(1),
    [query, search] = useState(""),
    [format, setFormat] = useState("全部"),
    [only, filter] = useState(false);
  const [board, set] = useState<Board>({}),
    [active, pick] = useState(0),
    [ready, init] = useState(false),
    [busy, wait] = useState(false);
  const [matches, count] = useState(0),
    [msg, say] = useState("");
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (hash === "admin") go("admin");
    else if (hash.startsWith("list=")) {
      const b: Board = {};
      for (const s of hash.slice(5).split(".")) {
        const id = parseInt(s.slice(1), 36),
          i = +s[0];
        if (anime.some((a) => a.id === id) && tiers[i]) b[id] = i;
      }
      if (Object.keys(b).length) {
        set(b);
        go("shared");
        return;
      }
    }
    try {
      const stored = JSON.parse(localStorage.getItem("tier26") || "{}");
      set(stored);
      if (hash === "op" || hash === "ed") {
        switchTab(hash);
        if (list.some(a => a.id in stored)) go("rank");
      }
    } catch {}
    init(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem("tier26", JSON.stringify(board));
  }, [board, ready]);
  const selected = list.filter((a) => a.id in board),
    pending = selected.filter((a) => board[a.id] === -1);
  const q = query.trim();
  const results = findShows(catalog, q, m, only ? board : undefined);
  const shows = format === "全部" ? results : results.filter(r => r.format === format);
  const current = selected.find((a) => a.id === active);
  function step(s: string) {
    go(s);
    pick(0);
    say("");
    window.scrollTo(0, 0);
  }
  function toggle(id: number) {
    let b = { ...board };
    if (id in b) delete b[id];
    else b[id] = -1;
    set(b);
  }
  function place(id: number, i: number) {
    if (!(id in board) || busy) return;
    set({ ...board, [id]: i });
    pick(0);
  }
  async function submit() {
    wait(true);
    say("");
    try {
      const voter = (localStorage.voter26 ||= browserId());
      const r = await fetch(voteUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voter, ratings: board }),
      });
      if (!r.ok) throw Error();
      const result = await r.json() as { matches: number };
      if (!Number.isSafeInteger(result?.matches)) throw Error();
      count(result.matches);
      step("done");
    } catch {
      say("未能提交，榜单已保存在本机。请稍后重试。");
    } finally {
      wait(false);
    }
  }
  const personal = mode === "rank" || mode === "done";
  const music = personal && tab !== "anime";
  const finished = (mode === "done" && !music) || mode === "shared";
  async function share() {
    say("");
    if (finished) {
      setShowPoster(true);
      return;
    }
    const url = location.origin + (music ? "/" + tab : "/");
    try {
      await navigator.clipboard.writeText(url);
      say("已复制网站链接");
    } catch {
      prompt("复制链接", url);
    }
  }
  function tile(a: Show) {
    return (
      <button
        className={"tile " + (a.id === active ? "chosen" : "")}
        key={a.id}
        title={a.t}
        draggable
        onDragStart={(e) => e.dataTransfer.setData("text/plain", String(a.id))}
        onClick={() => pick(active === a.id ? 0 : a.id)}
      >
        <Cover a={a} />
        <small>{a.t}</small>
      </button>
    );
  }
  return (
    <>
      <header>
        <div>
          <Brand />
          <a className="board-link" href="/top20">
            <Trophy size={16} />年度夯榜
          </a>
          <button className="share" onClick={share}>
            <Share2 size={16} />
            {music ? "分享" + tab.toUpperCase() + "榜" : finished ? "分享长图" : "分享网站"}
          </button>
        </div>
      </header>
      <main>
        {mode === "admin" ? (
          <Admin />
        ) : mode === "pick" ? (
          <>
            <section className="hero">
              <div>
                <div className="kicker">★　2026 ANIME TIER LIST</div>
                <h1>
                  年度动画<span>从夯到拉</span>
                </h1>
                <p>选出看过的番剧、剧场版和 OVA，排出你的年度榜单。</p>
              </div>
              <svg
                className="mascot"
                viewBox="0 0 250 145"
                aria-hidden="true"
                stroke="#20202a"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <g transform="rotate(9 130 75)">
                  <path
                    d="M96 9l32 22 24-27M86 117l-8 17h21l7-15m51-2 5 17h20l-7-20"
                    fill="#22232c"
                  />
                  <rect
                    x="54"
                    y="28"
                    width="153"
                    height="95"
                    rx="20"
                    fill="#22232c"
                  />
                  <rect
                    x="46"
                    y="24"
                    width="153"
                    height="95"
                    rx="20"
                    fill="#ff6241"
                  />
                  <rect
                    x="58"
                    y="35"
                    width="105"
                    height="71"
                    rx="16"
                    fill="#fff9dd"
                  />
                  <path
                    d="M81 62l13 6-13 6m55-12-13 6 13 6M99 81q10 17 21 0"
                    fill="none"
                  />
                  <circle cx="181" cy="49" r="7" fill="#ffda53" />
                  <path d="M177 78h8m-8 10h8m-8 10h8" />
                </g>
                <path
                  d="M25 14l5 15 15 5-15 5-5 15-5-15-15-5 15-5zM226 64l4 11 12 4-12 4-4 12-4-12-11-4 11-4Z"
                  fill="#ffda53"
                  strokeWidth="3"
                />
                <path d="M12 81l14 4m-10 17 11-5M211 26l14-10" />
              </svg>
            </section>
            <section className="tools">
              <nav aria-label="按上映季度选番">
                {months.map((n, i) => (
                  <button
                    key={n}
                    title={names[i]}
                    aria-pressed={!only && !q && m === n}
                    className={!only && !q && m === n ? "on" : ""}
                    onClick={() => {
                      month(n);
                      if (only) setFormat("全部");
                      filter(false);
                      search("");
                    }}
                  >
                    {n}月
                    {selected.some(a => a.m === n) && (
                      <sup>{selected.filter(a => a.m === n).length}</sup>
                    )}
                  </button>
                ))}
                <button
                  className={only ? "on" : ""}
                  aria-pressed={only}
                  onClick={() => {
                    filter(!only);
                    setFormat("全部");
                    search("");
                  }}
                >
                  已选
                </button>
              </nav>
              <label>
                <Search size={18} />
                <input
                  placeholder="搜索全年番名 / 别名 / 类型"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                    setFormat("全部");
                  }}
                />
                {query && (
                  <button aria-label="清除" onClick={() => search("")}>
                    <X size={16} />
                  </button>
                )}
              </label>
            </section>
            <div className="catalog-head">
              <h3 aria-live="polite">
                {only ? "已选动画" : q ? "全年搜索" : names[months.indexOf(m)]}{" "}
                <small>{shows.length} 部</small>
              </h3>
              <div className="formats" role="group" aria-label="作品类型">
                {formats.map(name => (
                  <button key={name} aria-pressed={format === name} onClick={() => setFormat(name)}>
                    {name}
                    <span>{name === "全部" ? results.length : results.filter(r => r.format === name).length}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid">
              {shows.map(({ a, alias }) => (
                <article key={a.id} className={a.id in board ? "yes" : ""}>
                  <button
                    title={a.t}
                    aria-pressed={a.id in board}
                    onClick={() => toggle(a.id)}
                  >
                    <Cover a={a} />
                    <i>
                      {a.id in board && <Check size={17} strokeWidth={4} />}
                    </i>
                    {a.date ? (
                      <span className="release">
                        <b>{a.kind}</b>
                        <time dateTime={a.date}>{releaseDate(a.date)}</time>
                      </span>
                    ) : (q || only) && <span className="release">番剧 · {names[months.indexOf(a.m)]}</span>}
                    <strong className={q ? "full-title" : ""}>{a.t}</strong>
                    {alias && <span className="alias">又名：{alias}</span>}
                  </button>
                  <Op a={a} />
                </article>
              ))}
            </div>
            {!shows.length && (
              <p>
                {results.length ? "这个分类下暂无作品，试试「全部」。"
                  : only && !q ? "还没有选番，点季度去逛逛吧。"
                  : "没找到，试试更短的关键词。"}
              </p>
            )}
            <p className="source">
              番表与封面索引参考{" "}
              {months.map((n) => (
                <a
                  key={n}
                  href={
                    "https://yuc.wiki/2026" + String(n).padStart(2, "0") + "/"
                  }
                >
                  Yuc {n} 月　
                </a>
              ))}{" "}
              <a href="https://yuc.wiki/sp/">剧场版与 OVA</a> 及各作品官网 · OP 在 B 站打开
            </p>
            <footer>
              <div>
                <b>
                  已选 <span>{selected.length}</span> 部
                </b>
                {m < 10 && !only && !q && (
                  <button
                    className="next"
                    onClick={() => {
                      month(m + 3);
                      window.scrollTo(0, 0);
                    }}
                  >
                    下一季度
                    <ChevronRight size={16} />
                  </button>
                )}
                <button
                  className="primary"
                  disabled={!selected.length}
                  onClick={() => step("rank")}
                >
                  开始排榜 <ArrowRight size={18} />
                </button>
              </div>
            </footer>
          </>
        ) : (
          <>
            {personal && (
              <nav className="rank-tabs" aria-label="选择排榜类型">
                {(["anime", "op", "ed"] as const).map(key => (
                  <button key={key} aria-pressed={tab === key} disabled={busy}
                    onClick={() => { switchTab(key); pick(0); say(""); }}>
                    {key === "anime" ? "动画排榜" : key.toUpperCase() + " TOP 10"}
                  </button>
                ))}
              </nav>
            )}
            {personal && tab !== "anime" ? (
              <SongBallot key={tab} kind={tab} selected={selected} back={() => step("pick")}
                busy={busy} wait={wait} say={say} />
            ) : (
            <>
            <h2>{mode === "shared" ? "TA 的" : "我的"} 2026 年度动画榜</h2>
            {mode === "rank" && (
              <p>点一部动画，再点想放入的档位。电脑也可以拖动。</p>
            )}
            {mode === "done" && (
              <h3 className="egg">
                <Star fill="#ffce48" />{" "}
                {new Set(Object.values(board)).size === 5
                  ? "有 " + matches + " 人和你五档都撞番了！"
                  : "有空档，暂时无法匹配五档同好。"}
                <small>每档至少一部相同，排除自己</small>
              </h3>
            )}
            <div className="board">
              {tiers.map((t, i) => (
                <div
                  className="row"
                  key={t}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    if (mode === "rank")
                      place(+e.dataTransfer.getData("text/plain"), i);
                  }}
                >
                  <button
                    className="tier"
                    disabled={mode !== "rank"}
                    onClick={() => place(active, i)}
                  >
                    {t}
                  </button>
                  <div
                    className="tray"
                    onClick={(e) => {
                      if (mode === "rank" && e.target === e.currentTarget)
                        place(active, i);
                    }}
                  >
                    {selected.filter((a) => board[a.id] === i).map(tile)}
                  </div>
                </div>
              ))}
            </div>
            {mode === "rank" && (
              <>
                <h3>
                  待排区 <small>还剩 {pending.length} 部</small>
                </h3>
                <div className="tray">{pending.map(tile)}</div>
                <p>「夯」票会计入公开的年度夯榜。重复提交会覆盖本浏览器上次的榜单。</p>
              </>
            )}
            <footer>
              <div>
                {current ? (
                  <>
                    <b className="cut">{current.t}</b>
                    <Op a={current} />
                    {mode === "rank" && (
                      <button onClick={() => place(active, -1)}>
                        <Undo2 size={16} />
                        待排
                      </button>
                    )}
                    <button onClick={() => pick(0)}>
                      <X />
                    </button>
                  </>
                ) : mode === "shared" ? (
                  <a className="primary" href="/">
                    我也来排 <ArrowRight />
                  </a>
                ) : (
                  <>
                    <button
                      disabled={busy}
                      onClick={() => step(mode === "rank" ? "pick" : "rank")}
                    >
                      ← {mode === "rank" ? "返回选番" : "调整榜单"}
                    </button>
                    <button
                      className="primary"
                      disabled={busy || !!pending.length}
                      onClick={() => (mode === "rank" ? submit() : share())}
                    >
                      {mode === "rank" ? (
                        busy ? (
                          "提交中…"
                        ) : (
                          "完成并提交"
                        )
                      ) : (
                        <>
                          <ImageDown size={18} />
                          保存榜单长图
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </footer>
            {mode === "rank" && current && (
              <div className="quick">
                {tiers.map((t, i) => (
                  <button key={t} onClick={() => place(active, i)}>
                    {t}
                  </button>
                ))}
              </div>
            )}
            </>
            )}
          </>
        )}
      </main>
      {showPoster && <PosterDialog selected={selected} board={board} close={() => setShowPoster(false)} />}
      {msg && (
        <button className="toast" onClick={() => say("")}>
          {msg}　×
        </button>
      )}
    </>
  );
}
