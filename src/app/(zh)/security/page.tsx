import type { Metadata } from "next";
import DotList from "@/shared/ui/DotList";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { OWNER_NAME, REPO_URL, SECURITY_EMAIL } from "@/shared/site/site";

// 安全回報（2026-11-29）：/.well-known/security.txt（RFC 9116）的 Policy 指到這頁。
// 聯絡信箱跟 security.txt 一樣用 SECURITY_EMAIL（2026-11-23 使用者指定系統信箱，TODO B8）。
// 「已經做的防護」只列外面本來就看得到的（回應標頭、公開 repo 裡的做法），不寫內網、後台的細節。
// 「善意測試不追究」（safe harbor）：使用者 2026-11-30 決定加上。只承諾站長自己做得到的事，不替 Cloudflare 等第三方或法律做保證。
export const metadata: Metadata = withShare({
  title: `安全回報 · Security — ${OWNER_NAME}`,
  description: `發現 ${OWNER_NAME} 個人網站（kbs0830.com）的安全問題怎麼回報：聯絡方式、範圍、測試時請遵守的規則。這是個人網站，沒有漏洞獎金。`,
  alternates: { canonical: "/security" },
});

const mail = (
  <a href={`mailto:${SECURITY_EMAIL}`} className={textLink}>
    {SECURITY_EMAIL}
  </a>
);

const sections: PolicySection[] = [
  {
    id: "report",
    zh: "怎麼回報",
    en: "How to report",
    body: (
      <>
        <p>
          寫信到 {mail}，標題寫「安全回報」。請附上：
        </p>
        <BulletList
          items={["哪個網址或哪個功能", "怎麼重現（步驟、請求內容）", "你認為可能造成什麼影響"]}
        />
        <p>
          中文、英文、日文都可以。同樣的聯絡方式也寫在 <Ext href="/.well-known/security.txt">/.well-known/security.txt</Ext>（RFC 9116）。
          請先不要公開，給我時間修好。
        </p>
      </>
    ),
  },
  {
    id: "scope",
    zh: "範圍",
    en: "Scope",
    body: (
      <>
        <p>歡迎回報的：</p>
        <BulletList
          items={[
            <><Code>kbs0830.com</Code> 的頁面與 API（<Code>/api</Code>、<Code>/api/v1</Code>、<Code>/mcp</Code>）。</>,
            <>站長後台 <Code>/admin</Code> 的門禁：沒登入卻看得到後台內容。</>,
            <>網站的原始碼（<Ext href={REPO_URL}>GitHub 上公開</Ext>）裡的問題，例如不小心寫進去的金鑰。</>,
            "隱私問題：網站收了隱私權聲明沒寫的資料，或洩漏了不該公開的資訊。",
          ]}
        />
        <p>不在範圍內的：</p>
        <BulletList
          items={[
            "Cloudflare、GitHub、Spotify 這些服務本身的問題（請回報給它們）。",
            "需要大量請求才能測的問題（阻斷服務、灌流量）。",
            "社交工程、釣魚、實體接觸站長的設備。",
            "自動掃描工具產生、沒有實際影響的報告（例如只是缺少某個標頭）。",
          ]}
        />
      </>
    ),
  },
  {
    id: "rules",
    zh: "測試時請遵守",
    en: "Testing rules",
    body: (
      <BulletList
        items={[
          "這個網站跑在一台家用電腦上：請不要做阻斷服務測試，也不要用掃描器大量打。",
          "只用你自己的連線跟資料測試；不要讀取、修改、刪除不屬於你的資料。",
          "進得去不該進的地方（例如後台）時，請停下來回報，不要繼續往裡面看。",
          "不要在「問我」、回饋、統計這些功能裡大量送出測試資料。",
        ]}
      />
    ),
  },
  {
    id: "safe-harbor",
    zh: "善意測試不追究",
    en: "Safe harbor",
    body: (
      <>
        <p>只要你遵守上面的範圍跟測試規則、發現問題就回報，並且在修好之前不公開：</p>
        <BulletList
          items={[
            "我把這樣的測試當成經過我同意的，不會對你提告，也不會向警方或其他單位檢舉。",
            "如果有其他人因為這次測試找上你，我會說明你是照這份規則做的。",
            "不確定某件事算不算在範圍內，先寫信問我，問了不算違規。",
          ]}
        />
        <p className="text-(--muted)">
          這是我（站長）個人的承諾，只能代表我自己；Cloudflare、GitHub 這些第三方的規則跟法律規定，不在我能保證的範圍內。
        </p>
      </>
    ),
  },
  {
    id: "after",
    zh: "收到之後",
    en: "What happens next",
    body: (
      <p>
        我會回信確認收到，修好之後告訴你。這是個人網站，<strong className="font-normal">沒有漏洞獎金</strong>；如果你願意，修好後可以在這頁列出你的名字致謝。
      </p>
    ),
  },
  {
    id: "measures",
    zh: "已經做的防護",
    en: "Current measures",
    body: (
      <>
        <p>讓回報的人知道哪些已經有了（都是從外面看得到的做法）：</p>
        <BulletList
          items={[
            "全站 HTTPS，並送出 HSTS（強制瀏覽器只用 HTTPS）。",
            "Content-Security-Policy 強制模式：只允許自己網域的程式，加上 Cloudflare Web Analytics；禁止被別的網站用 iframe 嵌入。違規會自動回報。",
            "站長後台由 Cloudflare Access 擋在外面，伺服器自己再驗一次登入憑證（不是只靠 Cloudflare）。",
            "收資料的 API 都有大小上限；「問我」、搜尋、文章回饋、訪客統計另外有每個 IP 的次數限制。AI 爬蟲檢查工具會先確認對方是公開網路上的主機，才去讀它的 robots.txt。",
            "套件更新由 Renovate 自動開 PR，試跑通過才合併。",
          ]}
        />
        <p>
          資料收集的部分見 <In href="/privacy">隱私權聲明</In>。
        </p>
      </>
    ),
  },
];

export default function SecurityPage() {
  return (
    <PolicyPage
      href="/security"
      eyebrow="Security"
      title={<DotList items={["安全回報", "Security"]} />}
      intro="發現這個網站的漏洞或安全問題，請告訴我。下面是回報方式、範圍，跟測試時請遵守的規則。"
      updated="2026-11-30"
      sections={sections}
    />
  );
}
