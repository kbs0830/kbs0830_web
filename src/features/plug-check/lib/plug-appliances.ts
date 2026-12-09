// 「台灣電器帶去日本能用嗎」常見電器清單（2026-12-02，流量研究 #9）。
// 方向：中文、英文＝台灣電器帶去日本（110V/60Hz → 100V，東日本 50Hz／西日本 60Hz）；日文＝日本電器帶去台灣（100V → 110V/60Hz）。
// 數字都由電壓比算出來：功率跟電壓平方成正比，(100/110)² ≈ 0.83、(110/100)² ≈ 1.21。這是估算，不是安規認證。
// 來源：台灣 110V/60Hz 見台灣電力公司；日本 100V、東 50Hz／西 60Hz 見資源エネルギー庁（METI）能源教育資料；電器安全規範見 METI 電気用品安全法。
import type { Level } from "@/features/plug-check/lib/plug-check";

type L3 = readonly [zh: string, en: string, ja: string];
export interface Appliance {
  id: string;
  name: L3;
  level: Level;
  /** 一句話結論＋原因 */
  answer: L3;
  /** 出發前要看哪裡、要注意什麼 */
  check: L3;
}

export const APPLIANCE_SOURCES = [
  { label: "資源エネルギー庁（METI）：電気の周波数（東日本50Hz・西日本60Hz）", url: "https://energy-kyoiku.meti.go.jp/assets/114/m_energy_p48-51.pdf" },
  { label: "経済産業省：電気用品安全法（PSE）", url: "https://www.meti.go.jp/policy/consumer/seian/denan/" },
  { label: "台灣電力公司", url: "https://www.taipower.com.tw/" },
] as const;

