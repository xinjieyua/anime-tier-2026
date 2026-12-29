import { ArrowRight, Disc3, Play } from "lucide-react";
import type { Show } from "./catalog";

export function Brand() {
  return (
    <>
      <a href="/" className="logo">
        <span><Play fill="white" size={19} /></span>
        番top20
      </a>
      <b>ANIME / 2026</b>
    </>
  );
}

export function Cover({ a }: { a: Show }) {
  return (
    <span className="cover">
      <em aria-hidden="true">{a.t}</em>
      <img
        loading="lazy"
        referrerPolicy="no-referrer"
        src={a.p}
        alt=""
        onError={(e) => (e.currentTarget.hidden = true)}
      />
    </span>
  );
}

export function SongLinks({ current }: { current?: "op" | "ed" }) {
  return (
    <nav className="song-links" aria-label="年度歌曲榜">
      {(["op", "ed"] as const).map(kind => (
        <a href={"/" + kind} className={kind + "-entry"} key={kind} aria-current={current === kind ? "page" : undefined}>
          <Disc3 size={20} />
          <span>{kind.toUpperCase()} TOP 10</span>
          <small>{kind === "op" ? "片头曲" : "片尾曲"}</small>
          <ArrowRight size={16} />
        </a>
      ))}
    </nav>
  );
}
// Some in-app browsers still only expose getRandomValues.
export function browserId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join("-");
}
