import { homeQr } from "./homeQr";
import { releaseDate, type Show } from "./catalog";

type Row = { label: string; shows: Show[] };
type Ctx = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };
type Card = Box & { show: Show; lines: string[] };
const ink = "#22232b";
const orange = "#f24826";
const shades = ["#ff7567", "#ffb46c", "#ffde68", "#a3dfab", "#94bdf7"];
const width = 1080;
const left = 36;
const divider = 174;
const top = 242;
const inner = width - 2 * left;

function font(size: number, weight = 700) {
  return `${weight} ${size}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx: Ctx, text: string, limit: number) {
  const lines: string[] = [];
  let line = "";
  for (const c of text) {
    if (line && ctx.measureText(line + c).width > limit) {
      lines.push(line.trim());
      line = "";
    }
    line += c;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function layout(ctx: Ctx, rows: Row[]) {
  const count = rows.reduce((n, row) => n + row.shows.length, 0);
  const columns = count <= 50 ? 5 : count <= 100 ? 6 : 8;
  const gap = columns === 8 ? 10 : 14;
  const w = Math.floor((width - left - divider - 40 - gap * (columns - 1)) / columns);
  const h = Math.round(w / 0.72);
  const size = Math.round(w / 5.5);
  const step = size + 6;
  const cards: Card[] = [];
  let y = top;
  ctx.font = font(size);
  const bands = rows.map(({ shows, label }) => {
    const start = y;
    y += shows.length ? 22 : 108;
    for (let first = 0; first < shows.length; first += columns) {
      let lineCount = 0;
      shows.slice(first, first + columns).forEach((show, col) => {
        const lines = wrap(ctx, show.t, w);
        lineCount = Math.max(lineCount, lines.length);
        cards.push({ show, lines, x: divider + 20 + col * (w + gap), y, w, h });
      });
      y += h + 10 + lineCount * step + 22;
    }
    return { label, count: shows.length, y: start, height: y - start };
  });
  return { count, bands, cards, size, step, end: y };
}

function masthead(ctx: Ctx, count: number) {
  ctx.fillStyle = "#ecd8aa";
  for (let x = 12; x < width; x += 22) {
    for (let y = 10; y < top; y += 22) ctx.fillRect(x, y, 3, 3);
  }
  ctx.fillStyle = orange;
  rounded(ctx, 40, 34, 52, 52, 14);
  ctx.fill();
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.moveTo(59, 47);
  ctx.lineTo(79, 60);
  ctx.lineTo(59, 73);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.font = font(37, 900);
  ctx.fillText("番top20", 108, 59);
  ctx.font = font(68, 900);
  ctx.fillText("2026 年度动画榜", 36, 157, 535);
  ctx.save();
  ctx.translate(734, 146);
  ctx.rotate(-0.075);
  ctx.fillStyle = ink;
  rounded(ctx, -121, -45, 242, 90, 18);
  ctx.fill();
  ctx.fillStyle = "#ff613f";
  rounded(ctx, -124, -51, 242, 90, 18);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.font = font(48, 900);
  ctx.fillText("从夯到拉", -3, -5);
  ctx.restore();
  ctx.textAlign = "center";
  ctx.font = font(54, 900);
  ctx.fillText(String(count), 962, 127);
  ctx.font = font(24);
  ctx.fillText("部动画", 962, 178);
}

function invitation(ctx: Ctx, y: number) {
  ctx.textAlign = "left";
  ctx.font = font(30, 800);
  ctx.fillStyle = orange;
  ctx.fillText("番top20   /   2026", 48, y + 85);
  ctx.fillStyle = ink;
  ctx.font = font(49, 900);
  ctx.fillText("你的年度神作是哪部？", 44, y + 152);
  ctx.font = font(32, 600);
  ctx.fillText("长按或扫码，来排你的动画榜  →", 48, y + 220);

  // Keep a four-module white quiet zone and draw at whole physical pixels.
  ctx.save();
  const scale = ctx.canvas.width / width;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const unit = Math.floor(248 * scale / (homeQr.length + 8));
  const side = unit * (homeQr.length + 8);
  const x0 = Math.round(914 * scale - side / 2);
  const y0 = Math.round((y + 164) * scale - side / 2);
  ctx.fillStyle = "white";
  ctx.fillRect(x0, y0, side, side);
  ctx.fillStyle = "#11121a";
  homeQr.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "1") ctx.fillRect(x0 + (c + 4) * unit, y0 + (r + 4) * unit, unit, unit);
    }
  });
  ctx.restore();
}

function board(ctx: Ctx, plan: ReturnType<typeof layout>) {
  ctx.textBaseline = "middle";
  ctx.strokeStyle = ink;
  masthead(ctx, plan.count);
  rounded(ctx, left, top, inner, plan.end - top, 24);
  ctx.fillStyle = "#fffefb";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = 4;
  plan.bands.forEach(({ label, count, y, height }, index) => {
    ctx.fillStyle = shades[index];
    ctx.fillRect(left, y, divider - left, height);
    ctx.fillStyle = ink;
    ctx.font = font(label.length === 3 ? 36 : 46, 900);
    const mid = y + height / 2;
    const center = (left + divider) / 2;
    ctx.fillText(label, center, mid - 15);
    ctx.font = font(22, 600);
    ctx.fillText(count + " 部", center, mid + 27);
    if (index) {
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(width - left, y);
      ctx.stroke();
    }
  });
  ctx.beginPath();
  ctx.moveTo(divider, top);
  ctx.lineTo(divider, plan.end);
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 5;
  rounded(ctx, left, top, inner, plan.end - top, 24);
  ctx.stroke();
  ctx.font = font(plan.size);
  ctx.fillStyle = ink;
  for (const { lines, x, y, w, h } of plan.cards) {
    lines.forEach((line, i) => {
      ctx.fillText(line, x + w / 2, y + h + 10 + (i + 0.5) * plan.step, w);
    });
  }
  invitation(ctx, plan.end);
}

function cover(ctx: Ctx, card: Card, img: HTMLImageElement | null) {
  const { show, x, y, w, h } = card;
  ctx.save();
  rounded(ctx, x, y, w, h, 10);
  ctx.clip();
  if (img) {
    const ratio = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * ratio, dh = img.naturalHeight * ratio;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else if (show.date && show.kind) {
    // A release ticket also works when canvas cannot read the publisher's cover.
    ctx.textAlign = "center";
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, w, h);
    const accent = show.kind === "OVA" ? "#a3dfab" : "#ffda53";
    ctx.fillStyle = accent;
    ctx.fillRect(x, y + h * 0.14, w, h * 0.52);
    for (let i = 0; i < 7; i++) {
      const edge = x + w * (i + 0.2) / 7;
      ctx.fillRect(edge, y + h * 0.04, w * 0.08, h * 0.06);
      ctx.fillRect(edge, y + h * 0.9, w * 0.08, h * 0.06);
    }
    ctx.fillStyle = ink;
    ctx.font = font(Math.floor(w * 0.13));
    ctx.fillText("2026", x + w / 2, y + h * 0.29);
    ctx.font = font(Math.floor(w * 0.24), 900);
    ctx.fillText(show.kind, x + w / 2, y + h * 0.49);
    ctx.font = font(Math.floor(w * 0.15));
    ctx.fillStyle = "white";
    ctx.fillText(releaseDate(show.date), x + w / 2, y + h * 0.78);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = "#39374d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#ffda53";
    ctx.font = font(Math.floor(w * 0.3));
    ctx.fillText(String(show.m).padStart(2, "0"), x + w / 2, y + h * 0.43);
    ctx.font = font(Math.floor(w * 0.14));
    ctx.fillStyle = "white";
    ctx.fillText("月新番", x + w / 2, y + h * 0.63);
  }
  ctx.restore();
}

function loadCover(src: string, signal: AbortSignal): Promise<HTMLImageElement | null> {
  if (signal.aborted) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    function finish(ok: boolean) {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
      image.onload = image.onerror = null;
      if (!ok) image.removeAttribute("src");
      resolve(ok ? image : null);
    }
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, 5500);
    signal.addEventListener("abort", cancel, { once: true });
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.onload = () => finish(image.naturalWidth > 0);
    image.onerror = cancel;
    image.src = src;
  });
}

// Draw only the ranking, including offscreen rows, without taking a screenshot
// of navigation, overlays or the other contents of the visitor's screen.
export async function makePoster(rows: Row[], signal: AbortSignal, progress: (n: number) => void) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const plan = layout(ctx, rows);
  const height = plan.end + 326;
  // Bound memory and image dimensions for mobile WebViews.
  canvas.width = Math.min(width, Math.floor(8100 * width / height));
  const scale = canvas.width / width;
  canvas.height = Math.ceil(height * scale);
  ctx.fillStyle = "#fff0c9";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  board(ctx, plan);

  let next = 0, done = 0, missing = 0;
  const deadline = Date.now() + 25000;
  async function drawBatch() {
    while (!signal.aborted && next < plan.cards.length) {
      const card = plan.cards[next++];
      const src = card.show.p;
      const thumb = src.startsWith("https://i0.hdslb.com/") ? src + "@240w_336h_1c.webp" : src;
      let image = null;
      if (!card.show.ticket) {
        if (Date.now() < deadline) image = await loadCover(thumb, signal);
        if (!image && thumb !== src && Date.now() < deadline) image = await loadCover(src, signal);
        if (!image) missing++;
      }
      if (signal.aborted) return;
      cover(ctx!, card, image);
      progress(++done);
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(6, plan.count) }, drawBatch));
    if (signal.aborted) throw new Error("Cancelled");
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error("Export failed")), "image/jpeg", 0.95);
    });
    return { blob, missing };
  } finally {
    canvas.width = canvas.height = 1;
  }
}
