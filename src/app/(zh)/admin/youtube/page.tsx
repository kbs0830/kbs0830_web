import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { whoIsAdmin } from "@/features/admin/lib/auth";
import AdminShell from "@/features/admin/components/AdminShell";
import AdminView from "@/features/admin/components/AdminView";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import PageShell from "@/shared/layout/PageShell";
import { youtubeModel } from "@/features/admin/lib/youtube-view";

// 站長後台 · YouTube（2026-11-29）：雷達週報短片的成效、YouTube 帶了多少人來網站。資料每小時更新（scripts/lib/youtube.js）。
export const metadata: Metadata = { title: "YouTube" };

const intro = "直播與雷達週報 Shorts 12/09 起暫停（資料與程式都留著）。頻道數字、每支影片的觀看、從 YouTube 點進網站的人數照樣每小時更新。";

export default function Page() {
  return (
    <Suspense fallback={<PageShell compact eyebrow="站長後台 · Admin" title="YouTube" intro={intro}><LoadingBlock /></PageShell>}>
      <AdminYoutube />
    </Suspense>
  );
}

async function AdminYoutube() {
  await connection();
  if (!(await whoIsAdmin(await headers()))) notFound();
  return (
    <AdminShell title="YouTube" intro={intro}>
      <AdminView model={youtubeModel()} />
    </AdminShell>
  );
}
