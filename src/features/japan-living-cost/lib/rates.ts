// 日本留學・打工度假每月預算試算（2026-12-12）的制度數字。每個數字都附官方出處；**不能憑記憶改**，要改先去出處查。
// 查證日 2026-12-12（國稅廳網站 2026-12-09 起暫停服務，所以給與所得改引福岡市公布的計算表）。
// 查不到、沒放進來的：外國人海外所得在國保／住民稅怎麼計入（福岡市頁面沒寫）、國保年度中途加入是否月割（福岡市頁面沒寫）、
// 東京 23 區國保減額基準（用的是全國共通的政令基準，福岡市頁面所載；東京沒逐頁確認）、日本方打工度假的每週工時上限（交流協會案內沒有寫）。

export const CHECKED = "2026-12-12";

export type City = "fukuoka" | "tokyo";

/** 國民年金保險料 月額（日本年金機構，令和8年度，2026-04-01 更新頁） */
export const PENSION_MONTHLY = 17_920;
/** 學生納付特例的所得基準：前年所得 ≤ 128 萬 ＋ 扶養親族 × 38 萬 ＋ 社保控除等（日本年金機構）；這裡只看本人、無扶養、不計社保控除 */
export const STUDENT_DEFER_INCOME = 1_280_000;

/** 國保（40 歲未滿、單人世帶）令和8年度。福岡市＝基礎＋支援＋子ども；東京 23 區＝基礎＋支援金等＋子ども・子育て支援金 */
export interface NhiRates {
  /** 均等割（每人，年）：基礎＋支援＋子ども（18 歲以上含加算） */
  perPerson: number;
  /** 平等割（每世帶，年）；東京 23 區沒有 */
  perHousehold: number;
  /** 所得割率合計（基礎＋支援＋子ども） */
  incomeRate: number;
}
export const NHI: Record<City, NhiRates> = {
  // 福岡市：均等割 19,807＋10,441＋1,039、平等割 18,664＋9,838＋911、所得割 5.58＋3.14＋0.28 %（2026-06-15 更新）
  fukuoka: { perPerson: 19_807 + 10_441 + 1_039, perHousehold: 18_664 + 9_838 + 911, incomeRate: 0.0558 + 0.0314 + 0.0028 },
  // 東京 23 區（令和8年4月1日現在）：均等割 47,600＋17,600＋1,800＋18 歲以上 73、所得割 7.51＋2.80＋0.27 %
  tokyo: { perPerson: 47_600 + 17_600 + 1_800 + 73, perHousehold: 0, incomeRate: 0.0751 + 0.028 + 0.0027 },
};
/** 所得割的基礎控除 */
export const NHI_BASIC_DEDUCTION = 430_000;
/** 減額（單人、給與所得者 1 人）：前年所得 ≤ 43 萬 7 割；≤ 43 萬＋31 萬 5 割；≤ 43 萬＋57 萬 2 割（福岡市頁面，令和8年度） */
export const NHI_CUTS: { upTo: number; cut: number }[] = [
  { upTo: 430_000, cut: 0.7 },
  { upTo: 430_000 + 310_000, cut: 0.5 },
  { upTo: 430_000 + 570_000, cut: 0.2 },
];

/** 住民稅（令和8年度）：所得割 10%（福岡市 市 8＋縣 2；東京 區 6＋都 4）；均等割 福岡 市 3,000＋縣 1,500＋森林環境稅 1,000、東京 區 3,000＋都 1,000＋森林環境稅 1,000 */
export const RESIDENT_TAX: Record<City, { perPerson: number }> = {
  fukuoka: { perPerson: 3_000 + 1_500 + 1_000 },
  tokyo: { perPerson: 3_000 + 1_000 + 1_000 },
};
export const RESIDENT_RATE = 0.1;
/** 住民稅的基礎控除（合計所得 − 43 萬）、非課稅：前年合計所得 ≤ 45 萬（福岡市；單人、無扶養） */
export const RESIDENT_BASIC_DEDUCTION = 430_000;
export const RESIDENT_EXEMPT_INCOME = 450_000;

/** 資格外活動（留學）：每週 28 小時（長期休業期間每天 8 小時）— 出入國在留管理廳 */
export const STUDENT_WEEKLY_CAP = 28;

