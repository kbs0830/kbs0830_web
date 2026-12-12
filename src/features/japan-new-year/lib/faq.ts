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
    a: "超商大多照常營業：7-Eleven、Lawson 官方都寫「原則 24 小時營業」，但部分店舖因法令或店家情況不是 24 小時，到那一間前看官網的店舖搜尋（FamilyMart 沒讀到官方說明）。百貨公司沒有統一規定：福岡的博多阪急官方公告 12/31 10:00～18:00、1/1 店休日、1/2 初売り 10:00～18:00；大丸、岩田屋、超市、藥妝沒讀到官方公告，依各店告示（截至 2026-12-12）。",
    qEn: "Are shops and convenience stores open in Japan on 1 January?",
    aEn: "Convenience stores are mostly open: Seven-Eleven and Lawson both state 24 hours in principle, but some stores are not 24 hours because of law or local circumstances, so check the store search on the company's site (I found no official FamilyMart statement). Department stores have no single rule: in Fukuoka, Hakata Hankyu's official notice gives 10:00 to 18:00 on 31 Dec, closed on 1 Jan, and a first sale on 2 Jan from 10:00 to 18:00. I found no official notice from Daimaru, Iwataya, supermarkets or drugstores, so follow each store's notice (as of 12 Dec 2026).",
    source: { label: "Seven-Eleven Japan FAQ: stores that are not open 24 hours", url: "https://faq.sej.co.jp/article/?knowledge_id=cidqbqkvr0h8m5o3uj40" },
  },
  {
    q: "日本元旦電車有跑嗎？跨年夜有終夜運轉嗎？",
    a: "各家鐵路不同，要看當年的公告。福岡市地下鐵去年（2025–26）官方公告 12/30～1/4 走土曜・休日ダイヤ（所以 12/29 還是平日時刻），並在 1/1 凌晨 0～2 點加開 30 班臨時列車；今年的公告還沒出，東京、大阪、JR 今年的公告也請查各家官網。",
    qEn: "Do trains run on New Year's Day in Japan, and is there all-night service on New Year's Eve?",
    aEn: "It differs by company and year, so check each notice. Last year (2025–26) Fukuoka City Subway's official notice ran the Saturday and holiday timetable from 30 Dec to 4 Jan (so 29 Dec was still a weekday timetable) and added 30 special trains between midnight and 2 a.m. on 1 Jan. This year's notice is not out yet; for Tokyo, Osaka and JR, check each company's site.",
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
    a: "窗口（含ゆうゆう窓口）：我沒有讀到日本郵便今年（2026–27）各局的年末年始時間，所以不寫日期，請用日本郵便的郵局搜尋或看局裡告示。信件配達有官方 2027 年表：普通信件 1/1（金）配達、1/2（六）休止、1/3（日）配達，速達、書留、ゆうパック等連假日都配。ゆうちょ銀行今年公告 1/1～1/3 約 14,000 處假日服務 ATM 照常營業。",
    qEn: "When are Japan's post offices closed over the New Year?",
    aEn: "Counters (including the late-hours yuyu counters): I could not read each office's 2026–27 hours, so I give no dates; use Japan Post's office search or read the notice at the counter. Mail delivery has an official 2027 table: ordinary mail is delivered on Fri 1 Jan, not on Sat 2 Jan and delivered on Sun 3 Jan, while express, registered mail, Yu-Pack and similar go out even on holidays. Japan Post Bank's notice for this year says about 14,000 holiday-service ATM sites stay open from 1 to 3 Jan.",
    source: { label: "Japan Post: mail delivery on holidays in 2027", url: "https://www.post.japanpost.jp/newsrelease/pressrelease/1787680211.html" },
  },
];
