"use client";

import { useState } from "react";
import { distanceText, nearestWithBikes, type NearRow } from "@/features/kaohsiung-transit-live/lib/khh-bike";

// 「離我最近、現在有車的站」。使用者按了按鈕才會要定位（不會自動要）；定位座標只在這個瀏覽器裡跟站點清單比對，
// 不會送到伺服器：呼叫的 /api/transit/kaohsiung-bikes 沒有任何參數，回的是全市清單。
type Result = { name: string; m: number; rent: number }[];
type State = { kind: "idle" } | { kind: "busy" } | { kind: "done"; rows: Result } | { kind: "error"; msg: string };

export default function NearMe() {
  const [st, setSt] = useState<State>({ kind: "idle" });

  async function run() {
    if (!("geolocation" in navigator)) return setSt({ kind: "error", msg: "這個瀏覽器不支援定位。" });
    setSt({ kind: "busy" });
    try {
      const pos = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }));
      const res = await fetch("/api/transit/kaohsiung-bikes", { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw new Error("data");
      }
      const j = (await res.json()) as { rows: NearRow[] };
      const near = nearestWithBikes(j.rows, pos.coords.latitude, pos.coords.longitude, 5);
      setSt({ kind: "done", rows: near.map((r) => ({ name: r.name, m: r.m, rent: r.rent })) });
    } catch (e) {
      const code = (e as GeolocationPositionError)?.code;
      setSt({ kind: "error", msg: code === 1 ? "沒有取得定位權限。想用的話請在瀏覽器網址列允許定位，再按一次。" : e instanceof Error && e.message === "data" ? "站況資料暫時讀不到，晚點再試。" : "定位失敗，晚點再試。" });
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void run()}
        disabled={st.kind === "busy"}
        data-track="khh-near-me"
        className="min-h-11 rounded-sm border border-(--accent) bg-(--accent-light) px-4 text-sm font-light text-(--accent) transition-colors hover:bg-(--bg) disabled:opacity-60"
      >
        {st.kind === "busy" ? "定位中…" : "用我現在的位置找最近有車的站"}
      </button>
      <p className="mt-2 text-xs font-light text-(--muted)">按了才會問定位。位置只在你的瀏覽器裡計算，不會傳到這個網站的伺服器。</p>
      <div aria-live="polite" className="mt-4">
        {st.kind === "error" && <p className="text-sm font-light text-(--text)">{st.msg}</p>}
        {st.kind === "done" &&
          (st.rows.length === 0 ? (
            <p className="text-sm font-light text-(--text)">3 公里內沒有現在有車的 YouBike 站（這份資料只涵蓋高雄市）。</p>
          ) : (
            <ol className="divide-y divide-(--border) border-y border-(--border)">
              {st.rows.map((r) => (
                <li key={r.name} className="flex items-baseline justify-between gap-4 py-2.5">
                  <span className="min-w-0 text-sm font-light text-(--text) [overflow-wrap:anywhere]">{r.name}</span>
                  <span className="shrink-0 font-mono text-xs text-(--muted) tabular-nums">
                    {distanceText(r.m)}・可借 <b className="font-normal text-(--text)">{r.rent}</b>
                  </span>
                </li>
              ))}
            </ol>
          ))}
      </div>
    </div>
  );
}
