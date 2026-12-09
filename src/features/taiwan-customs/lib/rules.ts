// 回台灣（入境中華民國）旅客攜帶物品檢查（2026-12-08，新工具挑題第 1 名）。
// 數字全部出自下面 SRC 的官方頁，2026-12-08 逐頁讀過；**沒讀到的不要補**（例：未成年其他物品是否減半、乳製品與蛋、
// 泡麵調味包算不算肉製品、日本是否列為豬瘟疫區——官方頁沒寫或沒讀到，頁面也不寫）。
// 規定改了：改這裡的數字＋CHECKED 日期＋SRC 的發布日期，單元測試 rules.test.ts 跟著改。

export const CHECKED = "2026-12-08";

export interface Src {
  zh: string;
  ja: string;
  /** 英文頁的名稱；官方沒有英文頁的，名稱結尾寫 (Chinese)、連結仍是中文頁 */
  en: string;
  url: string;
  /** 官方的英文頁（2026-12-08 讀過；沒有就不寫，英文頁連 url） */
  enUrl?: string;
  /** 官方頁上的發布日期（關務署每頁都有） */
  published?: string;
}

const SRC_RAW = {
  tobaccoAlcohol: { zh: "關務署：入境旅客攜帶菸酒", ja: "台湾関務署：入国旅客のたばこ・酒類", en: "Taipei Customs: duty-free exemptions for tobacco and alcohol", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1344", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=5e14053a391049858903b4c6c8a2a65e", published: "2026-02-01" },
  dutyFree: { zh: "關務署：入境旅客免稅及應稅", ja: "台湾関務署：入国旅客の免税・課税範囲", en: "Taipei Customs: duty-free exemptions and payment of taxes", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1343", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=5e14053a391049858903b4c6c8a2a65e", published: "2026-08-24" },
  drugs: { zh: "關務署：入境旅客攜帶藥物及醫療器材", ja: "台湾関務署：医薬品・医療機器の持ち込み", en: "Taipei Customs: items subject to other regulations (medicines)", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1347", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=1c1ab06901934524b5c7494c42251bf7", published: "2025-06-24" },
  cosmetics: { zh: "關務署：入境旅客攜帶化粧品", ja: "台湾関務署：化粧品の持ち込み", en: "Taipei Customs: items subject to other regulations (cosmetics)", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1349", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=1c1ab06901934524b5c7494c42251bf7", published: "2025-06-19" },
  food: { zh: "關務署：入境旅客攜帶農畜水產品及食品", ja: "台湾関務署：農畜水産品・食品の持ち込み", en: "Taipei Customs: items subject to other regulations (agricultural and food products)", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1351", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=1c1ab06901934524b5c7494c42251bf7", published: "2025-09-01" },
  cash: { zh: "關務署：入境旅客攜帶外幣、新臺幣、黃金等限量規定", ja: "台湾関務署：外貨・台湾ドル・金などの持ち込み", en: "Customs Administration: limits on cash, foreign currency and gold (Chinese)", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1345", published: "2025-04-24" },
  banned: { zh: "關務署：入境旅客禁止攜帶物品", ja: "台湾関務署：持ち込み禁止品", en: "Customs Administration: items prohibited on arrival (Chinese)", url: "https://web.customs.gov.tw/taipei/singlehtml/3392?cntId=cus2_3392_3392_1342", published: "2026-08-24" },
  ecig: { zh: "關務署常見問答：旅客可以攜帶電子煙入境嗎？", ja: "台湾関務署 Q&A：電子たばこは持ち込めるか", en: "Taipei Customs: prohibited tobacco products (including e-cigarettes)", url: "https://web.customs.gov.tw/taipei/singlehtml/3130?cntId=cus2_168120_3130", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=5e14053a391049858903b4c6c8a2a65e", published: "2023-09-22" },
  aphia: { zh: "防檢署：入境旅客專區（出國必看不買清單）", ja: "台湾動植物防疫検疫署：入国旅客向け案内", en: "Taipei Customs: quarantine rules for fresh fruit, plants and animal products", url: "https://www.aphia.gov.tw/ws.php?id=4502", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=1c1ab06901934524b5c7494c42251bf7" },
  aphiaMeat: { zh: "防檢署：入境（回國）旅客攜帶動物及其產品檢疫", ja: "台湾動植物防疫検疫署：動物・畜産物の検疫", en: "Taipei Customs: quarantine rules for animal products such as meat", url: "https://www.aphia.gov.tw/ws.php?id=10726", enUrl: "https://web.customs.gov.tw/etaipei/singlehtml/3396?cntId=1c1ab06901934524b5c7494c42251bf7" },
  aphiaFine: { zh: "防檢署：違規之法令依據與罰則", ja: "台湾動植物防疫検疫署：違反時の罰則", en: "APHIA: penalties for breaking quarantine rules (Chinese)", url: "https://www.aphia.gov.tw/ws.php?id=4794" },
  animalLaw: { zh: "動物傳染病防治條例（第 45 條之 1）", ja: "台湾・動物伝染病防治条例（第45条の1）", en: "Act on the Prevention and Control of Infectious Animal Diseases, Article 45-1", url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=M0130003", enUrl: "https://law.moj.gov.tw/ENG/LawClass/LawAll.aspx?pcode=M0130003" },
} satisfies Record<string, Src>;

/** 每個出處都是 Src（enUrl 只有官方有英文頁的才有）；key 照 SRC_RAW */
export const SRC: { [K in keyof typeof SRC_RAW]: Src } = SRC_RAW;

/** 規定的數字（關務署、防檢署頁面原文）。改規定只改這裡 */
export const LIMITS = {
  /** 酒：免稅總量（公升），年滿 18 歲 */
  alcoholFreeL: 1.5,
  /** 酒：申報後以旅客身分可帶的上限（公升；大陸地區未開放進口的酒另限 1 公升，這裡不處理） */
  alcoholMaxL: 5,
  alcoholAge: 18,
  /** 菸：免稅（擇一）。捲菸 200 支、雪茄 25 支、加熱菸 200 支（菸絲 1 磅這個工具沒放） */
  cigFree: 200,
  cigarFree: 25,
  heatedFree: 200,
  /** 菸：申報後上限。捲菸 5 條＝1,000 支、雪茄 125 支、加熱菸 1,000 支 */
  cigMax: 1000,
  cigarMax: 125,
  heatedMax: 1000,
  tobaccoAge: 20,
  /** 其他行李物品（管制品、菸酒除外）完稅價格總值，新臺幣 */
  goodsFreeTwd: 35_000,
  /** 非處方西藥、中藥製劑、錠狀膠囊狀食品：每種、合計（瓶／盒…） */
  perKind: 12,
  perTotal: 36,
  /** 日拋隱形眼鏡：每種度數 60 片 */
  lensPerPower: 60,
  /** 茶葉、乾香菇、白米（食米）、熟花生、熟蒜頭、乾金針：各 1 公斤 */
  farmEachKg: 1,
  /** 農畜水產品類總量 6 公斤；食品價值 1,000 美元以下且 6 公斤內免向食藥署申請查驗 */
  foodTotalKg: 6,
  /** 新臺幣現金上限（超過要申報，超過部分退運） */
  cashTwd: 100_000,
} as const;

export type Level = "ok" | "declare" | "over" | "banned";
export type AgeBand = "u18" | "u20" | "adult";

export interface CustomsInput {
  age: AgeBand;
  /** 酒的總量（毫升） */
  alcoholMl: number;
  /** 捲菸（支） */
  cigs: number;
  cigars: number;
  /** 加熱菸（支；1 條＝200 支） */
  heated: number;
  ecig: boolean;
  /** 其他東西合計（新臺幣，已換算） */
  goodsTwd: number;
  /** 非處方藥（成藥）：最多的一種幾盒、全部幾盒 */
  otcMax: number;
  otcTotal: number;
  /** 錠狀、膠囊狀保健食品：最多的一種、全部 */
  suppMax: number;
  suppTotal: number;
  /** 日拋隱形眼鏡：同一度數最多幾片 */
  lensMax: number;
  teaKg: number;
  shiitakeKg: number;
  riceKg: number;
  /** 所有食品（零食、茶葉、香菇、米都算進去）總重 */
  foodKg: number;
  cashTwd: number;
}

export const EMPTY: CustomsInput = {
  age: "adult",
  alcoholMl: 0,
  cigs: 0,
  cigars: 0,
  heated: 0,
  ecig: false,
  goodsTwd: 0,
  otcMax: 0,
  otcTotal: 0,
  suppMax: 0,
  suppTotal: 0,
  lensMax: 0,
  teaKg: 0,
  shiitakeKg: 0,
  riceKg: 0,
  foodKg: 0,
  cashTwd: 0,
};

export type ItemId = "alcohol" | "tobacco" | "ecig" | "goods" | "otc" | "supp" | "lens" | "farm" | "food" | "cash";

export interface Finding {
  id: ItemId;
  level: Level;
  zh: string;
  ja: string;
  en: string;
}

const RANK: Record<Level, number> = { ok: 0, declare: 1, over: 2, banned: 3 };
export const worstLevel = (xs: { level: Level }[]): Level => xs.reduce<Level>((w, x) => (RANK[x.level] > RANK[w] ? x.level : w), "ok");

/** 浮點誤差：0.72×2＋… 這種加總不要變成 1.5000000001 */
const round2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => n.toLocaleString("en-US");

function alcohol(i: CustomsInput): Finding | null {
  if (i.alcoholMl <= 0) return null;
  const l = Math.round(i.alcoholMl) / 1000;
  const excess = Math.round(i.alcoholMl - LIMITS.alcoholFreeL * 1000) / 1000;
  if (i.age === "u18") return { id: "alcohol", level: "banned", zh: `酒類限年滿 ${LIMITS.alcoholAge} 歲的旅客攜帶。`, ja: `酒類は${LIMITS.alcoholAge}歳以上の旅客に限り持ち込めます。`, en: `Alcohol may only be brought in by travelers aged ${LIMITS.alcoholAge} or over.` };
  if (i.alcoholMl <= LIMITS.alcoholFreeL * 1000) return { id: "alcohol", level: "ok", zh: `酒共 ${l} 公升，在免稅 ${LIMITS.alcoholFreeL} 公升內。`, ja: `お酒は合計 ${l} リットルで、免税の ${LIMITS.alcoholFreeL} リットル以内です。`, en: `Alcohol totals ${l} L, within the ${LIMITS.alcoholFreeL} L duty-free allowance.` };
  if (i.alcoholMl <= LIMITS.alcoholMaxL * 1000)
    return {
      id: "alcohol",
      level: "declare",
      zh: `酒共 ${l} 公升，超過免稅 ${LIMITS.alcoholFreeL} 公升 ${excess} 公升：走紅線申報、超過的部分繳稅。`,
      ja: `お酒は合計 ${l} リットルで、免税の ${LIMITS.alcoholFreeL} リットルを ${excess} リットル超えています。赤の検査台で申告し、超えた分の税金を払います。`,
      en: `Alcohol totals ${l} L, which is ${excess} L over the ${LIMITS.alcoholFreeL} L duty-free allowance: use the red channel, declare it and pay tax on the excess.`,
    };
  return {
    id: "alcohol",
    level: "over",
    zh: `酒共 ${l} 公升，超過旅客申報上限 ${LIMITS.alcoholMaxL} 公升：超過的要有菸酒進口業執照用公司名義報關，否則退運。`,
    ja: `お酒は合計 ${l} リットルで、旅客が申告して持ち込める上限 ${LIMITS.alcoholMaxL} リットルを超えています。超えた分は酒類輸入業の許可が必要で、ない場合は積み戻しです。`,
    en: `Alcohol totals ${l} L, over the ${LIMITS.alcoholMaxL} L limit for travelers: the excess needs a tobacco-and-alcohol importer license and a company declaration; otherwise it will be returned.`,
  };
}

function tobacco(i: CustomsInput): Finding | null {
  const kinds = [
    { n: i.cigs, free: LIMITS.cigFree, max: LIMITS.cigMax, zh: "捲菸", ja: "紙巻たばこ", unitZh: "支", unitJa: "本", en: "cigarettes" },
    { n: i.cigars, free: LIMITS.cigarFree, max: LIMITS.cigarMax, zh: "雪茄", ja: "葉巻", unitZh: "支", unitJa: "本", en: "cigars" },
    { n: i.heated, free: LIMITS.heatedFree, max: LIMITS.heatedMax, zh: "加熱菸", ja: "加熱式たばこ", unitZh: "支", unitJa: "本", en: "heated tobacco sticks" },
  ].filter((k) => k.n > 0);
  if (!kinds.length) return null;
  if (i.age !== "adult") return { id: "tobacco", level: "banned", zh: `菸品限年滿 ${LIMITS.tobaccoAge} 歲的旅客攜帶。`, ja: `たばこは${LIMITS.tobaccoAge}歳以上の旅客に限り持ち込めます。`, en: `Tobacco may only be brought in by travelers aged ${LIMITS.tobaccoAge} or over.` };
  const heatedNote = i.heated > 0 ? { zh: "加熱菸只限衛福部核定的「指定菸品」，國外買的沒核定的不能帶入境。", ja: "加熱式たばこは台湾の衛生福利部が認めた「指定たばこ」に限られます。認められていない製品は持ち込めません。", en: "Heated tobacco is limited to designated products approved by Taiwan's Ministry of Health and Welfare. Products bought abroad that are not approved cannot be brought in." } : null;
  const overMax = kinds.find((k) => k.n > k.max);
  if (overMax)
    return {
      id: "tobacco",
      level: "over",
      zh: `${overMax.zh} ${fmt(overMax.n)} ${overMax.unitZh}，超過旅客申報上限 ${fmt(overMax.max)} ${overMax.unitZh}：超過的要有菸酒進口業執照，否則退運。${heatedNote?.zh ?? ""}`,
      ja: `${overMax.ja} ${fmt(overMax.n)} ${overMax.unitJa}は、申告して持ち込める上限 ${fmt(overMax.max)} ${overMax.unitJa}を超えています。超えた分は輸入業の許可が必要で、ない場合は積み戻しです。${heatedNote?.ja ?? ""}`,
      en: `${fmt(overMax.n)} ${overMax.en}, over the limit of ${fmt(overMax.max)} for travelers: the excess needs a tobacco importer license; otherwise it will be returned. ${heatedNote?.en ?? ""}`.trim(),
    };
  if (kinds.length > 1)
    return {
      id: "tobacco",
      level: "declare",
      zh: `免稅額是「捲菸 ${LIMITS.cigFree} 支，或雪茄 ${LIMITS.cigarFree} 支，或加熱菸 ${LIMITS.heatedFree} 支」三選一；兩種以上一起帶時怎麼合算官方頁沒寫，最保險是走紅線申報。${heatedNote?.zh ?? ""}`,
      ja: `免税は「紙巻たばこ ${LIMITS.cigFree} 本、または葉巻 ${LIMITS.cigarFree} 本、または加熱式たばこ ${LIMITS.heatedFree} 本」のいずれか一つです。2種類以上を持ち込むときの計算方法は公式ページに書かれていないため、赤の検査台で申告するのが確実です。${heatedNote?.ja ?? ""}`,
      en: `The duty-free allowance is ${LIMITS.cigFree} cigarettes, or ${LIMITS.cigarFree} cigars, or ${LIMITS.heatedFree} heated tobacco sticks: choose one. The official page does not say how to count mixed tobacco, so use the red channel to be safe. ${heatedNote?.en ?? ""}`.trim(),
    };
  const k = kinds[0];
  if (k.n <= k.free) return { id: "tobacco", level: heatedNote ? "declare" : "ok", zh: `${k.zh} ${fmt(k.n)} ${k.unitZh}，在免稅 ${k.free} ${k.unitZh}內。${heatedNote?.zh ?? ""}`, ja: `${k.ja} ${fmt(k.n)} ${k.unitJa}で、免税の ${k.free} ${k.unitJa}以内です。${heatedNote?.ja ?? ""}`, en: `${fmt(k.n)} ${k.en}, within the duty-free allowance of ${k.free}. ${heatedNote?.en ?? ""}`.trim() };
  return {
    id: "tobacco",
    level: "declare",
    zh: `${k.zh} ${fmt(k.n)} ${k.unitZh}，超過免稅 ${k.free} ${k.unitZh} ${fmt(k.n - k.free)} ${k.unitZh}：走紅線申報、繳稅。${heatedNote?.zh ?? ""}`,
    ja: `${k.ja} ${fmt(k.n)} ${k.unitJa}で、免税の ${k.free} ${k.unitJa}を ${fmt(k.n - k.free)} ${k.unitJa}超えています。赤の検査台で申告し、税金を払います。${heatedNote?.ja ?? ""}`,
    en: `${fmt(k.n)} ${k.en}, ${fmt(k.n - k.free)} over the duty-free allowance of ${k.free}: use the red channel, declare them and pay tax. ${heatedNote?.en ?? ""}`.trim(),
  };
}

/** 每種 12、合計 36 的那幾類（成藥、保健食品） */
function perKind(id: "otc" | "supp", max: number, total: number): Finding | null {
  if (max <= 0 && total <= 0) return null;
  const t = Math.max(total, max);
  const zhName = id === "otc" ? "成藥（非處方藥）" : "錠狀、膠囊狀保健食品";
  const jaName = id === "otc" ? "市販薬（処方箋のいらない薬）" : "錠剤・カプセルの健康食品";
  const enName = id === "otc" ? "Non-prescription medicine" : "Supplements in tablet or capsule form";
  if (max <= LIMITS.perKind && t <= LIMITS.perTotal)
    return { id, level: "ok", zh: `${zhName}最多一種 ${max} 盒、共 ${t} 盒，在每種 ${LIMITS.perKind}、合計 ${LIMITS.perTotal} 以內。`, ja: `${jaName}は1種類最大 ${max} 個・合計 ${t} 個で、1種類 ${LIMITS.perKind}・合計 ${LIMITS.perTotal} 以内です。`, en: `${enName}: ${max} at most of any one kind and ${t} in total, within the limits of ${LIMITS.perKind} per kind and ${LIMITS.perTotal} in total.` };
  const why = max > LIMITS.perKind ? { zh: `有一種 ${max} 盒，超過每種 ${LIMITS.perKind}`, ja: `1種類が ${max} 個で、1種類 ${LIMITS.perKind} を超えています`, en: `one kind has ${max} units, over the limit of ${LIMITS.perKind} per kind` } : { zh: `共 ${t} 盒，超過合計 ${LIMITS.perTotal}`, ja: `合計 ${t} 個で、合計 ${LIMITS.perTotal} を超えています`, en: `${t} units in total, over the limit of ${LIMITS.perTotal}` };
  return {
    id,
    level: "over",
    zh: `${zhName}${why.zh}：超過關務署寫的旅客自用限量。超過時怎麼辦官方頁沒寫，走紅線問海關，或減量。`,
    ja: `${jaName}は${why.ja}。関務署が定める旅客の自己使用の上限を超えています。超えた場合の扱いは公式ページに書かれていないため、赤の検査台で確認するか、量を減らしてください。`,
    en: `${enName}: ${why.en}. That is over the personal-use limit set by Customs. The official page does not say what happens above the limit, so use the red channel and ask Customs, or bring less.`,
  };
}

export function checkCustoms(i: CustomsInput): Finding[] {
  const out: (Finding | null)[] = [alcohol(i), tobacco(i)];
  if (i.ecig)
    out.push({
      id: "ecig",
      level: "banned",
      zh: "電子煙：菸害防制法禁止輸入各式電子煙，使用者也會被罰 2 千到 1 萬元。",
      ja: "電子たばこ：台湾の煙害防止法で電子たばこの輸入は禁止されています。使用者にも2千〜1万台湾ドルの罰金があります。",
      en: "E-cigarettes: Taiwan's Tobacco Hazards Prevention Act bans importing any kind of e-cigarette, and users can be fined NT$2,000 to NT$10,000.",
    });
  if (i.goodsTwd > 0)
    out.push(
      i.goodsTwd <= LIMITS.goodsFreeTwd
        ? { id: "goods", level: "ok", zh: `其他東西合計約 ${fmt(Math.round(i.goodsTwd))} 元，在免稅 ${fmt(LIMITS.goodsFreeTwd)} 元內。`, ja: `その他の品物は合計約 ${fmt(Math.round(i.goodsTwd))} 台湾ドルで、免税の ${fmt(LIMITS.goodsFreeTwd)} 台湾ドル以内です。`, en: `Other goods total about NT$${fmt(Math.round(i.goodsTwd))}, within the NT$${fmt(LIMITS.goodsFreeTwd)} duty-free allowance.` }
        : {
            id: "goods",
            level: "declare",
            zh: `其他東西合計約 ${fmt(Math.round(i.goodsTwd))} 元，超過免稅 ${fmt(LIMITS.goodsFreeTwd)} 元：走紅線申報、超過的部分課稅。`,
            ja: `その他の品物は合計約 ${fmt(Math.round(i.goodsTwd))} 台湾ドルで、免税の ${fmt(LIMITS.goodsFreeTwd)} 台湾ドルを超えています。赤の検査台で申告し、超えた分に課税されます。`,
            en: `Other goods total about NT$${fmt(Math.round(i.goodsTwd))}, over the NT$${fmt(LIMITS.goodsFreeTwd)} duty-free allowance: use the red channel; the excess is taxed.`,
          },
    );
  out.push(perKind("otc", i.otcMax, i.otcTotal), perKind("supp", i.suppMax, i.suppTotal));
  if (i.lensMax > 0)
    out.push(
      i.lensMax <= LIMITS.lensPerPower
        ? { id: "lens", level: "ok", zh: `日拋隱形眼鏡同一度數 ${i.lensMax} 片，在 ${LIMITS.lensPerPower} 片內。`, ja: `1日使い捨てコンタクトは同じ度数で ${i.lensMax} 枚、${LIMITS.lensPerPower} 枚以内です。`, en: `Daily contact lenses: ${i.lensMax} lenses of the same power, within the limit of ${LIMITS.lensPerPower}.` }
        : { id: "lens", level: "over", zh: `日拋隱形眼鏡同一度數 ${i.lensMax} 片，超過關務署寫的自用限量 ${LIMITS.lensPerPower} 片，走紅線問海關或減量。`, ja: `1日使い捨てコンタクトは同じ度数で ${i.lensMax} 枚、関務署が定める自己使用の上限 ${LIMITS.lensPerPower} 枚を超えています。申告して確認するか、量を減らしてください。`, en: `Daily contact lenses: ${i.lensMax} lenses of the same power, over the personal-use limit of ${LIMITS.lensPerPower} set by Customs. Use the red channel and ask Customs, or bring fewer.` },
    );
  const farm = [
    { kg: i.teaKg, zh: "茶葉", ja: "お茶の葉", en: "tea" },
    { kg: i.shiitakeKg, zh: "乾香菇", ja: "干し椎茸", en: "dried shiitake" },
    { kg: i.riceKg, zh: "白米", ja: "お米", en: "milled rice" },
  ].filter((f) => f.kg > 0);
  if (farm.length) {
    const over = farm.filter((f) => f.kg > LIMITS.farmEachKg);
    out.push(
      over.length
        ? { id: "farm", level: "over", zh: `${over.map((f) => `${f.zh} ${f.kg} 公斤`).join("、")}：每樣限 ${LIMITS.farmEachKg} 公斤，超過要經濟部國貿署的輸入許可。`, ja: `${over.map((f) => `${f.ja} ${f.kg} kg`).join("・")}：それぞれ ${LIMITS.farmEachKg} kg までで、超えると台湾の輸入許可が必要です。`, en: `${over.map((f) => `${f.en} ${f.kg} kg`).join(", ")}: the limit is ${LIMITS.farmEachKg} kg each; anything over that requires an import permit from Taiwan's International Trade Administration.` }
        : { id: "farm", level: "ok", zh: `${farm.map((f) => `${f.zh} ${f.kg} 公斤`).join("、")}，每樣都在 ${LIMITS.farmEachKg} 公斤內。`, ja: `${farm.map((f) => `${f.ja} ${f.kg} kg`).join("・")}で、それぞれ ${LIMITS.farmEachKg} kg 以内です。`, en: `${farm.map((f) => `${f.en} ${f.kg} kg`).join(", ")}, each within ${LIMITS.farmEachKg} kg.` },
    );
  }
  const foodKg = Math.max(i.foodKg, round2(i.teaKg + i.shiitakeKg + i.riceKg));
  if (foodKg > 0)
    out.push(
      foodKg <= LIMITS.foodTotalKg
        ? { id: "food", level: "ok", zh: `食品共 ${foodKg} 公斤，在 ${LIMITS.foodTotalKg} 公斤內（價值也要在 1,000 美元以下才免查驗）。`, ja: `食品は合計 ${foodKg} kg で、${LIMITS.foodTotalKg} kg 以内です（金額も1,000米ドル以下なら食品検査の申請は不要）。`, en: `Food totals ${foodKg} kg, within ${LIMITS.foodTotalKg} kg (the value must also be US$1,000 or less to avoid needing a food inspection application).` }
        : { id: "food", level: "over", zh: `食品共 ${foodKg} 公斤，超過 ${LIMITS.foodTotalKg} 公斤：農畜水產品超過總量限制，一般食品要向食藥署申請查驗。`, ja: `食品は合計 ${foodKg} kg で、${LIMITS.foodTotalKg} kg を超えています。農畜水産品の総量制限を超えているため、一般食品は台湾の食品検査の申請が必要です。`, en: `Food totals ${foodKg} kg, over ${LIMITS.foodTotalKg} kg: this exceeds the total limit for agricultural products, and ordinary food requires a food inspection application with Taiwan's Food and Drug Administration.` },
    );
  if (i.cashTwd > 0)
    out.push(
      i.cashTwd <= LIMITS.cashTwd
        ? { id: "cash", level: "ok", zh: `新臺幣現金 ${fmt(i.cashTwd)} 元，在 ${fmt(LIMITS.cashTwd)} 元內。`, ja: `台湾ドル現金 ${fmt(i.cashTwd)} 元で、${fmt(LIMITS.cashTwd)} 元以内です。`, en: `NT$${fmt(i.cashTwd)} in cash, within the NT$${fmt(LIMITS.cashTwd)} limit.` }
        : { id: "cash", level: "declare", zh: `新臺幣現金 ${fmt(i.cashTwd)} 元，超過 ${fmt(LIMITS.cashTwd)} 元：要申報，超過的部分退運或留關；沒申報的超過部分沒入。`, ja: `台湾ドル現金 ${fmt(i.cashTwd)} 元で、${fmt(LIMITS.cashTwd)} 元を超えています。申告が必要で、超えた分は持ち込めません（申告しないと超過分は没収）。`, en: `NT$${fmt(i.cashTwd)} in cash, over the NT$${fmt(LIMITS.cashTwd)} limit: you must declare it, and the excess cannot be brought in (any undeclared excess is confiscated).` },
    );
  return out.filter((x): x is Finding => x !== null);
}

/** 酒的常見容量（毫升），按鈕用 */
export const BOTTLES = [
  { id: "can", ml: 350, zh: "啤酒罐 350ml", ja: "缶ビール 350ml", en: "Beer can, 350 ml" },
  { id: "yongo", ml: 720, zh: "清酒四合瓶 720ml", ja: "四合瓶 720ml", en: "Sake bottle, 720 ml" },
  { id: "wine", ml: 750, zh: "葡萄酒、威士忌 750ml", ja: "ワイン・ウイスキー 750ml", en: "Wine or whisky, 750 ml" },
  { id: "issho", ml: 1800, zh: "一升瓶 1.8L", ja: "一升瓶 1.8L", en: "Large sake bottle, 1.8 L" },
] as const;
export type BottleId = (typeof BOTTLES)[number]["id"];
export const bottlesMl = (counts: Partial<Record<BottleId, number>>) => BOTTLES.reduce((s, b) => s + b.ml * (counts[b.id] ?? 0), 0);

/** 品項速查：點一個品項直接看答案（Gemini 一輪建議：吃具體商品的長尾，比填計算器快） */
export interface QuickItem {
  id: string;
  zh: string;
  ja: string;
  en: string;
  level: Level;
  ansZh: string;
  ansJa: string;
  ansEn: string;
  src: keyof typeof SRC;
}
export const QUICK: QuickItem[] = [
  { id: "sake", zh: "清酒、威士忌", ja: "日本酒・ウイスキー", en: "Sake, whisky and other spirits", level: "ok", ansZh: "年滿 18 歲每人免稅 1.5 公升（約兩瓶 720ml）；超過走紅線申報繳稅，旅客最多 5 公升。", ansJa: "18歳以上は1人1.5リットル（四合瓶約2本）まで免税。超えたら赤の検査台で申告・納税が必要で、持ち込みは最大5リットルまでです。", ansEn: "Travelers aged 18 or over get 1.5 L of alcohol duty-free per person (about two 720 ml bottles). Above that, use the red channel and pay tax; the most a traveler can bring is 5 L.", src: "tobaccoAlcohol" },
  { id: "cig", zh: "香菸", ja: "紙巻たばこ", en: "Cigarettes", level: "ok", ansZh: "年滿 20 歲免稅捲菸 200 支（1 條）；超過走紅線，旅客最多 5 條（1,000 支）。", ansJa: "20歳以上は紙巻たばこ200本（1カートン）まで免税。超えたら申告が必要で、持ち込みは最大5カートン（1,000本）までです。", ansEn: "Travelers aged 20 or over get 200 cigarettes (one carton) duty-free. Above that, use the red channel; the most a traveler can bring is 5 cartons (1,000 cigarettes).", src: "tobaccoAlcohol" },
  { id: "heated", zh: "加熱菸、菸彈", ja: "加熱式たばこ", en: "Heated tobacco sticks", level: "declare", ansZh: "只限衛福部核定的「指定菸品」，免稅 200 支；國外買、沒核定的不能帶。不確定是不是核定品項，走紅線問海關。", ansJa: "台湾で認められた「指定たばこ」のみ、200本まで免税。認められていない製品は持ち込めません。分からなければ申告して確認を。", ansEn: "Only designated products approved by Taiwan's Ministry of Health and Welfare are allowed, up to 200 sticks duty-free. Products bought abroad that are not approved cannot be brought in. If you are unsure, use the red channel and ask.", src: "tobaccoAlcohol" },
  { id: "ecig", zh: "電子煙", ja: "電子たばこ", en: "E-cigarettes and vapes", level: "banned", ansZh: "不能帶：菸害防制法禁止輸入各式電子煙。", ansJa: "持ち込めません。台湾の煙害防止法で電子たばこの輸入は禁止。", ansEn: "Not allowed: Taiwan's Tobacco Hazards Prevention Act bans importing any kind of e-cigarette.", src: "ecig" },
  { id: "meat", zh: "肉乾、火腿、香腸、肉鬆", ja: "ジャーキー・ハム・ソーセージ", en: "Meat snacks: jerky, ham, sausage, pork floss", level: "banned", ansZh: "不要帶：肉類產品要附出口國政府的動物檢疫證明書、工廠還要經防檢署認可，一般伴手禮沒有。沒申請檢疫罰 1 萬到 100 萬元。", ansJa: "持ち込まないでください。肉製品は輸出国政府の検疫証明書と認可工場が必要で、普通のお土産は該当しません。検疫を受けないと1万〜100万台湾ドルの罰金。", ansEn: "Do not bring them. Meat products need an animal quarantine certificate from the exporting country's government and a plant approved by Taiwan's APHIA, which ordinary souvenirs do not have. Skipping quarantine is fined NT$10,000 to NT$1,000,000.", src: "aphiaMeat" },
  { id: "fruit", zh: "新鮮水果", ja: "生の果物", en: "Fresh fruit", level: "banned", ansZh: "不能帶：新鮮水果、瓜果列在旅客不得攜帶的清單（含託運行李）。", ansJa: "持ち込めません。生の果物は旅客の持ち込み禁止品です（預け荷物も同じ）。", ansEn: "Not allowed: fresh fruit is on the list of items travelers may not bring in, including in checked bags.", src: "aphia" },
  { id: "plant", zh: "盆栽、帶土植物", ja: "鉢植え・土付きの植物", en: "Potted plants and plants with soil", level: "banned", ansZh: "不能帶：土壤、帶土的植物都不行。沒申請檢疫的植物罰 3 千到 1 萬 5 千元。", ansJa: "持ち込めません。土や土の付いた植物は不可。検疫を受けないと3千〜1万5千台湾ドルの罰金。", ansEn: "Not allowed: soil and plants with soil are banned. Bringing in plants without quarantine carries a fine of NT$3,000 to NT$15,000.", src: "aphiaFine" },
  { id: "otc", zh: "感冒藥、胃藥", ja: "風邪薬・胃腸薬", en: "Cold and stomach medicine", level: "ok", ansZh: "成藥每種最多 12 盒、全部合計 36 盒；處方藥沒處方箋限 2 個月用量。", ansJa: "市販薬は1種類12個まで、合計36個まで。処方薬は処方箋なしで2か月分まで。", ansEn: "Non-prescription medicine: up to 12 boxes of each kind and 36 in total. Prescription medicine without a prescription: up to a 2-month supply.", src: "drugs" },
  { id: "supp", zh: "保健食品（錠狀、膠囊）", ja: "サプリ（錠剤・カプセル）", en: "Supplements (tablets and capsules)", level: "ok", ansZh: "每種最多 12 瓶、合計 36 瓶。", ansJa: "1種類12個まで、合計36個まで。", ansEn: "Up to 12 bottles of each kind and 36 in total.", src: "drugs" },
  { id: "lens", zh: "日拋隱形眼鏡", ja: "1日使い捨てコンタクト", en: "Daily contact lenses", level: "ok", ansZh: "每種度數 60 片。", ansJa: "度数ごとに60枚まで。", ansEn: "60 lenses per power.", src: "drugs" },
  { id: "cosme", zh: "化妝品、保養品", ja: "化粧品・スキンケア", en: "Cosmetics and skin care", level: "ok", ansZh: "關務署化粧品頁沒寫件數上限，算進其他物品的 3 萬 5 千元；玻璃安瓿裝的要先向食藥署申請。", ansJa: "化粧品のページに個数の上限は書かれていません。「その他の品物」（3万5千台湾ドルまで）の枠に含まれます。ガラスのアンプル入りは事前申請が必要。", ansEn: "The Customs cosmetics page does not list a quantity limit, so they count toward the NT$35,000 allowance for other goods. Cosmetics in glass ampoules need prior approval from Taiwan's Food and Drug Administration.", src: "cosmetics" },
  { id: "tea", zh: "茶葉、乾香菇、米", ja: "お茶の葉・干し椎茸・お米", en: "Tea, dried shiitake and rice", level: "ok", ansZh: "每樣 1 公斤；農畜水產品總量 6 公斤。", ansJa: "それぞれ1 kgまで。農畜水産品の合計は6 kgまで。", ansEn: "1 kg of each, and 6 kg of agricultural products in total.", src: "food" },
  { id: "snack", zh: "零食、點心", ja: "お菓子", en: "Snacks and sweets", level: "ok", ansZh: "食品價值 1,000 美元以下、6 公斤以內免向食藥署申請查驗；含肉的不要帶。", ansJa: "食品は1,000米ドル以下・6 kg以内なら検査申請は不要。肉入りのものは避けてください。", ansEn: "No food inspection application is needed for food worth US$1,000 or less and up to 6 kg. Avoid anything containing meat.", src: "food" },
  { id: "cash", zh: "現金", ja: "現金", en: "Cash", level: "ok", ansZh: "新臺幣 10 萬元、人民幣 2 萬元為限；外幣超過等值 1 萬美元要申報。", ansJa: "台湾ドルは10万元、人民元は2万元まで。外貨は1万米ドル相当を超えたら申告。", ansEn: "Limits are NT$100,000 and RMB 20,000. Foreign currency worth more than US$10,000 must be declared.", src: "cash" },
];
