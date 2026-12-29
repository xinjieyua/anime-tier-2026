"use client";
import { Play } from "lucide-react";
import type { MouseEvent } from "react";
import songs from "./songs.json";
import videos from "./song-videos.json";
import { bilibiliUrl, type VideoSource, type Show } from "./catalog";

const sources: Record<string, VideoSource> = videos;
const openings = new Map<number, string>();
for (const song of songs) {
  if (song.id.startsWith("op") && sources[song.id] && !openings.has(song.show)) {
    openings.set(song.show, song.id);
  }
}

// A separate browser window keeps the original board open. Respect modifier
// clicks and leave navigation to the anchor on phones or if popups are blocked.
function openWindow(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      !window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches) return;
  const tab = window.open("", "_blank", "popup,width=960,height=680,resizable=yes,scrollbars=yes");
  if (!tab) return;
  tab.opener = null;
  tab.location.replace(event.currentTarget.href);
  event.preventDefault();
}

export function Op({ a }: { a: Show }) {
  const id = openings.get(a.id);
  return id ? <VideoLink id={id} title={a.t} mode="op" /> : null;
}

export function VideoLink({ id, title, mode = "listen" }: {
  id: string; title: string; mode?: "listen" | "op" | "action" | "chart";
}) {
  const video = sources[id];
  const href = bilibiliUrl(video);
  if (!href) return mode === "action" ? <small className="no-video">暂无直链</small> : null;
  const kind = id.slice(0, 2).toUpperCase();
  const label = title + " · B站 " + kind + " · P" + video.page + (video.version ? " · " + video.version : "");
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" draggable={false}
      className={mode === "op" ? "op" : "song-video " + mode}
      title={label} aria-label={label} onClick={openWindow}>
      <Play size={mode === "op" ? 11 : 13} fill="currentColor" aria-hidden="true" />
      {mode === "op" ? "OP" : mode === "action" ? (video.version || "B站") : mode === "chart" ? "B站" : null}
      {mode === "listen" && video.version && <span className="song-version">{video.version}</span>}
    </a>
  );
}
