import type { FaqItem } from "@/shared/registry/faq-sources";
import { CF_TUNNEL, MS_TASK } from "@/shared/registry/faq-sources";

export const CSP_FAQ: FaqItem[] = [
  {
    q: "CSP 的 unsafe-inline 為什麼有風險？",
    a: "script-src 加了 'unsafe-inline'，XSS 注入的行內腳本照樣會被放行，CSP 就幾乎擋不到東西。寫成 *、整個 https:，或沒加路徑的公共 CDN，也有同樣的問題。",
  },
  {
    q: "工具說沒有風險，代表我的 CSP 安全嗎？",
    a: "不代表。工具只看「寫法」，不會連線檢查網址是否存在，也不知道你的網站實際載入了什麼。",
  },
  {
    q: "要怎麼安全地收緊 CSP？",
    a: "先用 Content-Security-Policy-Report-Only 收違規報告、把誤擋的來源補進去，再切成會真的擋的正式標頭。框架（例如 Next.js 的行內腳本）有時必須先接受某些寫法。",
  },
  {
    q: "貼上的 CSP 會被送出去嗎？",
    a: "不會，全部在你的瀏覽器裡比對。",
  },
  {
    q: "Cloudflare Tunnel 的 ingress 最後一條要寫什麼？",
    a: "有 ingress 的設定檔必須以 catch-all 規則（沒有 hostname 也沒有 path）收尾，不然 cloudflared 會報錯。",
    source: CF_TUNNEL,
  },
  {
    q: "Tunnel 的 hostname 可以用萬用字元嗎？",
    a: "可以，但官方只支援開頭的 *.example.com，不能寫在中間。",
    source: CF_TUNNEL,
  },
  {
    q: "warp-routing 還能用嗎？",
    a: "cloudflared 2023.9.0 起不再支援 config.yml 裡的 warp-routing。",
    source: CF_TUNNEL,
  },
  {
    q: "怎麼在機器上驗證 Tunnel 設定？",
    a: "執行 cloudflared tunnel ingress validate；要看某個網址會比對到第幾條規則，用 cloudflared tunnel ingress rule https://你的網址。",
    source: CF_TUNNEL,
  },
  {
    q: "Windows 工作排程器的工作為什麼跑 3 天就自己停了？",
    a: "XML 裡沒有寫 ExecutionTimeLimit 時，預設是 72 小時，到了就會被停止（手動「執行」不受這個限制）。常駐的程式要設成 PT0S（不限時間）。",
    qEn: "Why does my Task Scheduler task stop by itself after 3 days?",
    aEn: "When ExecutionTimeLimit is missing from the XML, the default is 72 hours, and the task is stopped when it is reached (running it manually is not subject to the limit). Long-running programs need PT0S (no limit).",
    source: MS_TASK,
  },
  {
    q: "怎麼取得工作排程器的 XML？",
    a: "在工作排程器裡對工作按右鍵選「匯出」，或用命令列執行 schtasks /query /tn \"工作名稱\" /xml，把輸出貼進工具。",
    qEn: "How do I get a task's XML?",
    aEn: "In Task Scheduler, right-click the task and choose Export, or run schtasks /query /tn \"TaskName\" /xml on the command line, and paste the output into the tool.",
  },
  {
    q: "RestartOnFailure 的 Interval、Count 有什麼範圍？",
    a: "依微軟文件，Interval 要在 1 分鐘到 31 天之間，Count 是 1 到 255 的整數；超出範圍工具會標成錯誤。",
    qEn: "What range do RestartOnFailure's Interval and Count accept?",
    aEn: "According to Microsoft's documentation, Interval must be between 1 minute and 31 days and Count an integer from 1 to 255; the tool flags anything outside that as an error.",
    source: MS_TASK,
  },
  {
    q: "貼上的 XML 會被上傳嗎？",
    a: "不會，全部在你的瀏覽器裡解析。工具只做解讀，不會改動你的工作。",
    qEn: "Is the XML I paste uploaded?",
    aEn: "No. It is parsed entirely in your browser, and the tool only explains it; it never changes your tasks.",
  },
  {
    q: "PowerShell 腳本的中文變亂碼、出現「字串沒有結束字元」是為什麼？",
    a: "Windows 內建的 PowerShell 5.1 讀沒有 BOM 的檔案時不會猜 UTF-8，而是用系統語系，繁體中文 Windows 就是 Big5。UTF-8 的中文被當 Big5 讀會拆錯位，引號被吃掉，就出現這類跟程式邏輯無關的錯誤。",
  },
  {
    q: "怎麼修？",
    a: "把檔案存成「UTF-8 with BOM」：檔案最前面多 3 個 byte（EF BB BF），PowerShell 5.1 看到就知道是 UTF-8。工具可以檢查有沒有 BOM，並一鍵補上。",
  },
  {
    q: "PowerShell 7 也有這個問題嗎？",
    a: "沒有，PowerShell 7（pwsh）預設就是 UTF-8。但很多排程工作、舊伺服器還是用 5.1 跑。",
  },
  {
    q: "補 BOM 會改動腳本內容嗎？",
    a: "不會，只是在最前面加 3 個 byte，不改動任何一個字。檔案只在你的瀏覽器裡讀，不會上傳。",
  },
  {
    q: "升級 Tailwind v4 之後顏色不見了，為什麼？",
    a: "v4 把「方括號裡直接放 CSS 變數」的簡寫拿掉，改成小括號，例如 bg-(--accent)。舊寫法不會報錯，而是編譯成無效的 CSS，瀏覽器直接忽略，元素就像透明。",
  },
  {
    q: "Tailwind v4 的 CSS 變數要怎麼寫？",
    a: "用小括號：bg-(--accent)、text-(--muted)。方括號留給真正的字面值，例如 w-[1px]、text-[13px]，工具不會動它們。",
  },
  {
    q: "工具怎麼修？",
    a: "貼上程式碼，找出方括號變數寫法，一鍵改成小括號。",
  },
  {
    q: "貼上的程式碼會上傳嗎？",
    a: "不會，全部在你的瀏覽器裡比對。",
  },
];
