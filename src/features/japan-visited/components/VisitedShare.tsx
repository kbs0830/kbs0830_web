"use client";

import { useState, useSyncExternalStore } from "react";
import CardDownload from "@/shared/tool-kit/CardDownload";
import CopyText from "@/shared/tool-kit/CopyText";
import type { Level, Summary, TwView } from "@/features/japan-visited/lib/model";
import VisitedCard, { CARD_ID } from "./VisitedCard";

// 分享：圖卡預覽＋下載 PNG、複製分享連結（?v= 編碼，打開就是同一張地圖）、手機的系統分享選單（有 navigator.share 才出現）。
// 暱稱只存在這台裝置（localStorage），按了分享才會跟著網址出去；不填就寫「我的」。

const noop = () => () => {};

export default function VisitedShare({ visits, s, tw, name, url, readOnly, onName }: { visits: readonly Level[]; s: Summary; tw: TwView; name: string; url: string; readOnly: boolean; onName: (raw: string) => void }) {
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === "function", () => false);
  const [shareErr, setShareErr] = useState(false);
  // 輸入中的字（打字時不要被 cleanName 的 trim 吃掉空白）；沒在打字就顯示存好的暱稱
  const [draft, setDraft] = useState<string | null>(null);
  const text = `我的日本踏破地圖：${s.visited} / 47 縣，${s.tier.title}`;
  const share = async () => {
    try {
      setShareErr(false);
      await navigator.share({ title: "日本 47 都道府縣踏破地圖", text, url });
    } catch (e) {
      // 使用者自己關掉分享選單（AbortError）不算失敗
      if (!(e instanceof DOMException && e.name === "AbortError")) setShareErr(true);
    }
  };

  return (
    <section aria-labelledby="visited-share-title" className="mt-14">
      <h2 id="visited-share-title" className="font-serif text-xl text-(--text)">
        分享圖 · Share
      </h2>
      <div className="mt-4 grid gap-8 sm:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <VisitedCard visits={visits} s={s} tw={tw} name={name} />
        <div className="flex flex-col gap-5">
          {!readOnly && (
            <label className="flex flex-col gap-1.5 text-sm font-light text-(--text)">
              暱稱（會寫在圖上與分享連結裡，可以不填）
              <input
                type="text"
                value={draft ?? name}
                maxLength={12}
                placeholder="例：阿明"
                onChange={(e) => {
                  setDraft(e.target.value);
                  onName(e.target.value);
                }}
                onBlur={() => setDraft(null)}
                className="min-h-11 max-w-xs rounded-sm border border-(--field-border) bg-transparent px-3 text-base text-(--text) hover:border-(--accent) focus:border-(--accent) focus:outline-hidden"
              />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {/* CardDownload 本身只有 32px 高：這裡撐到 44px（手機觸控範圍），不改共用元件 */}
            <span className="contents [&>button]:min-h-11 [&>button]:px-4 [&>button]:text-base sm:[&>button]:text-sm">
              <CardDownload svgId={CARD_ID} file={`japan-visited-${s.visited}`} width={1080} height={1350} />
            </span>
            <CopyText text={url} label="複製分享連結" />
            {canShare && (
              <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-4 text-base text-(--muted) transition-colors hover:border-(--accent) hover:text-(--accent) sm:text-sm">
                {shareErr ? "分享失敗，改用複製連結" : "分享…"}
              </button>
            )}
          </div>
          <p className="text-xs font-light leading-relaxed text-(--muted)">
            連結裡只有 47 縣的狀態{name ? "與暱稱" : ""}（約 16 個字元），沒有其他資料；這個網站不會存你的地圖，紀錄只在這台裝置的瀏覽器裡。圖卡是 1080×1350（4:5），可以直接貼 IG、Threads。
          </p>
          <p className="break-all font-mono text-xs text-(--muted)" data-testid="visited-url">
            {url}
          </p>
        </div>
      </div>
    </section>
  );
}
