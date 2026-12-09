"use client";

import { useMemo, useRef, useState } from "react";
import type { Locale } from "@/shared/i18n/config";
import { useJson } from "@/shared/client/hooks";
import { nf } from "@/shared/format";
import { arcPoints, fitBounds, parseRoutes, unwrapAirports, type PosterAirport } from "@/features/flight-poster/lib/flight-poster";

// 飛行紀錄海報產生器（TODO E8，2026-11-29）：貼上航線 → 在瀏覽器裡畫一張航線海報，可下載 SVG／PNG。資料不上傳。
// 機場座標用 /data/airports.json（OurAirports，跟機場距離工具同一份）。海報是獨立的配色（米白底、藍線），不跟網站深淺色走，下載的圖才會每次一樣。

type Row = [iata: string, name: string, city: string, country: string, lat: number, lon: number];

const EXAMPLE = "TPE-NRT-LAX\nLAX-NRT-TPE\nTPE FUK\nFUK KHH\nKHH ICN\nICN TPE";
const W = 1200;
const MAP_X = 60;
const MAP_W = W - MAP_X * 2;
const HEAD = 150;
const FOOT = 90;
const INK = "#1a1a1a";
const MUTED = "#6b6b6b";
const ACCENT = "#2d5a8e";
const BG = "#fafaf8";
const FONT = "Helvetica, Arial, 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif";