export const APPLIANCES: Appliance[] = [
  {
    id: "hairdryer",
    name: ["吹風機", "Hair dryer", "ドライヤー"],
    level: "warn",
    answer: [
      "能用，但風力和熱度會變弱：110V 的吹風機插日本 100V，功率剩約 83%（1,200W 變約 1,000W）。標 220–240V 的不要直接插。",
      "Works, but weaker: a 110V hair dryer on Japan's 100V runs at about 83% power (1,200W becomes roughly 1,000W). Do not plug in one marked 220–240V.",
      "使えますが熱くなりやすいです。日本の100V用を台湾（110V）で使うと電圧が約10%高く、出力は約121%（1,200Wなら約1,450W）になります。「海外対応」「100–240V」表示のものが安心です。",
    ],
    check: [
      "看機身標籤的電壓（V）跟瓦數（W）；標「110–120V」或「100–240V」都沒問題。三孔插頭要帶轉接頭（日本插座多是兩孔）。",
      "Read the voltage (V) and wattage (W) on the label; \"110–120V\" or \"100–240V\" is fine. A three-pin plug needs an adapter (most Japanese sockets have two holes).",
      "本体ラベルの電圧（V）とワット数（W）を確認。出力が上がる分、髪や本体が熱くなりすぎないよう短時間で使ってください。",
    ],
  },
  {
    id: "curling",
    name: ["離子夾／電棒夾／直髮夾", "Hair straightener / curling iron", "ヘアアイロン"],
    level: "warn",
    answer: [
      "能用，但升溫比較慢、實際溫度略低（電壓差約 10%）。有 110／220V 切換開關的，切在 110V 檔。",
      "Works, but heats up slower and runs a little cooler (about 10% lower voltage). If it has a 110/220V switch, set it to 110V.",
      "使えますが、電圧が約10%高くなるため、設定温度より熱くなることがあります。電圧切替つきのものは台湾では110V側にしてください。",
    ],
    check: [
      "標「100–240V」的海外對應款完全沒問題。標 220–240V 的專用款不要直接插，需要變壓器。",
      "Models marked \"100–240V\" are fine. Models rated only for 220–240V need a transformer.",
      "「海外対応（100–240V）」表示のものは問題なし。100V専用のものは、温度を低めに設定して使ってください。",
    ],
  },
  {
    id: "laptop",
    name: ["筆電／平板／相機充電器", "Laptop / tablet / camera charger", "ノートPC・タブレット・カメラの充電器"],
    level: "ok",
    answer: [
      "可以直接用。這類充電器幾乎都支援 100–240V，電壓、頻率都不用管，插頭插得進去就行。",
      "Fine as is. These chargers almost always take 100–240V, so voltage and frequency do not matter; you only need the plug to fit.",
      "そのまま使えます。こうした充電器はほとんどが100–240V対応なので、電圧・周波数は気にせず、プラグの形が合えば大丈夫です。",
    ],
    check: [
      "看充電器上的 INPUT 一行：寫 100–240V 就沒問題。三孔電源線（B 型）要帶三轉二轉接頭。",
      "Check the INPUT line on the charger: if it says 100–240V you are done. A three-pin cord (type B) needs a 3-to-2 adapter.",
      "充電器の INPUT 表示で「100–240V」を確認。台湾のコンセントは日本のプラグがそのまま差せます。",
    ],
  },
  {
    id: "phone",
    name: ["手機快充／行動電源／耳機充電", "Phone fast charger / power bank / earbuds", "スマホ急速充電器・モバイルバッテリー"],
    level: "ok",
    answer: [
      "可以直接用。手機充電頭（含 USB-C PD 快充）、行動電源的充電頭都是 100–240V，不用變壓器。",
      "Fine as is. Phone chargers (including USB-C PD fast chargers) and power-bank chargers take 100–240V; no transformer needed.",
      "そのまま使えます。スマホの充電器（USB-C PD急速充電を含む）やモバイルバッテリーの充電器は100–240V対応で、変圧器は不要です。",
    ],
    check: [
      "台灣的兩孔扁插頭可以插進日本插座。想同時充多個裝置，帶一個多孔 USB 充電頭最省插座。",
      "A Taiwanese two-flat-pin plug fits Japanese sockets. If you charge several devices, one multi-port USB charger saves sockets.",
      "充電器の表示が100–240Vなら問題なし。ケーブルだけ持っていけば、現地の充電器でも充電できます。",
    ],
  },
  {
    id: "toothbrush",
    name: ["電動牙刷／刮鬍刀", "Electric toothbrush / shaver", "電動歯ブラシ・シェーバー"],
    level: "ok",
    answer: [
      "大多可以用：充電座多半支援 100–240V；只標 110V 的，日本 100V 也在可接受範圍（差約 9%），只是充電略慢。",
      "Mostly fine: most charging bases take 100–240V, and one marked only 110V is still within range on 100V (about 9% lower); it just charges slightly slower.",
      "ほとんど使えます。充電台は100–240V対応が多く、100V専用のものも台湾の110V（約10%高）は許容範囲です。",
    ],
    check: [
      "看充電座或變壓器背面的 INPUT。無線充電座（感應式）也看同一行。",
      "Check INPUT on the base or adapter. Inductive chargers carry the same label.",
      "充電台やACアダプタの INPUT 表示を確認してください。",
    ],
  },
  {
    id: "ricecooker",
    name: ["電鍋／電子鍋", "Rice cooker / electric cooker", "炊飯器・電気鍋"],
    level: "warn",
    answer: [
      "能用，但煮得比較久：110V 的電鍋插日本 100V，功率剩約 83%，煮熟時間拉長、水量要自己抓。多半是三孔插頭，要轉接頭。",
      "Works, but cooks slower: a 110V cooker on Japan's 100V runs at about 83% power, so cooking takes longer. Most have a three-pin plug and need an adapter.",
      "使えますが出力が約121%になります。IH式などマイコン制御の炊飯器は電圧の違いで誤作動・故障することがあるため、「海外対応」モデルをおすすめします。",
    ],
    check: [
      "看標籤瓦數（電鍋常見 600–1,000W）。日本一般插座標示 15A（約 1,500W）以內，不要同時插其他大功率電器。",
      "Check the wattage on the label (typically 600–1,000W). A Japanese outlet is usually rated 15A (about 1,500W), so avoid running other high-power appliances on it.",
      "本体の「海外対応」表示、または取扱説明書で台湾（110V）での使用可否を確認してください。",
    ],
  },
  {
    id: "kettle",
    name: ["快煮壺／熱水壺", "Electric kettle", "電気ケトル"],
    level: "warn",
    answer: [
      "110V 的可以用，但燒水慢約兩成（功率剩約 83%）。標 220–240V 的（常見於進口款）不能直接插日本 100V。",
      "A 110V kettle works but boils about 20% slower (about 83% power). A 220–240V kettle (common on imports) will not work on 100V.",
      "使えますが、台湾の110Vでは出力が約121%になり、沸騰が早くなります。空だきや吹きこぼれに注意してください。",
    ],
    check: [
      "看底座標籤：110V 或 100–240V。瓦數大（1,200W 以上）的，用同一個插座時不要再插其他電器。",
      "Check the base label: 110V or 100–240V. For a high-wattage kettle (1,200W or more), keep other appliances off the same outlet.",
      "底面ラベルの電圧を確認。容量いっぱいに水を入れすぎないでください。",
    ],
  },
  {
    id: "motor",
    name: ["微波爐／吸塵器／果汁機（有馬達）", "Microwave / vacuum / blender (motors)", "電子レンジ・掃除機・ミキサー（モーター式）"],
    level: "warn",
    answer: [
      "要看頻率：只標 60Hz 的，在西日本（大阪、京都、福岡）沒問題，在東日本（東京、仙台）50Hz 可能轉速、加熱變差甚至過熱，不建議帶。",
      "Check the frequency: a 60Hz-only appliance is fine in western Japan (Osaka, Kyoto, Fukuoka), but in eastern Japan (Tokyo, Sendai) at 50Hz motors and heating can perform poorly or overheat. Not recommended.",
      "周波数を確認してください。台湾は60Hzなので、本体が「50Hz専用」の機器（東日本向け）は使えません。「50/60Hz共用」なら問題ありません。",
    ],
    check: [
      "標籤寫「50/60Hz」就沒問題。旅行當天用不到的大型家電其實不用帶，日本旅館多半有。",
      "A label reading \"50/60Hz\" is fine. Bulky appliances are rarely worth carrying; most Japanese hotels provide what you need.",
      "ラベルの周波数表示（50Hz／60Hz／50/60Hz）を確認。電子レンジなどは現地で買い直すほうが安全なことも多いです。",
    ],
  },
  {
    id: "heater",
    name: ["電毯／電暖器／暖桌", "Electric blanket / space heater", "電気毛布・ヒーター"],
    level: "warn",
    answer: [
      "能用但暖度變弱（功率約 83%）。電暖器這類高瓦數的，日本插座上限約 1,500W，不要和其他電器共用一個插座。",
      "Works but warms less (about 83% power). High-wattage heaters should not share an outlet with other appliances; Japanese outlets are rated about 1,500W.",
      "使えますが、台湾（110V）では出力が約121%になり、温度が高くなります。電気毛布は特に、タイマーを使い、つけたまま寝ないでください。",
    ],
    check: [
      "旅行很少需要帶。若一定要帶，先看說明書有沒有標示日本 100V 可用。",
      "Rarely worth taking on a trip. If you must, check the manual for 100V use in Japan.",
      "取扱説明書で台湾（110V）対応かを確認してください。",
    ],
  },
  {
    id: "medical",
    name: ["醫療設備（呼吸器、血壓機）", "Medical devices (CPAP, blood-pressure monitor)", "医療機器（CPAP・血圧計）"],
    level: "warn",
    answer: [
      "多數醫療設備的電源都是 100–240V，插頭合就能用；但這是安全相關設備，出發前請以說明書或原廠回覆為準，不要靠經驗判斷。",
      "Most medical devices take 100–240V, so they work if the plug fits; but they are safety equipment, so confirm with the manual or the manufacturer before you travel rather than relying on rules of thumb.",
      "多くは100–240V対応ですが、安全に関わる機器なので、取扱説明書かメーカーで台湾での使用可否を必ず確認してください。",
    ],
    check: [
      "搭機要攜帶的設備，另外先向航空公司確認規定。",
      "If you will carry the device on a flight, check the airline's rules separately.",
      "航空機に持ち込む場合は、航空会社の規定も事前に確認してください。",
    ],
  },
];

export const applianceText = (t: L3, locale: "zh-Hant" | "en" | "ja") => (locale === "en" ? t[1] : locale === "ja" ? t[2] : t[0]);