/** 最低工資（令和8年度，厚生勞動省）：東京 1,280 日圓（2026-10-01 起）、福岡 1,114 日圓（2026-10-04 起） */
export const MIN_WAGE: Record<City, number> = { fukuoka: 1_114, tokyo: 1_280 };


export interface Src {
  id: string;
  zh: string;
  url: string;
}
export const SOURCES: Src[] = [
  { id: "pension", zh: "日本年金機構：国民年金保険料（令和8年度 17,920 円，2026-04-01 更新）", url: "https://www.nenkin.go.jp/service/kokunen/hokenryo/hokenryo.html" },
  { id: "gakusei", zh: "日本年金機構：学生納付特例制度（2026-11-05 更新）", url: "https://www.nenkin.go.jp/service/kokunen/menjo/20150514.html" },
  { id: "dattai", zh: "日本年金機構：脱退一時金の制度（2026-04-01 更新）", url: "https://www.nenkin.go.jp/service/jukyu/seido/sonota-kyufu/dattai-ichiji/20150406.html" },
  { id: "dattai-amt", zh: "日本年金機構：国民年金の脱退一時金額（令和8年度）", url: "https://www.nenkin.go.jp/service/jukyu/seido/sonota-kyufu/dattai-ichiji/20210401_01.html" },
  { id: "nhi-fk", zh: "福岡市：令和8年度 国民健康保険料率（2026-06-15 更新）", url: "https://www.city.fukuoka.lg.jp/hofuku/kokuho/hp/seido/06-02.html" },
  { id: "nhi-fk-cut", zh: "福岡市：国民健康保険料の減額基準（令和8年度）", url: "https://www.city.fukuoka.lg.jp/hofuku/kokuho/hp/seido/06-03.html" },
  { id: "nhi-fk-join", zh: "福岡市：国民健康保険にはこんな人が加入します（在留期間 3 個月超）", url: "https://www.city.fukuoka.lg.jp/hofuku/kokuho/hp/seido/03.html" },
  { id: "nhi-tk", zh: "東京都：令和8年度 特別区国民健康保険料一覧表（2026-04-01 現在）", url: "https://www.hokeniryo.metro.tokyo.lg.jp/documents/d/hokeniryo/tokubetuku202605-pdf" },
  { id: "tax-fk", zh: "福岡市：個人市民税 所得金額の算出方法（給与所得の計算表，2026-01-05 更新）", url: "https://www.city.fukuoka.lg.jp/zaisei/zeisei/life/kojinshiminkenminzei/001.html" },
  { id: "tax-fk-r8", zh: "福岡市：令和8年度の個人市民税 改正（非課税 給与収入 110 万円以下）", url: "https://www.city.fukuoka.lg.jp/zaisei/shisanzei/life/R8_kaisei.html" },
  { id: "tax-fk-guide", zh: "福岡市：令和8年度 みんなの市税（均等割 市 3,000＋県 1,500＋森林環境税 1,000）", url: "https://www.city.fukuoka.lg.jp/zaisei/zeisei/life/documents/r8minnanosizei.pdf" },
  { id: "tax-fk-rate", zh: "福岡市：個人市民税 所得割の税率（市 8%・県 2%）", url: "https://www.city.fukuoka.lg.jp/zaisei/zeisei/life/kojinshiminkenminzei/004.html" },
  { id: "tax-tk", zh: "港区：令和8年度 特別区民税・都民税・森林環境税（均等割 3,000＋1,000＋1,000、所得割 6%＋4%）", url: "https://www.city.minato.tokyo.jp/documents/179371/508tokubetsu_tousyo.pdf" },
  { id: "isa", zh: "出入國在留管理廳：「留学」の在留資格に係る資格外活動許可（每週 28 小時）", url: "https://www.moj.go.jp/isa/applications/procedures/nyuukokukanri07_00003.html" },
  { id: "jtec", zh: "日本台灣交流協會：日台ワーキング・ホリデー査証案内（2026 年分）", url: "https://www.koryu.or.jp/visa/taipei/working/guide2026/" },
  { id: "minwage", zh: "厚生勞動省：地域別最低賃金（東京 1,280、福岡 1,114，令和8年度）", url: "https://saiteichingin.mhlw.go.jp/table/page_list_nationallist.php" },
];
