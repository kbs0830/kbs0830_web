import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell, { AdminSection } from "@/features/admin/components/AdminShell";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { RADAR_CSV_KEEP_DAYS, RADAR_TRACK_KEEP_DAYS, dailyHistoryFile, listRadarCsv, listRadarTracks } from "@/features/radar-data/lib/radar-csv";
import { HISTORY_SOURCE, historyDailyFile, listHistoryFiles } from "@/features/radar-data/lib/history";
import RevokeKeyButton from "@/features/admin/components/RevokeKeyButton";
import { listKeys } from "@/features/radar-data/lib/api-keys";
import { twDateTime } from "@/shared/format";

// 站長後台 · 雷達 CSV（2026-12-03）：每小時整點後把上一小時的雷達資料附加進當天的檔案，這裡列出來下載。
export const metadata: Metadata = { title: "雷達 CSV" };

const intro = `自家雷達每小時更新的完整資料：每一架次一列（含飛行階段、跑道、爬升率、機型資料庫、小港時刻表、METAR）、每小時彙總一列。只留 ${RADAR_CSV_KEEP_DAYS} 天；航跡點檔（有座標、只有站長）留 ${RADAR_TRACK_KEEP_DAYS} 天。`;

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="雷達 CSV" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminRadarCsv />
    </Suspense>
  );
}

// Date.now() 不能在元件本體呼叫（React Compiler 的純度檢查），放在元件外的函式
function loadKeys() {
  const now = Date.now();
  return listKeys().map((k) => ({ ...k, state: k.revoked_at ? "已撤銷" : k.expires_at <= now ? "已過期" : "有效" }));
}

const KIND = { flights: "每一架次", hourly: "每小時彙總", tracks: "航跡點（有座標・只有站長）" } as const;

