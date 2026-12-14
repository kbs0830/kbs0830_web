"use client";

import { useEffect, useState } from "react";
import { isTyping } from "@/shared/client/is-typing";
import { EMAIL, GITHUB_URL } from "@/shared/site/site";
import Modal from "@/shared/ui/Modal";
import { useLocale } from "@/shared/client/use-locale";
import type { Locale } from "@/shared/i18n/config";

// 數字鍵 ＝ 首頁區塊編號（2026-12-08 第二輪：01 Work／02 About／03 Tools／04 Blog／05 Contact；12/07 第二批時 Tools 在 About 前面）。
// 日文首頁沒有最新記事，聯絡先是 04；英文、中文首頁一樣
// 2026-12-14：中英文首頁桌機（lg 以上）多一個 02 Live（#live），後面的編號各加 1；手機 #live 是 display:none → 按鍵時濾掉，1～5 照舊
const sectionKeys: Record<Locale, string[]> = {
  "zh-Hant": ["portfolio", "live", "about", "tools", "blog", "contact"],
  en: ["portfolio", "live", "about", "tools", "blog", "contact"],
  ja: ["portfolio", "about", "tools", "contact"],
};

const shortcuts = [
  { key: "Ctrl K", desc: "快速跳轉：搜尋頁面、作品、文章（每一頁都能用）" },
  { key: "1–6", desc: "跳轉至 製作物 / Live（寬螢幕）/ 自己紹介 / 工具 / 記事 / 連絡先" },
  { key: "G", desc: "開啟 GitHub" },
  { key: "E", desc: "寄一封信" },
  { key: "`", desc: "呼出終端機模式" },
  { key: "?", desc: "顯示 / 隱藏這個提示" },
];

// 英文首頁（/en，2026-12-01 雙語版）：終端機模式還沒有英文版、英文首頁沒放，所以少一條
const shortcutsEn = [
  { key: "Ctrl K", desc: "Quick jump: search pages, projects and posts (works on every page)" },
  { key: "1–6", desc: "Jump to Work / Live (wide screens) / About / Tools / Blog / Contact" },
  { key: "G", desc: "Open GitHub" },
  { key: "E", desc: "Send me an email" },
  { key: "?", desc: "Show / hide this help" },
];

// 日文首頁（/ja，2026-12-02）
const shortcutsJa = [
  { key: "Ctrl K", desc: "クイック移動：ページを検索（どのページでも使えます）" },
  { key: "1–4", desc: "製作物 / 自己紹介 / ツール / 連絡先へ移動" },
  { key: "G", desc: "GitHub を開く" },
  { key: "E", desc: "メールを送る" },
  { key: "?", desc: "このヘルプの表示／非表示" },
];

export default function KeyboardShortcuts() {
  const [showHelp, setShowHelp] = useState(false);
  const locale = useLocale();
  const en = locale === "en";
  const ja = locale === "ja";

  // Esc 關閉由 <dialog> 原生處理
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping()) return;

      const key = e.key.toLowerCase();
      if (key === "?") setShowHelp((v) => !v);
      else if (key === "g") window.open(GITHUB_URL, "_blank", "noopener,noreferrer");
      else if (key === "e") window.location.href = `mailto:${EMAIL}`;
      else if (/^[1-9]$/.test(key)) {
        // 看不到的區塊（手機的 #live、別頁沒有的 id）不算號
        const shown = sectionKeys[locale].map((id) => document.getElementById(id)).filter((el) => el !== null && el.getClientRects().length > 0);
        shown[Number(key) - 1]?.scrollIntoView({ behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    // 給 E2E 用的「已經可以互動」標記（e2e/helpers.ts gotoReady）：同一次 commit 的
    // passive effects 會一起跑，這裡執行時 TerminalMode/KonamiEgg 的鍵盤監聽也都掛好了。
    // 測試如果 goto 完馬上按鍵，按鍵可能比 hydration 早到、直接被丟掉。
    document.documentElement.dataset.hydrated = "";
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [locale]);

  return (
    <Modal open={showHelp} onClose={() => setShowHelp(false)} label={ja ? "キーボードショートカット" : en ? "Keyboard shortcuts" : "鍵盤快捷鍵"} className="w-[calc(100%-3rem)] max-w-sm">
      <div className="p-6 border border-(--border) rounded-sm bg-(--surface)">
        <p className="text-xs tracking-[0.25em] text-(--accent) uppercase mb-5 font-mono">
          Keyboard Shortcuts
        </p>
        <div className="space-y-3">
          {(ja ? shortcutsJa : en ? shortcutsEn : shortcuts).map((s) => (
            <div key={s.key} className="flex items-center gap-4">
              <kbd className="shrink-0 min-w-[2.5rem] text-center px-2 py-1 text-[11px] text-(--accent) border border-(--accent-lt) bg-(--accent-lt) rounded-sm font-mono">
                {s.key}
              </kbd>
              <span className="text-sm font-light text-(--muted)">{s.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
