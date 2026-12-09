// 「台灣跟日本寫法不同的常見漢字」100 字（2026-12-02，流量研究 #11；GSC 有人搜「發 日文」「發 日文漢字」）。
// 字形依據：文化庁「常用漢字表」（2010 年內閣告示，新字体）對照台灣教育部「常用國字標準字體」的繁體字形；
// 兩邊都是同一個字的不同寫法，所以 TW_TO_JP（kanji-jp.ts）裡一定要有同一組——單元測試會檢查。
// 讀音：常用漢字表的音訓（只列最常用的，不是全部）；例詞選日常看得到的（地名、看板、菜單、車站）。
// 一行：台灣繁體｜日文｜讀音｜例詞｜例詞讀音｜例詞意思（中）｜例詞意思（英）
import { TW_TO_JP } from "@/features/kanji-jp/lib/kanji-jp";

export interface CommonKanji {
  tw: string;
  jp: string;
  reading: string;
  word: string;
  wordKana: string;
  zh: string;
  en: string;
}

const TABLE = `
發|発|ハツ・ホツ|出発|しゅっぱつ|出發|departure
學|学|ガク・まなぶ|大学|だいがく|大學|university
國|国|コク・くに|外国|がいこく|外國|foreign country
會|会|カイ・エ・あう|会社|かいしゃ|公司|company
來|来|ライ・くる|来月|らいげつ|下個月|next month
體|体|タイ・テイ・からだ|体験|たいけん|體驗|experience
鐵|鉄|テツ|地下鉄|ちかてつ|地鐵|subway
點|点|テン|交差点|こうさてん|十字路口|intersection
變|変|ヘン・かわる|変更|へんこう|變更|change
邊|辺|ヘン・あたり|周辺|しゅうへん|周邊|surroundings
讀|読|ドク・よむ|読書|どくしょ|讀書|reading
賣|売|バイ・うる|売店|ばいてん|販賣部|kiosk
驛|駅|エキ|駅前|えきまえ|車站前|in front of the station
號|号|ゴウ|番号|ばんごう|號碼|number
當|当|トウ・あたる|当日|とうじつ|當天|the same day
對|対|タイ・ツイ|対応|たいおう|因應、支援|support
實|実|ジツ・み|現実|げんじつ|現實|reality
寫|写|シャ・うつす|写真|しゃしん|照片|photograph
氣|気|キ・ケ|天気|てんき|天氣|weather
圖|図|ズ・ト|地図|ちず|地圖|map
經|経|ケイ・キョウ・へる|経由|けいゆ|經由|via
關|関|カン・せき|関西|かんさい|關西|Kansai region
戰|戦|セン・たたかう|戦争|せんそう|戰爭|war
傳|伝|デン・つたえる|伝統|でんとう|傳統|tradition
樂|楽|ガク・ラク・たのしい|楽天|らくてん|樂天（公司名）|Rakuten
藥|薬|ヤク・くすり|薬局|やっきょく|藥局|pharmacy
醫|医|イ|医院|いいん|診所|clinic
觀|観|カン|観光|かんこう|觀光|sightseeing
歡|歓|カン|歓迎|かんげい|歡迎|welcome
臺|台|ダイ・タイ|台湾|たいわん|臺灣|Taiwan
灣|湾|ワン|湾岸|わんがん|海灣沿岸|bay area
圓|円|エン・まるい|千円|せんえん|一千日圓|1,000 yen
兩|両|リョウ|両替|りょうがえ|換錢|currency exchange
與|与|ヨ・あたえる|関与|かんよ|參與|involvement
萬|万|マン・バン|一万円|いちまんえん|一萬日圓|10,000 yen
黑|黒|コク・くろ|黒字|くろじ|盈餘|surplus
輕|軽|ケイ・かるい|軽食|けいしょく|輕食|light meal
舊|旧|キュウ|旧館|きゅうかん|舊館|old wing
歸|帰|キ・かえる|帰国|きこく|回國|return home
廣|広|コウ・ひろい|広場|ひろば|廣場|plaza
縣|県|ケン|県庁|けんちょう|縣政府|prefectural office
區|区|ク|区役所|くやくしょ|區公所|ward office
絲|糸|シ・いと|糸島|いとしま|糸島（福岡的地名）|Itoshima (place in Fukuoka)
緣|縁|エン・ふち|縁結び|えんむすび|結緣|matchmaking charm
綠|緑|リョク・みどり|緑茶|りょくちゃ|綠茶|green tea
價|価|カ・あたい|価格|かかく|價格|price
假|仮|カ・ケ・かり|仮設|かせつ|臨時設施|temporary
擔|担|タン・かつぐ|担当|たんとう|負責人|person in charge
單|単|タン|単品|たんぴん|單點|à la carte
團|団|ダン・トン|団体|だんたい|團體|group
斷|断|ダン・たつ|禁断|きんだん|禁忌|forbidden
繼|継|ケイ・つぐ|乗り継ぎ|のりつぎ|轉乘|transfer
續|続|ゾク・つづく|続き|つづき|後續|continuation
總|総|ソウ|総合|そうごう|綜合|comprehensive
條|条|ジョウ|条件|じょうけん|條件|condition
讓|譲|ジョウ・ゆずる|譲渡|じょうと|轉讓|transfer of ownership
處|処|ショ|処方箋|しょほうせん|處方箋|prescription
賴|頼|ライ・たのむ|依頼|いらい|委託|request
禮|礼|レイ|礼儀|れいぎ|禮儀|manners
靈|霊|レイ・リョウ|霊園|れいえん|靈園|cemetery
龍|竜|リュウ・たつ|竜巻|たつまき|龍捲風|tornado
亂|乱|ラン・みだれる|混乱|こんらん|混亂|confusion
覽|覧|ラン|閲覧|えつらん|瀏覽|browsing
豐|豊|ホウ・ゆたか|豊田|とよた|豐田（地名、車廠）|Toyota (place name)
寶|宝|ホウ・たから|宝くじ|たからくじ|彩券|lottery ticket
步|歩|ホ・ブ・あるく|散歩|さんぽ|散步|a walk
沒|没|ボツ|没収|ぼっしゅう|沒收|confiscation
每|毎|マイ|毎日|まいにち|每天|every day
滿|満|マン・みちる|満席|まんせき|客滿|fully booked
靜|静|セイ・ジョウ・しずか|静岡|しずおか|靜岡（地名）|Shizuoka
爭|争|ソウ・あらそう|競争|きょうそう|競爭|competition
聲|声|セイ・こえ|声優|せいゆう|聲優|voice actor
數|数|スウ・かず|数量|すうりょう|數量|quantity
聽|聴|チョウ・きく|視聴|しちょう|收看收聽|viewing
廳|庁|チョウ|県庁|けんちょう|縣政府|prefectural office
畫|画|ガ・カク|映画|えいが|電影|movie
壞|壊|カイ・こわす|破壊|はかい|破壞|destruction
懷|懐|カイ・ふところ|懐かしい|なつかしい|懷念|nostalgic
擴|拡|カク|拡大|かくだい|放大|enlargement
覺|覚|カク・おぼえる|覚える|おぼえる|記住|to remember
鄉|郷|キョウ・ゴウ|故郷|ふるさと|故鄉|hometown
險|険|ケン・けわしい|危険|きけん|危險|danger
檢|検|ケン|検索|けんさく|搜尋|search
驗|験|ケン|試験|しけん|考試|exam
權|権|ケン・ゴン|権利|けんり|權利|right
獻|献|ケン・コン|献立|こんだて|菜單、菜色|menu
嚴|厳|ゲン・ゴン・きびしい|厳禁|げんきん|嚴禁|strictly prohibited
效|効|コウ・きく|効果|こうか|效果|effect
證|証|ショウ|免許証|めんきょしょう|駕照、證件|license
說|説|セツ・ゼイ|説明|せつめい|說明|explanation
稅|税|ゼイ|消費税|しょうひぜい|消費稅|consumption tax
脫|脱|ダツ・ぬぐ|脱衣所|だついじょ|更衣處|changing room
櫻|桜|オウ・さくら|桜島|さくらじま|櫻島（地名）|Sakurajima
麵|麺|メン|拉麺|らーめん|拉麵|ramen
內|内|ナイ・うち|案内|あんない|導覽、指引|guidance
橫|横|オウ・よこ|横断歩道|おうだんほどう|斑馬線|crosswalk
鹽|塩|エン・しお|塩|しお|鹽|salt
應|応|オウ|応募|おうぼ|報名、應徵|application
溫|温|オン・あたたかい|温泉|おんせん|溫泉|hot spring
濱|浜|ヒン・はま|横浜|よこはま|橫濱（地名）|Yokohama
`.trim();

export const COMMON_KANJI: CommonKanji[] = TABLE.split("\n").map((line) => {
  const [tw, jp, reading, word, wordKana, zh, en] = line.split("|");
  return { tw, jp, reading, word, wordKana, zh, en };
});

/** 輸入一個字（繁體或日文新字體都行）→ 找常見 100 字表；沒有就回 null */
export function findCommon(ch: string): CommonKanji | null {
  return COMMON_KANJI.find((k) => k.tw === ch || k.jp === ch) ?? null;
}

/** 輸入一個字 → 在完整對照表（200 多組）裡找：回 { tw, jp }；兩邊寫法一樣、或不在表裡回 null */
export function findPair(ch: string): { tw: string; jp: string } | null {
  const jp = TW_TO_JP.get(ch);
  if (jp) return { tw: ch, jp };
  for (const [t, j] of TW_TO_JP) if (j === ch) return { tw: t, jp: j };
  return null;
}