export default function FlightPoster({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const raw = useJson<{ airports: Row[] }>("/data/airports.json");
  const [text, setText] = useState(EXAMPLE);
  const [title, setTitle] = useState("MY FLIGHTS");
  const [sub, setSub] = useState("2026");
  const [pngFailed, setPngFailed] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const db = useMemo<Map<string, PosterAirport> | null>(
    () => (raw && raw !== "error" ? new Map(raw.airports.map(([iata, , , , lat, lon]) => [iata, { iata, lat, lon }])) : null),
    [raw],
  );
  const parsed = useMemo(() => (db ? parseRoutes(text, db) : null), [db, text]);

  const poster = useMemo(() => {
    if (!parsed || parsed.routes.length === 0 || !db) return null;
    // 經度先轉到同一側（跨太平洋的航線才不會被切成兩半），之後弧線跟點都用轉好的經度
    const airports = unwrapAirports(parsed.airports);
    const at = new Map(airports.map((a) => [a.iata, a]));
    const arcs = parsed.routes.map((r) => ({ r, pts: arcPoints(at.get(r.a)!, at.get(r.b)!) }));
    const bounds = fitBounds([...arcs.flatMap((a) => a.pts), ...airports]);
    const midLat = (bounds.north + bounds.south) / 2;
    const cos = Math.cos((midLat * Math.PI) / 180);
    const lonSpan = (bounds.east - bounds.west) * cos;
    const latSpan = bounds.north - bounds.south;
    // 地圖高度照比例，但限制在 0.45～1.1 倍寬（太扁或太高的海報不好看）
    const mapH = Math.round(Math.min(MAP_W * 1.1, Math.max(MAP_W * 0.45, (MAP_W * latSpan) / lonSpan)));
    const scale = Math.min(MAP_W / lonSpan, mapH / latSpan);
    const offX = (MAP_W - lonSpan * scale) / 2;
    const offY = (mapH - latSpan * scale) / 2;
    const project = (p: { lat: number; lon: number }) => ({ x: MAP_X + offX + (p.lon - bounds.west) * cos * scale, y: HEAD + offY + (bounds.north - p.lat) * scale });
    const maxCount = Math.max(...parsed.routes.map((r) => r.count));
    // 標籤：位置太近的只標先出現的那個，避免擠成一團
    const dots = airports.map((a) => ({ a, ...project(a) }));
    const labelled: { x: number; y: number }[] = [];
    const labels = dots.map((d) => {
      const show = labelled.every((l) => Math.hypot(l.x - d.x, l.y - d.y) > 34);
      if (show) labelled.push(d);
      return show;
    });
    return { arcs: arcs.map(({ r, pts }) => ({ r, d: pts.map((p, i) => `${i ? "L" : "M"}${project(p).x.toFixed(1)} ${project(p).y.toFixed(1)}`).join(" ") })), dots, labels, mapH, maxCount, project };
  }, [parsed, db]);

  const height = poster ? HEAD + poster.mapH + FOOT : 0;

  const svgString = () => {
    const el = svgRef.current;
    if (!el) return "";
    const clone = el.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(W));
    clone.setAttribute("height", String(height));
    return new XMLSerializer().serializeToString(clone);
  };
  const save = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const downloadSvg = () => save(new Blob([svgString()], { type: "image/svg+xml;charset=utf-8" }), "flight-poster.svg");
  const downloadPng = async () => {
    const svgUrl = URL.createObjectURL(new Blob([svgString()], { type: "image/svg+xml;charset=utf-8" }));
    setPngFailed(false);
    try {
      const img = new Image();
      img.src = svgUrl;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = W * 2;
      canvas.height = height * 2;
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("toBlob");
      save(blob, "flight-poster.png");
    } catch {
      setPngFailed(true);
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  const field = "w-full bg-transparent border-b border-(--border) focus:border-(--accent) outline-hidden py-2 text-base font-light text-(--text) placeholder:text-(--muted) transition-colors";
  const btn = "inline-flex items-center min-h-11 px-4 text-sm font-light text-(--accent) border border-(--border) rounded-sm hover:border-(--accent) transition-colors disabled:opacity-40 disabled:hover:border-(--border)";
  // 主要動作（下載 PNG）：實心按鈕，SVG 是次要（框線）
  const btnPrimary = "inline-flex items-center min-h-11 px-5 text-sm font-normal text-(--bg) bg-(--accent) border border-(--accent) rounded-sm hover:opacity-90 transition-opacity disabled:opacity-40";

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="space-y-5">
        <div>
          <label htmlFor="poster-routes" className="block text-[11px] text-(--muted) font-mono tracking-wide mb-1">
            {en ? "Routes (one per line, 3-letter airport codes)" : "航線（一行一條，機場三碼）"}
          </label>
          <textarea
            id="poster-routes"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            spellCheck={false}
            className="w-full bg-transparent border border-(--field-border) focus:border-(--accent) outline-hidden rounded-sm p-3 text-base font-mono text-(--text) transition-colors"
            placeholder={"TPE-NRT\nNRT-LAX"}
          />
          <p className="text-[11px] text-(--muted) font-light mt-1 leading-relaxed">
            {en ? "Three or more codes on a line is a multi-leg trip (TPE-NRT-LAX is two legs). Spaces, commas, - and → all work as separators. Round trips count as one route, and the more often you fly it the thicker the line." : "一行寫三個以上＝連續飛（TPE-NRT-LAX 是兩段）。空白、逗號、-、→ 都可以當分隔。來回算同一條、飛越多次線越粗。"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="poster-title" className="block text-[11px] text-(--muted) font-mono tracking-wide">
              {en ? "Title" : "標題"}
            </label>
            <input id="poster-title" value={title} maxLength={28} onChange={(e) => setTitle(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="poster-sub" className="block text-[11px] text-(--muted) font-mono tracking-wide">
              {en ? "Subtitle" : "副標"}
            </label>
            <input id="poster-sub" value={sub} maxLength={28} onChange={(e) => setSub(e.target.value)} className={field} />
          </div>
        </div>
        {parsed && parsed.unknown.length > 0 && (
          <p role="status" className="text-xs text-(--warn) font-light leading-relaxed">
            {en ? `Codes not found: ${parsed.unknown.join(", ")} (misspelled, or no scheduled flights). The rest are drawn as usual.` : `找不到這些代碼：${parsed.unknown.join("、")}（拼錯，或沒有定期航班）。其餘照畫。`}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={btnPrimary} onClick={() => void downloadPng()} disabled={!poster}>
            {en ? "Download PNG" : "下載 PNG"}
          </button>
          <button type="button" className={btn} onClick={downloadSvg} disabled={!poster}>
            {en ? "Download SVG" : "下載 SVG"}
          </button>
        </div>
        {pngFailed && (
          <p role="status" className="text-xs text-(--warn) font-light leading-relaxed">
            {en ? "This browser can't produce a PNG; use \"Download SVG\" instead (a vector file that stays sharp at any size)." : "這個瀏覽器轉不出 PNG，改用「下載 SVG」（向量檔，放大也清楚）。"}
          </p>
        )}
        <p className="text-[11px] text-(--muted) font-light leading-relaxed">{en ? "Everything is calculated and drawn in your browser; your routes are never uploaded anywhere." : "全部在你的瀏覽器裡算跟畫，航線不會上傳到任何地方。"}</p>
      </div>

      <div className="min-w-0" aria-busy={raw === null}>
        {raw === "error" ? (
          <p className="text-sm text-(--muted) font-light">{en ? "Couldn't load the airport data. Refresh and try again." : "機場資料下載失敗，重新整理再試一次。"}</p>
        ) : !poster || !parsed ? (
          <div className="border border-(--border) rounded-sm p-10 text-sm text-(--muted) font-light text-center">
            {raw === null ? (en ? "Loading airport data…" : "載入機場資料中…") : en ? "Paste at least one route and the poster appears here." : "貼上至少一條航線，這裡會出現海報。"}
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${height}`}
            role="img"
            aria-label={en ? `${title} ${sub}: ${parsed.airports.length} airports, ${parsed.routes.length} routes, ${nf.format(Math.round(parsed.totalKm))} km` : `${title} ${sub}：${parsed.airports.length} 個機場、${parsed.routes.length} 條航線、${nf.format(Math.round(parsed.totalKm))} 公里`}
            className="w-full h-auto border border-(--border) rounded-sm"
          >
            <rect width={W} height={height} fill={BG} />
            <text x={MAP_X} y={78} fontSize={46} letterSpacing={6} fill={INK} fontFamily={FONT} fontWeight={300}>
              {title.toUpperCase()}
            </text>
            <text x={MAP_X} y={116} fontSize={22} letterSpacing={4} fill={MUTED} fontFamily={FONT}>
              {sub}
            </text>
            <rect x={MAP_X} y={HEAD} width={MAP_W} height={poster.mapH} fill="none" stroke="#d8d4cc" strokeWidth={1} />
            {poster.arcs.map(({ r, d }) => (
              <path key={`${r.a}-${r.b}`} d={d} fill="none" stroke={ACCENT} strokeOpacity={0.35 + 0.5 * (r.count / poster.maxCount)} strokeWidth={1.2 + 2.2 * (r.count / poster.maxCount)} strokeLinecap="round" />
            ))}
            {poster.dots.map((d, i) => (
              <g key={d.a.iata}>
                <circle cx={d.x} cy={d.y} r={4.5} fill={BG} stroke={ACCENT} strokeWidth={2} />
                {poster.labels[i] && (
                  <text x={d.x + 9} y={d.y - 8} fontSize={15} letterSpacing={1.5} fill={INK} fontFamily={FONT}>
                    {d.a.iata}
                  </text>
                )}
              </g>
            ))}
            <text x={MAP_X} y={HEAD + poster.mapH + 52} fontSize={20} letterSpacing={2} fill={INK} fontFamily={FONT}>
              {`${parsed.flights} FLIGHTS  ·  ${parsed.airports.length} AIRPORTS  ·  ${nf.format(Math.round(parsed.totalKm))} KM`}
            </text>
            <text x={W - MAP_X} y={HEAD + poster.mapH + 52} fontSize={14} letterSpacing={2} fill={MUTED} fontFamily={FONT} textAnchor="end">
              {en ? "kbs0830.com/en/tools/flight-poster" : "kbs0830.com/tools/flight-poster"}
            </text>
          </svg>
        )}
      </div>
    </div>
  );
}
