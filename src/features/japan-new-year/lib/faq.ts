import type { FaqItem } from "@/shared/registry/faq-sources";

export const JAPAN_NEW_YEAR_FAQ: FaqItem[] = [
  {
    q: "日本跨年（12/29～1/3）官廳和銀行有開嗎？",
    a: "沒有。法律把 12/29～1/3 定為行政機關的休日；銀行法施行令把 12/31～1/3 定為銀行的休日，所以 12/29、12/30 銀行窗口還有開，12/31 起休到 1/3（截至 2026-12，依法令原文）。",
    qEn: "Are government offices and banks open in Japan from 29 Dec to 3 Jan?",
    aEn: "No. By law, 29 Dec to 3 Jan is a holiday for administrative organs, and 31 Dec to 3 Jan is a bank holiday under the Banking Act Enforcement Order, so bank counters are still open on 29 and 30 Dec and closed from 31 Dec to 3 Jan (as of December 2026, per the law text).",
    source: { label: "e-Gov: Act on Holidays of Administrative Organs", url: "https://laws.e-gov.go.jp/law/363AC0000000091" },
  },
  {
    q: "日本元旦（1/1）商店、超商有開嗎？",
    a: "沒有統一規定，依各店公告：百貨公司、超市、超商、藥妝的營業日與時間每家不同，到店前看官網或店頭告示。這一頁沒有讀到可引用的官方統一說明，所以不寫「一般都有開」。",
    qEn: "Are shops and convenience stores open in Japan on 1 January?",
    aEn: "There is no single rule: hours follow each store's notice. Department stores, supermarkets, convenience stores and drugstores differ, so check the store's site or in-store notice. I found no official overview to cite, so I do not claim that stores are generally open.",
  },
  {
    q: "日本元旦電車有跑嗎？跨年夜有終夜運轉嗎？",
    a: "各家鐵路不同，要看當年的公告。福岡市地下鐵去年（2025–26）12/30～1/4 走土曜・休日ダイヤ，並在 1/1 凌晨 0～2 點加開 30 班臨時列車；今年的公告還沒出，東京、大阪、JR 今年的公告也請查各家官網。",
    qEn: "Do trains run on New Year's Day in Japan, and is there all-night service on New Year's Eve?",
    aEn: "It differs by company and year, so check each notice. Last year (2025–26) Fukuoka City Subway ran its Saturday and holiday timetable from 30 Dec to 4 Jan and added 30 special trains between midnight and 2 a.m. on 1 Jan. This year's notice is not out yet; for Tokyo, Osaka and JR, check each company's site.",
    source: { label: "Fukuoka City: New Year's special trains (Dec 2025)", url: "https://www.city.fukuoka.lg.jp/shisei/kouhou-hodo/hodo-happyo/2025/documents/R7_toshikoshi_train.pdf" },
  },
  {
    q: "太宰府天滿宮初詣的開門時間？",
    a: "依官方公告（令和 8 年 12 月 1 日），12/31 6:30 開門，之後昼夜不閉門到 1/4 21:00；1/1～1/3 是 24 小時開門，1/5 起回到 6:30～18:30。",
    qEn: "What are the Dazaifu Tenmangu New Year opening hours?",
    aEn: "Per the shrine's notice dated 1 Dec 2026, it opens at 6:30 on 31 Dec and stays open day and night until 21:00 on 4 Jan: 24 hours from 1 to 3 Jan, then 6:30 to 18:30 from 5 Jan.",
    source: { label: "Dazaifu Tenmangu: New Year worship notice", url: "https://www.dazaifutenmangu.or.jp/archives/2005" },
  },
  {
    q: "日本郵局年末年始什麼時候休息？",
    a: "我沒有讀到日本郵便今年（2026–27）的官方窗口與配達公告，所以不寫日期。請看日本郵便的公告與各郵局的告示；ゆうちょ銀行去年 1/1～1/4 有開放約 14,000 處 ATM。",
    qEn: "When are Japan's post offices closed over the New Year?",
    aEn: "I could not read Japan Post's official counter and delivery notice for this year (2026–27), so I give no dates. Check Japan Post's announcements and the notice at each post office. Last year Japan Post Bank kept about 14,000 ATM sites open from 1 to 4 Jan.",
    source: { label: "Japan Post: news releases", url: "https://www.post.japanpost.jp/newsrelease/" },
  },
];