async function AdminRadarCsv() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  const files = [...listRadarCsv(), ...listRadarTracks()];
  const days = [...new Set(files.map((f) => f.date))];
  const history = dailyHistoryFile();
  const keys = loadKeys();
  const hist = listHistoryFiles();
  const histDaily = historyDailyFile();
  return (
    <AdminShell title="雷達 CSV" intro={intro}>
      <AdminSection title="下載" en="Download" count={days.length}>
        {history && (
          <p className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-(--border) pb-2 text-sm">
            <span className="w-28 font-mono text-(--text)">每日歷史</span>
            <a href={`/api/admin/radar-csv?file=${history.name}`} download={`radar-${history.name}`} className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline">
              2026-11-21 起的每日統計（{Math.max(1, Math.round(history.bytes / 1024))} KB・更新 {twDateTime(history.mtimeMs)}）
            </a>
          </p>
        )}
        {days.length === 0 ? (
          <p className="text-sm font-light text-(--muted)">還沒有檔案：整點後才會寫出上一小時（第一份最晚下一個整點出現）。</p>
        ) : (
          <ul className="divide-y divide-(--border) text-sm">
            {days.map((d) => (
              <li key={d} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
                <span className="w-28 font-mono text-(--text)">{d}</span>
                {files
                  .filter((f) => f.date === d)
                  .map((f) => (
                    <a
                      key={f.name}
                      href={`/api/admin/radar-csv?file=${f.name}`}
                      download={`radar-${f.name}`}
                      className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline"
                    >
                      {KIND[f.kind]}（{Math.max(1, Math.round(f.bytes / 1024))} KB・更新 {twDateTime(f.mtimeMs)}）
                    </a>
                  ))}
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
      <AdminSection title="歷史回補（adsb.lol）" en="History" count={hist.length}>
        <p className="mb-2 text-[13px] font-light leading-relaxed text-(--muted)">
          <strong className="font-medium text-(--text)">來源：adsb.lol 公開資料，不是自家接收器。</strong> 授權 ODbL 1.0（註明出處、相同方式分享），高雄周邊（小港機場公開座標為中心、約 150 公里方框），日期與時間都是 UTC。
          {hist.length > 0 && <> 日期範圍 {hist.at(-1)!.date} ～ {hist[0]!.date}（{hist.length} 天）。</>}
          {" "}<a href={HISTORY_SOURCE.url} className="text-(--accent) underline underline-offset-4" rel="noopener noreferrer">adsb.lol</a>
          {" · "}<a href={HISTORY_SOURCE.licenseUrl} className="text-(--accent) underline underline-offset-4" rel="noopener noreferrer">ODbL</a>
          ；用 <code className="font-mono">node scripts/backfill-adsblol.mjs --days N</code> 補，已有的日期跳過。站長版與 nkust 版的差別同其他檔案（nkust 版拿掉 icao24、起降地、最低高度等）。
        </p>
        {hist.length === 0 ? (
          <p className="text-sm font-light text-(--muted)">還沒有回補資料。</p>
        ) : (
          <ul className="divide-y divide-(--border) text-sm">
            {histDaily && (
              <li className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
                <span className="w-28 font-mono text-(--text)">daily</span>
                <a href={`/api/admin/radar-csv?file=${histDaily.name}`} download={`radar-${histDaily.name}`} className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline">
                  歷史每日統計（{Math.max(1, Math.round(histDaily.bytes / 1024))} KB・更新 {twDateTime(histDaily.mtimeMs)}）
                </a>
              </li>
            )}
            {hist.map((f) => (
              <li key={f.name} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
                <span className="w-28 font-mono text-(--text)">{f.date}</span>
                <a href={`/api/admin/radar-csv?file=${f.name}`} download={`radar-${f.name}`} className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline">
                  每一架次・adsb.lol（{Math.max(1, Math.round(f.bytes / 1024))} KB）
                </a>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>
      <AdminSection title="nkust 帳號的 API 金鑰" en="API keys" count={keys.filter((k) => k.state === "有效").length}>
        <p className="mb-2 text-[13px] font-light leading-relaxed text-(--muted)">
          @nkust.edu.tw 的 Google 帳號在 /radar-data 按「產生金鑰」就會出現在這裡（只存雜湊，看不到金鑰本身）。API：/api/v1/radar-data，Authorization: Bearer 金鑰，只有公開版欄位。
        </p>
        {keys.length === 0 ? (
          <p className="text-sm font-light text-(--muted)">還沒有人產生過金鑰。</p>
        ) : (
          <ul className="divide-y divide-(--border) text-sm">
            {keys.map((k) => {
              const state = k.state;
              return (
                <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <span className="min-w-52 text-(--text)">{k.email}</span>
                  <span className="font-mono text-xs text-(--muted)">{k.prefix}…</span>
                  <span className="text-xs text-(--muted)">建立 {twDateTime(k.created_at)}・{k.last_used_at ? `最後使用 ${twDateTime(k.last_used_at)}` : "沒用過"}・到期 {twDateTime(k.expires_at)}</span>
                  <span className={state === "有效" ? "text-xs text-(--accent)" : "text-xs text-(--muted)"}>{state}</span>
                  {state === "有效" && <RevokeKeyButton id={k.id} />}
                </li>
              );
            })}
          </ul>
        )}
      </AdminSection>
      <AdminSection title="欄位" en="Columns">
        <p className="text-[13px] font-light leading-relaxed text-(--muted)">
          UTF-8（含 BOM，Excel 直接開）、逗號分隔、第一列表頭。時間是台灣時間 ISO。架次在整點切開，跨小時的飛機會有兩列（各屬於一個小時）；同一架隔 5 分鐘以上才再收到算新的一筆。
          每一架次：first_seen、last_seen、duration_s、icao24、callsign、registration、aircraft_type、airline_icao、airline_name、operator、origin／destination（IATA、ICAO）、max_alt_ft、min_alt_ft（地面算 0）、max_gs_kt、reports（被收到幾次）、squawk。
          每小時彙總：hour_start、aircraft（不重複幾架）、sessions、commercial_aircraft、peak_concurrent、max／min_alt_ft、max_gs_kt、airlines、types（「代碼:架數」空白分隔）、uptime_pct、polls。
          每日歷史（daily-history.csv，一天一列、舊到新，每天換日補昨天、不受 90 天限制）：date、unique_aircraft、peak_concurrent、uptime_pct、polls、airlines、types（「代碼:架數」空白分隔）、top_airline、top_type、hour_peak_00…23（每小時同時最多幾架）。逐架次資料從 2026-12-03 開始，更早的只有這份每日統計。
          沒有經緯度、距離、方位、涵蓋範圍；但有 ICAO 位址、起降地跟最低高度，不要公開轉貼。
        </p>
      </AdminSection>
    </AdminShell>
  );
}
