import type { Metadata } from "next";
import { OWNER_NAME } from "@/lib/site/site";
import SiteDocument from "@/components/layout/SiteDocument";
import NotFound from "./(zh)/not-found";
import "./globals.css";

// 對不到任何路由的網址（2026-12-01 雙語版，待辦 A4）：網站分成中文 (zh)、英文 en 兩個 root layout 之後，
// 沒有一個共同的 layout 可以包 404，Next 要用這個檔案（next.config.ts 的 experimental.globalNotFound）。
// 它不經過任何 layout，所以整份 HTML 自己來（SiteDocument：主題、字型、全站小元件跟一般頁面一樣）。
// 頁面內容沿用 (zh)/not-found.tsx（本來就是中英雙語）；程式裡呼叫 notFound() 的情況照舊由各自的 not-found.tsx 處理。
export const metadata: Metadata = {
  title: `迷子 · Page Not Found — ${OWNER_NAME}`,
};

export default function GlobalNotFound() {
  return (
    <SiteDocument lang="zh-Hant" skipLabel="跳到主要內容">
      <NotFound />
    </SiteDocument>
  );
}
