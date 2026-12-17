// 日本語版ホーム（/ja）の「自己紹介」と「製作物」（2026-12-02 日文版第一階段）。中文・英文首頁の About／Portfolio は
// 技能表・時間軸・全作品フィルターなど量が多いので、日本語版は精簡版：自己紹介の要点＋代表作品6つ＋旅行ツールへの入口。
// 作品の詳細ページは英語版（/en/projects/…）へ連結し、リンクに言語を明記する（日本語の作品ページはまだない）。
// 全部 Server Component。内容は about.ts／projects.ts の事実だけ（作品名は projects.ts の titleJa）。
import Link from "next/link";
import type { Route } from "next";
import Eyebrow from "@/shared/ui/Eyebrow";
import Reveal from "@/shared/ui/Reveal";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import HomeWork, { type WorkItem } from "@/features/home/components/HomeWork";
import { listedProjects } from "@/features/projects/lib/projects";

// 「ラベル　値」の現況カード（about.ts の statusLines の日本語版）。値の区切りは「 · 」
const STATUS: { label: string; value: string }[] = [
  { label: "在学", value: "国立高雄科技大学 智慧商務系 · 3年生" },
  { label: "拠点", value: "高雄 🇹🇼 ⇄ 福岡 🇯🇵" },
  { label: "専門", value: "AI × Web" },
  { label: "道具", value: "Claude Code" },
  { label: "日本語", value: "N5 学習中" },
  { label: "興味", value: "交通 · 鉄道" },
  { label: "歓迎", value: "共同制作 · 技術交流 · 雑談" },
];

const SKILLS = ["Python", "FastAPI", "Flask", "YOLOv8", "ONNX Runtime", "Gemini API", "Next.js", "React", "TypeScript", "Tailwind CSS", "Three.js", "Raspberry Pi"];

// 代表作品（中英文首頁の FEATURED_SLUGS と同じ 4 件、順序も同じ）：説明は日本語で書き下ろし。数字は projects.ts の highlight と同じ。
// 2026-12-07：6 件（円相場分析・FoodLens 含む）だとスマホで 5,400px まで伸びていた／FoodLens Advisor は廃止済みなので首頁から外した（全作品は /en/projects、/projects）
const WORKS: { slug: string; title: string; desc: string; note: string }[] = [
  {
    slug: "fr24-receiver",
    title: "自宅レーダー（ADS-B 受信機）",
    desc: "Raspberry Pi と SDR で、飛行機が発する 1090 MHz の電波（ADS-B）を自分で受信し、Flightradar24 に提供。受信状況はこのサイトの /radar で見られます。",
    note: "ゲイン調整後、41 分でデコード 0 → 6,663 件",
  },
  {
    slug: "kbs0830-web",
    title: "本サイト（kbs0830.com）",
    desc: "自宅のデスクトップPCで動かし、Cloudflare Tunnel で公開しているこのサイト。push すると自動でデプロイされ、失敗したら自動で元に戻ります。落ちたサービスを再起動してメールで知らせる監視と、毎日の暗号化バックアップも自作。",
    note: "デプロイ中の停止時間 5〜40 秒 → 1〜2 秒",
  },
  {
    slug: "signalforge",
    title: "SignalForge（エッジ演算の信号制御）",
    desc: "高雄・中正路インターチェンジをモデルにした、全部 Rust で書いたスマート信号。Raspberry Pi が交通流をシミュレートして待ち行列を CoAP over DTLS 1.3 で送り、デスクトップの制御器が青時間を決め、WASM ダッシュボードにリアルタイム表示します。",
    note: "適応制御は固定制御より平均待ち時間が 20／20 回で短い — ただし「改善後」のレイアウト全体は 20／20 回で現況より長い",
  },
  {
    slug: "election-map",
    title: "台湾選挙マップ",
    desc: "台湾の総統・立法委員・県市長・議員・村里長選挙と国民投票を、368 の郷鎮まで地図で見られるツール。中央選挙委員会のオープンデータから Python で作成し、全データを別の合計値と突き合わせて検証。",
    note: "622 の県市レベル集計をすべて郷鎮の合計と照合 — 全件一致",
  },
];

const sectionClass = `${HOME_WIDTH} mx-auto px-6`;
const h2Class = "font-serif font-light text-(--text) leading-[1.15] text-[clamp(2.25rem,8vw,4rem)] tracking-[0.02em] mb-10 sm:mb-14";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export function JaAbout() {
  return (
    // 2026-12-08 首頁大改版第二輪：順序 製作物 → 自己紹介 → ツール → 連絡先（中英文と同じ）、番号 02。上下余白は中文版の自介と同じ（py-24/32 → 16/20）
    <section id="about" className="py-16 md:py-20 bg-(--surface)">
      <div className={sectionClass}>
        <Eyebrow className="mb-6">02 — About</Eyebrow>
        <h2 className={h2Class}>自己紹介</h2>
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <Reveal>
            <div className="space-y-5 text-[0.9375rem] sm:text-base font-light leading-[1.9] text-(--text) max-w-xl">
              <p>高雄の大学に通いながら、よく福岡との間を行き来しています。専門は AI と Web。小さくても最後まで動くシステムを、画面からサーバーまで自分で作るのが好きです。</p>
              <p>福岡と高雄を往復するなかで「あったら便利」と感じたものを、旅行ツールとして公開しています。日本円レートの比較、消費税や免税の計算、福岡・大阪・東京の天気と服装など。日本の方にも使っていただけるよう、日本語版を少しずつ増やしています。</p>
              <p>
                <Link href="/ja/tools" className={`inline-flex items-center min-h-11 ${link}`}>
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
                <li key={k} className="px-2.5 py-1 text-[0.75rem] font-mono text-(--muted) border border-(--border) rounded-sm">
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

// 製作物（2026-12-08 第二輪）：中英文と同じ HomeWork（旗艦 1 件＋3 列）。文章は上の WORKS（日本語）、画像・アイコンは projects.ts。
// 日本語の作品ページはまだないので、リンクは英語版（hrefLang="en"、旗艦に「詳細（英語）」）
export function JaPortfolio() {
  const items: WorkItem[] = WORKS.flatMap((w) => {
    const p = listedProjects.find((x) => x.slug === w.slug);
    if (!p) return [];
    return [{ slug: w.slug, href: `/en/projects/${w.slug}` as Route, title: w.title, desc: w.desc, highlight: w.note, thumb: p.thumb, icon: p.icon, image: p.image, imageDark: p.imageDark, imageAlt: `${w.title}の画面`, year: /\d{4}/.exec(p.period?.zh ?? "")?.[0], tech: p.tags.slice(0, 3) }];
  });
  return <HomeWork locale="ja" items={items} allHref="/en/projects" allLabel={`全 ${listedProjects.length} 作品（英語）→`} />;
}
