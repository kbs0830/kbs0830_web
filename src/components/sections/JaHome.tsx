// 日本語版ホーム（/ja）の「自己紹介」と「製作物」（2026-12-02 日文版第一階段）。中文・英文首頁の About／Portfolio は
// 技能表・時間軸・全作品フィルターなど量が多いので、日本語版は精簡版：自己紹介の要点＋代表作品6つ＋旅行ツールへの入口。
// 作品の詳細ページは英語版（/en/projects/…）へ連結し、リンクに言語を明記する（日本語の作品ページはまだない）。
// 全部 Server Component。内容は about.ts／projects.ts の事実だけ（作品名は projects.ts の titleJa）。
import Link from "next/link";
import type { Route } from "next";
import Eyebrow from "@/components/ui/Eyebrow";
import Reveal from "@/components/ui/Reveal";
import { HOME_WIDTH } from "@/components/layout/home-width";

// 「ラベル　値」の現況カード（about.ts の statusLines の日本語版）。値の区切りは「 · 」
const STATUS: { label: string; value: string }[] = [
  { label: "在学", value: "国立高雄科技大学 智慧商務系 · 3年生（燕巣キャンパス）· 20歳" },
  { label: "拠点", value: "高雄 🇹🇼 ⇄ 福岡 🇯🇵" },
  { label: "専門", value: "AI × Web" },
  { label: "道具", value: "Claude Code" },
  { label: "日本語", value: "N5 学習中" },
  { label: "興味", value: "交通 · 鉄道" },
  { label: "歓迎", value: "共同制作 · 技術交流 · 雑談" },
];

const SKILLS = ["Python", "FastAPI", "Flask", "YOLOv8", "ONNX Runtime", "Gemini API", "Next.js", "React", "TypeScript", "Tailwind CSS", "Three.js", "Raspberry Pi"];

// 代表作品（projects.ts から6つ）：説明は日本語で書き下ろし。数字は projects.ts の highlight と同じ
const WORKS: { slug: string; title: string; desc: string; note: string }[] = [
  {
    slug: "kbs0830-web",
    title: "本サイト（kbs0830.com）",
    desc: "自宅のデスクトップPCで動かし、Cloudflare Tunnel で公開しているこのサイト。push すると自動でデプロイされ、失敗したら自動で元に戻ります。落ちたサービスを再起動してメールで知らせる監視と、毎日の暗号化バックアップも自作。",
    note: "デプロイ中の停止時間 5〜40 秒 → 1〜2 秒",
  },
  {
    slug: "fr24-receiver",
    title: "自宅レーダー（ADS-B 受信機）",
    desc: "Raspberry Pi と SDR で、飛行機が発する 1090 MHz の電波（ADS-B）を自分で受信し、Flightradar24 に提供。受信状況はこのサイトの /radar で見られます。",
    note: "ゲイン調整後、41 分でデコード 0 → 6,663 件",
  },
  {
    slug: "election-map",
    title: "台湾選挙マップ",
    desc: "台湾の総統・立法委員・県市長・議員・村里長選挙と国民投票を、368 の郷鎮まで地図で見られるツール。中央選挙委員会のオープンデータから Python で作成し、全データを別の合計値と突き合わせて検証。",
    note: "622 の県市レベル集計をすべて郷鎮の合計と照合 — 全件一致",
  },
  {
    slug: "yen-rate-analyzer",
    title: "円相場分析システム",
    desc: "台湾の銀行の日本円レートをリアルタイムで取得して比べる授業プロジェクト。並列クローラーと Yahoo Finance の履歴で「今買うか、待つか」の目安を出します。旅行ツール「日本円レート比較」の元になりました。",
    note: "最後に取得できた値で動き続ける仕組み（LKG）＋購入判断エンジン",
  },
  {
    slug: "auto-following-robot",
    title: "自動追従ロボット",
    desc: "Jetson Nano と YOLOv8 で人をリアルタイムに追跡し、Arduino とモータードライバで FRC 用のシャーシを動かすロボット。",
    note: "2024 年 全国専題競賽（動力機械群）佳作",
  },
  {
    slug: "foodlens-advisor",
    title: "フードレンズ（FoodLens Advisor）",
    desc: "ブラウザ内の YOLOv8（ONNX Runtime）で料理を検出し、画像は端末から出さず、文字ラベルだけを Gemini に送って食事の分析をします。",
    note: "画像は端末内のまま。分析 1 回あたり約 50〜150 トークン（画像だと 5,000〜10,000）",
  },
];

