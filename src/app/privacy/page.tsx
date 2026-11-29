import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import SectionHeading from "@/components/ui/SectionHeading";
import BulletList from "@/components/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/lib/site/site";

// 隱私權政策（2026-11-29）：Google OAuth 同意畫面（YouTube Analytics 授權）要求有一個公開的隱私權政策網址。
// ⚠️ 這頁寫的每一句都要跟程式實際做的事一致：訪客統計見 lib/stats/visit-detail.ts（只存彙總）、/ask 紀錄見 lib/ai/ask-log.ts（90 天）。
//    以後新增收集資料的功能（表單、登入、第三方追蹤）要回來改這頁。
export const metadata: Metadata = withShare({
  title: `隱私權政策 · Privacy — ${OWNER_NAME}`,
  description: `${OWNER_NAME} 個人網站收集什麼、不收集什麼：訪客統計只存彙總數字、不用 cookie；/ask 的提問保留 90 天；站長用 YouTube Analytics 唯讀讀取自己頻道的報表。`,
  alternates: { canonical: "/privacy" },
});

export default function PrivacyPage() {
  return (
    <PageShell eyebrow="Privacy" title={<>隱私權政策 &nbsp;·&nbsp; Privacy</>} intro="這是個人網站，不賣東西、不放廣告、不追蹤你。下面是實際收集的資料。">
      <div className="space-y-10 text-[15px] sm:text-sm font-light leading-[1.9] sm:leading-relaxed text-(--text)">
        <section>
          <SectionHeading en="Visitor statistics">訪客統計</SectionHeading>
          <BulletList
            items={[
              "只存「分類 → 次數」：哪個頁面被看了幾次、從哪個網站連來、哪個國家、手機或電腦、什麼瀏覽器。",
              "不記 IP、不記完整的瀏覽器識別字串、不記完整網址與網址參數。",
              "不使用 cookie，也不送出任何個人識別碼；「來過沒」只存在你自己的瀏覽器裡，網站收不到。",
              "網站經過 Cloudflare：它作為網路服務商會處理連線（含 IP）並提供流量彙總；細節見 Cloudflare 的隱私權政策。",
            ]}
          />
        </section>

        <section>
          <SectionHeading en="Ask">「問我」的提問</SectionHeading>
          <p>
            在 /ask 輸入的問題會由跑在站長自己電腦上的本地 AI 回答，<strong className="font-normal">不會送到雲端 AI 服務</strong>。問題與回答會記錄起來給站長檢查回答品質，
            保留 90 天（最多 2000 筆），只有站長看得到。請不要在裡面輸入個人隱私資料。
          </p>
        </section>

        <section>
          <SectionHeading en="Your browser">存在你瀏覽器的東西</SectionHeading>
          <p>只有顯示偏好（深色／淺色模式）等小設定，存在你瀏覽器的本機儲存空間，不會傳給網站。</p>
        </section>

        <section>
          <SectionHeading en="YouTube">站長的 YouTube 頻道資料</SectionHeading>
          <p>
            站長把雷達週報等影片發布在自己的 YouTube 頻道，並用 YouTube Data API 與 YouTube Analytics API（唯讀權限）讀取
            <strong className="font-normal">自己頻道</strong>的觀看數、觀看時間、流量來源等報表，顯示在只有站長能看的後台。
            這個網站不讀取、不儲存任何訪客或其他 YouTube 使用者的資料，也不會把這些報表提供給第三方。
            站長可隨時在 Google 帳戶的「第三方存取權」撤銷授權。使用 YouTube 服務也適用
            <a href="https://policies.google.com/privacy" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)"> Google 隱私權政策</a>。
          </p>
        </section>

        <section>
          <SectionHeading en="Contact">聯絡</SectionHeading>
          <p>
            想看、更正或刪除跟你有關的資料，寫信到{" "}
            <a href={`mailto:${EMAIL}`} className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              {EMAIL}
            </a>
            。這份政策如果有變動，會直接更新這一頁。
          </p>
        </section>
      </div>
    </PageShell>
  );
}
