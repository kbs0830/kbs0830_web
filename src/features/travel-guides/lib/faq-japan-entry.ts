import type { FaqItem } from "@/shared/registry/faq-sources";

export const JAPAN_ENTRY_FAQ: FaqItem[] = [
  {
    q: "Visit Japan Web 是什麼？",
    a: "是デジタル庁的網路服務，可以事先登錄入國審查、海關申報與免稅購物需要的資料（截至 2026-12，依官方說明）。",
    qEn: "What is Visit Japan Web?",
    aEn: "It is a Digital Agency web service where you can register the information needed for immigration, customs declaration and tax-free shopping in advance (as of December 2026, per the official description).",
    source: { label: "Digital Agency: Visit Japan Web", url: "https://www.digital.go.jp/policies/visit_japan_web" },
  },
  {
    q: "去日本可以帶幾瓶酒、幾包菸、多少香水免稅？",
    a: "截至 2026-12，日本海關頁面寫每位成人：酒 3 瓶（每瓶約 760cc）、紙菸 200 支、雪茄 50 支、香水 2 盎司。",
    qEn: "How much alcohol, tobacco and perfume can I bring into Japan duty-free?",
    aEn: "As of December 2026, Japan Customs lists per adult: 3 bottles of alcohol (about 760cc each), 200 cigarettes, 50 cigars and 2 ounces of perfume.",
    source: { label: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
  },
  {
    q: "帶現金去日本要申報嗎？",
    a: "截至 2026-12，攜帶現金或其他支付工具超過 100 萬日圓要向海關申報。",
    qEn: "Do I need to declare cash when going to Japan?",
    aEn: "As of December 2026, you must declare cash or other means of payment worth more than ¥1,000,000 to Customs.",
    source: { label: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
  },
  {
    q: "其他物品免稅額度是多少？",
    a: "截至 2026-12，酒菸香水以外的物品，海外市價合計要在 20 萬日圓以下（單件低於 1 萬日圓的不計入）。",
    qEn: "What is the duty-free allowance for other goods?",
    aEn: "As of December 2026, the total overseas market value of everything other than alcohol, tobacco and perfume must be under ¥200,000 (items under ¥10,000 each are not counted).",
    source: { label: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
  },
];
