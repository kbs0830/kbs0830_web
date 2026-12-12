import { bandIndexJa, degreeAnswersJa, koromogaeJa, OUTFIT_BANDS_JA } from "@/features/japan-weather/lib/outfit-guide-ja";
import type { JpCityId } from "@/shared/registry/weather-cities";

// 日本語版だけの「気温別の服装」と「衣替え」（2026-12-12、Search Console の日本語クエリ対応）。Server Component。
// 暑い順の一覧のうち「いまの気温」の区間だけ強調し、月ごとの帯で衣替えの時期をひと目で見せる。表ではなく、行と帯で。
// 区間の色は accent の濃さだけで変える（寒いほど濃い）。第二の強調色は作らない。

const heading = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const tint = (i: number) => `color-mix(in srgb, var(--accent) ${[0, 6, 12, 20, 28, 38, 48][i]}%, transparent)`;

export default function JaOutfitGuide({ id, temp, tempLabel, month }: { id: JpCityId; temp?: number; tempLabel?: string; month?: number }) {
  const k = koromogaeJa(id);
  const now = temp == null ? -1 : bandIndexJa(temp);
  const m = (n: number | null) => (n == null ? null : `${n}月`);
  const lines: string[] = [];
  if (k.summer) lines.push(`夏服（半袖中心）：${m(k.summer)}ごろから。月の平均最高気温が23°Cを超えるころです。`);
  if (k.autumn) lines.push(`秋物（長袖＋薄手の上着）：${m(k.autumn)}ごろから。平均最高気温が23°Cを下回るころです。`);
  if (k.winter) lines.push(`冬物（ニット・上着）：${m(k.winter)}ごろから。18°Cを下回るころです。${k.coat ? `コートは平均最高気温が13°Cを下回る${m(k.coat)}ごろから。` : "コートまでは要らない都市です。"}`);
  else lines.push(`冬物の上着はほぼ要りません。いちばん寒い${m(k.coldest.month)}でも平均最高気温は${k.coldest.high}°Cで、薄手の上着で足ります。`);
  const q1 = "衣替えは何度を目安にすればいい？";
  const a1 = "月の平均最高気温が23°Cを超えたら半袖中心の夏服、23°Cを下回ったら長袖＋薄手の上着、18°Cを下回ったらニットや上着、13°Cを下回ったらコートが目安です。急に冷え込む日に備えて、前の季節の服は1か月ほど手の届く場所に置いておくと安心です。";
  const q2 = "15度・20度・25度の服装は？";
  const a2 = degreeAnswersJa([15, 20, 25]);
  return (
    <section className="mt-14" aria-labelledby="ja-outfit-guide">
      <h2 id="ja-outfit-guide" className={heading}>
        気温別の服装・何度で何を着る？
      </h2>
      <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">
        迷ったら、その日の<strong className="font-normal">最高気温</strong>で選びます。朝晩の最低気温が最高気温より5度以上低い日は、脱ぎ着しやすい上着を1枚足すのが無難です。
      </p>
      <ol className="mt-4 space-y-1">
        {OUTFIT_BANDS_JA.map((b, i) => (
          <li
            key={b.min}
            aria-current={i === now ? "true" : undefined}
            className={`flex items-baseline gap-3 rounded-sm border-l-2 py-1.5 pl-3 pr-2 text-sm font-light leading-relaxed ${i === now ? "border-(--accent) text-(--text)" : "border-(--border) text-(--text)"}`}
            style={{ backgroundColor: tint(i) }}
          >
            <span className="w-[5.5rem] shrink-0 font-mono text-xs text-(--muted)">{b.range}</span>
            <span className="text-pretty">
              {b.text}
              {i === now && <span className="ml-2 whitespace-nowrap rounded-sm bg-(--accent) px-1.5 py-0.5 align-middle text-[11px] text-white">{tempLabel ?? "いま"} {temp}°C</span>}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">台湾からお越しの方（やや寒がり）の体感をもとにした目安です。風が強い日や雨の日は体感温度が下がるので、1段厚めに。暑がりの方は1段薄めでも大丈夫です。</p>

      <h2 id="ja-koromogae" className={`${heading} mt-10`}>
        {k.name}の衣替えはいつ？
      </h2>
      <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">
        {k.name}は{k.summer ? `${m(k.summer)}ごろに半袖の季節になり` : "半袖の季節は短く"}、{k.winter ? `${m(k.winter)}ごろから冬物が必要になります。` : "冬物はほとんど要りません。"}
      </p>
      <ol className="mt-4 grid grid-cols-6 gap-1 sm:grid-cols-12" aria-label={`${k.name}の月別の服装の目安`}>
        {k.months.map((x) => (
          <li
            key={x.month}
            aria-current={x.month === month ? "true" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center rounded-sm border px-0.5 py-1.5 text-center ${x.month === month ? "border-(--accent) ring-1 ring-(--accent)" : "border-(--border)"}`}
            style={{ backgroundColor: tint(x.band) }}
          >
            <span className="font-mono text-xs text-(--text)">{x.month}月</span>
            <span className="text-[11px] font-light text-(--text)">{OUTFIT_BANDS_JA[x.band].short}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">月の平均最高気温から見た服装の目安で、色が濃いほど寒い月です。平年値（過去の平均）をもとにした目安で、天気予報ではありません。</p>
      <ul className="mt-3 space-y-1.5 text-sm font-light text-(--muted) leading-relaxed">
        {lines.map((l) => (
          <li key={l}>・{l}</li>
        ))}
      </ul>
      <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">学校や官公庁の制服は、6月1日（夏服）と10月1日（冬服）が一般的な切り替え日です。ご家庭での衣替えは、日付より気温で決めると失敗しません。</p>

      {/* よくある質問：初期は閉じておく（頁尾を主役より長くしない） */}
      <div className="mt-4 divide-y divide-(--border) border-y border-(--border)">
        {[
          { q: q1, a: a1 },
          { q: q2, a: a2 },
        ].map((f) => (
          <details key={f.q} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 text-sm font-light text-(--text) leading-relaxed [&::-webkit-details-marker]:hidden">
              <span className="text-pretty">{f.q}</span>
              <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="pb-3 text-xs font-light text-(--muted) leading-relaxed text-pretty">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
