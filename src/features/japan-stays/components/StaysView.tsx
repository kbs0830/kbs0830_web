import type { Route } from "next";
import Phrase from "@/shared/ui/Phrase";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import BarList from "@/shared/ui/BarList";
import { BASIS_LABEL } from "@/features/japan-stays/lib/model";
import { codeAt } from "@/shared/japan-map/prefectures";
import { firstSlice, STAYS } from "@/features/japan-stays/lib/data";
import type { Locale } from "@/shared/i18n/config";
import { fmtCount, fmtShare, topByCount, ymLabel } from "@/features/japan-stays/lib/model";
import { prefNameAt, staysLocale, STAYS_TEXT, withUnit } from "@/features/japan-stays/lib/text";
import { BASIS_CHANGE_URL, NE_URL, PDL_URL, SITE_POLICY_URL, STAYS_SOURCE } from "@/features/japan-stays/lib/source";
import StaysApp from "./StaysApp";

// 日本 47 都道府縣・台灣人住宿熱度地圖（2026-12-14）：頁面本體（server）。
// 第一屏＝最新月份台灣人住最多的前 5 縣（server 算好，不等 JS）；下面是可以點的地圖與排行（StaysApp）。
// 資料：scripts/build-japan-stays.py → features/japan-stays/data/stays.json；底圖：shared/japan-map（Natural Earth）。

const h2 = "mt-12 mb-3 text-xs text-(--muted) font-mono tracking-[0.2em] uppercase";
const link = "underline underline-offset-2 hover:text-(--accent)";
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
    {children}
  </a>
);