const sectionClass = `${HOME_WIDTH} mx-auto px-6`;
const h2Class = "font-serif font-light text-(--text) leading-[1.15] text-[clamp(2.25rem,8vw,4rem)] tracking-[0.02em] mb-10 sm:mb-14";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export function JaAbout() {
  return (
    <section id="about" className="py-24 sm:py-32">
      <div className={sectionClass}>
        <Eyebrow className="mb-6">03 — About</Eyebrow>
        <h2 className={h2Class}>自己紹介</h2>
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <Reveal>
            <div className="space-y-5 text-[15px] sm:text-base font-light leading-[1.9] text-(--text) max-w-xl">
              <p>高雄の大学に通いながら、よく福岡との間を行き来しています。専門は AI と Web。小さくても最後まで動くシステムを、画面からサーバーまで自分で作るのが好きです。</p>
              <p>福岡と高雄を往復するなかで「あったら便利」と感じたものを、旅行ツールとして公開しています。日本円レートの比較、消費税や免税の計算、福岡・大阪・東京の天気と服装など。日本の方にも使っていただけるよう、日本語版を少しずつ増やしています。</p>
              <p>
                <Link href="/ja/tools" className={link}>
                  旅行ツール一覧へ →
                </Link>
              </p>
              <p className="pt-2 text-sm text-(--muted)">日本語はいま N5 を勉強中です。読みにくい表現があれば、ぜひ教えてください。</p>
            </div>
          </Reveal>
          <Reveal>
            <dl className="border-y border-(--border) divide-y divide-(--border)">
              {STATUS.map((s) => (
                <div key={s.label} className="grid grid-cols-[5rem_1fr] gap-4 py-3 text-sm">
                  <dt className="text-(--muted) font-mono text-xs tracking-wider pt-0.5">{s.label}</dt>
                  <dd className="font-light text-(--text)">{s.value}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="使う技術">
              {SKILLS.map((k) => (
                <li key={k} className="px-2.5 py-1 text-[11px] font-mono text-(--muted) border border-(--border) rounded-sm">
                  {k}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function JaPortfolio() {
  return (
    <section id="portfolio" className="py-24 sm:py-32 bg-(--surface)">
      <div className={sectionClass}>
        <Eyebrow className="mb-6">02 — Work</Eyebrow>
        <h2 className={h2Class}>製作物</h2>
        <ul className="grid gap-px bg-(--border) border border-(--border) sm:grid-cols-2">
          {WORKS.map((w) => (
            <li key={w.slug} className="bg-(--bg)">
              <Link href={`/en/projects/${w.slug}` as Route} className="group flex h-full flex-col gap-3 p-6 sm:p-8 hover:bg-(--accent-lt) transition-colors">
                <span className="font-serif text-xl font-light text-(--text) group-hover:text-(--accent) transition-colors">{w.title}</span>
                <span className="text-sm font-light leading-[1.8] text-(--muted) text-pretty">{w.desc}</span>
                <span className="mt-auto pt-2 text-xs font-light text-(--accent) leading-relaxed">{w.note}</span>
                <span className="text-[11px] font-mono text-(--muted) tracking-wider">詳細（英語）→</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-xs font-light text-(--muted) leading-relaxed">
          作品はほかにも授業プロジェクトや学習記録があります。全作品は
          <Link href={"/en#portfolio" as Route} className={`mx-1 ${link}`}>
            英語版のホーム
          </Link>
          か
          <Link href={"/#portfolio" as Route} className={`mx-1 ${link}`}>
            中国語版のホーム
          </Link>
          で見られます（日本語の作品ページはまだありません）。
        </p>
      </div>
    </section>
  );
}
