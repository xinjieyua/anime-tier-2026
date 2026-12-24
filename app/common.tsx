import { Play } from "lucide-react";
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