export default function StaysView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const href = "/tools/japan-stays";
  const L = staysLocale(locale);
  const t = STAYS_TEXT[L];
  const ja = L === "ja";
  const rec = STAYS.data[STAYS.latest];
  const top = topByCount(rec, "tw", 5);
  const jpTw = rec.jp?.tw ?? null;
  const jpShare = jpTw !== null && rec.jp?.t ? jpTw / rec.jp.t : null;
  const when = ymLabel(STAYS.latest, locale);

  return (
    <PageShell
      locale={locale}
      narrow={false}
      backHref={t.backHref as Route}
      backLabel={t.backLabel}
      eyebrow={t.eyebrow}
      title={<>{t.title}</>}
      intro={<>{t.intro}</>}
    >
      <ToolJsonLd href={href} locale={locale} />

      <StaysApp
        locale={locale}
        initial={firstSlice()}
        lead={
          <section aria-labelledby="stays-top-title">
            <h2 id="stays-top-title" className="font-serif text-xl text-(--text)">
              {ja ? t.leadTitle(when) : <Phrase>{t.leadTitle(when)}</Phrase>}
            </h2>
            <p className="mt-2 mb-4 text-sm font-light leading-relaxed text-(--muted)">
              {ja ? (
                <>
                  全国の台湾からの旅行者は <b className="font-medium text-(--text)">{fmtCount(jpTw, locale)}人泊</b>、外国人宿泊者の <b className="font-medium text-(--text)">{fmtShare(jpShare)}</b>。棒の長さは延べ宿泊者数（1泊＝1人泊）、右側はその県の外国人宿泊者に占める割合です。
                </>
              ) : (
                <>
                  全日本台灣人 <b className="font-medium text-(--text)">{fmtCount(jpTw)}</b> 人泊，占外國旅客 <b className="font-medium text-(--text)">{fmtShare(jpShare)}</b>。長條＝住宿人泊（住一晚算 1），右邊是在那個縣占外國旅客的比例。
                </>
              )}
            </p>
            <BarList
              label={t.barLabel(when)}
              rows={top.map((x, k) => ({
                key: codeAt(x.i),
                label: `${k + 1}. ${prefNameAt(x.i, L)}`,
                sub: t.barSub(fmtShare(x.share)),
                bars: [{ name: t.barName, value: x.count ?? 0, text: withUnit(L, fmtCount(x.count, locale)) }],
              }))}
            />
          </section>
        }
      />

      <h2 className={h2}>{t.notesH2}</h2>
      {ja ? (
        <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
          <li>
            この地図は<b className="font-medium">台湾からの旅行者</b>の数字です（観光庁の国籍（出身地）別統計の「台湾」。日本人の宿泊は含みません）。単位は<b className="font-medium">人泊</b>（延べ宿泊者数）で、1泊なら1、3泊なら3と数えるので、人数ではありません。観光庁の標本調査からの推計値で、最新は{when}（第2次速報、約2か月前までのデータ）です。<b className="font-medium">リアルタイムの混雑ではありません</b>。
          </li>
          <li>
            国籍別の表は一部の施設だけが対象です。2025年までは「{STAYS_TEXT.ja.basis.emp10}」、2026年1月からは「{STAYS_TEXT.ja.basis.room20}」に変わりました（<A href={BASIS_CHANGE_URL}>観光庁の説明</A>）。小規模な民宿や簡易宿所に泊まった台湾の旅行者は完全には含まれません。2026年をまたぐ比較には「参考値」と表示しています。
          </li>
          <li>観光庁は標準誤差率30%以上の推計値に「*」を付けています。このページでは薄い色の破線と「誤差大」で示し、ランキングでは初期設定で除外しています。</li>
          <li>割合＝その都道府県の台湾の延べ宿泊者数 ÷ その都道府県の外国人延べ宿泊者数の合計（同じ表の数字）です。外国人の合計には国籍不明も含まれるため、国籍別の合計が100%になるとは限りません。</li>
          <li>地図では沖縄を左上の小さな枠に移しています。小笠原諸島、伊豆諸島南部、大東諸島は描いていません。スマホ版は都道府県ごとに同じ大きさの四角で並べた地図で、位置は目安です。</li>
        </ul>
      ) : (
        <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
          <li>
            單位是<b className="font-medium">人泊</b>（延べ宿泊者数）：住一晚算 1、住 3 晚算 3，不是人數。數字是觀光廳的抽樣推估，最新是 {when}（第 2 次速報，大約晚兩個月），<b className="font-medium">不是即時人潮</b>。
          </li>
          <li>
            國籍別的表只統計一部分設施：2025 年以前是「{BASIS_LABEL.emp10}」，2026 年 1 月起改成「{BASIS_LABEL.room20}」（<A href={BASIS_CHANGE_URL}>觀光廳說明</A>）。小民宿、簡易宿所的台灣旅客不完全算在內；跨過 2026 年的比較會註明「僅供參考」。
          </li>
          <li>觀光廳把標準誤差率 30% 以上的估計值加「*」，本頁畫成淡色虛線、標「誤差大」，排行預設不列。</li>
          <li>比例＝該縣台灣人泊 ÷ 該縣外國人泊合計（同一張表）。外國人合計含國籍不詳，所以各國籍加起來不一定是 100%。</li>
          <li>地圖上沖繩搬到左上角的小框裡，小笠原、伊豆南部離島、大東群島沒有畫；手機版是每縣一樣大的方塊地圖，位置是示意。</li>
        </ul>
      )}

      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale}>
        {ja ? (
          <>
            <p>
              出典：<A href={STAYS_SOURCE.url}>観光庁「宿泊旅行統計調査」</A>第2次速報「参考第1表 施設所在地・国籍（出身地）別外国人延べ宿泊者数」、{ymLabel(STAYS.start, locale)}〜{when}。<A href={PDL_URL}>公共データ利用規約（第1.0版）</A>に基づいて利用しています（<A href={SITE_POLICY_URL}>観光庁ウェブサイトの利用規約</A>）。
            </p>
            <p>
              加工について：このページは PINGWEI LI が、台湾・韓国・香港と外国人合計の4列を取り出し、割合、前年同月および2019年同月との変化、ランキング、段階別の色分けを計算したものです。これらの計算結果は観光庁が公表した数字ではなく、観光庁の見解でもありません。データの作成日は {STAYS.generated}（<code>scripts/build-japan-stays.py</code>。表の形式が合わない月は「データなし」とし、無理に当てはめていません）。
            </p>
            <p>
              地図の境界：<A href={NE_URL}>Natural Earth</A> Admin 1（1:10m、パブリックドメイン）を簡略化して使用（<code>scripts/build-japan-geo.py</code>）。
            </p>
          </>
        ) : (
          <>
            <p>
              資料來源：<A href={STAYS_SOURCE.url}>「宿泊旅行統計調査」（観光庁）</A>第 2 次速報「参考第1表 施設所在地・国籍（出身地）別外国人延べ宿泊者数」，{ymLabel(STAYS.start)}～{when}。依<A href={PDL_URL}>公共データ利用規約（第1.0版）</A>利用（<A href={SITE_POLICY_URL}>觀光廳網站的利用規約</A>）。
            </p>
            <p>
              加工註記：本頁由 PINGWEI LI 取出台灣、韓國、香港與外國人合計四欄，計算占比、與去年同月及 2019 年同月的變化、排行與分級上色；這些計算不是觀光廳公布的數字，也不代表觀光廳的意見。資料整理於 {STAYS.generated}（<code>scripts/build-japan-stays.py</code>，版面對不上的月份標「沒有資料」，不硬套）。
            </p>
            <p>
              地圖邊界：<A href={NE_URL}>Natural Earth</A> Admin 1（1:10m，public domain），經簡化（<code>scripts/build-japan-geo.py</code>）。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
