// 作品卡片的手繪封面（2026-11-29，使用者：「很多還是不好看（本來的實際頁面就不好看），你可以幫我重劃嗎?」）
//
// 原本的作品截圖很多是作業／原型的畫面（紫色漸層、螢光字、matplotlib 預設色），放進作品集很花；
// 這裡改成照專案內容重畫的示意圖：只用網站自己的顏色（--accent／--muted／--text），淺色深色自動跟著換，
// 數字都是專案裡真的有的（作品頁、截圖、報告），不編。作品頁還是放實際截圖（project.image），這裡只給卡片用。
//
// 畫法規則（課程專題的卡片桌機只有約 350px 寬，viewBox 800×450 會縮成 0.44 倍）：
// - 字至少 24（縮完約 11px），重點數字 40 以上；一張圖最多一個重點色塊
// - 顏色一律用 style（fill="var(--x)" 這種屬性寫法 Safari 舊版不吃）
// - 不畫陰影、漸層、外框；底色是卡片容器的 bg-(--surface)
// 純字串、沒有 JSX：scripts/ 底下的預覽腳本也能直接 import（Node 24 內建型別剝除）

const A = "var(--accent)";
const M = "var(--muted)";
const T = "var(--text)";
const LINE = "color-mix(in oklab, var(--muted) 45%, transparent)";
const MONO = "font-family:var(--font-mono),ui-monospace,monospace";

/** fill／stroke 用 style 寫 */
const fill = (c: string, o = 1) => `style="fill:${c}${o < 1 ? `;fill-opacity:${o}` : ""}"`;
const stroke = (c: string, w = 2, extra = "") => `style="fill:none;stroke:${c};stroke-width:${w}${extra}"`;
const text = (x: number, y: number, s: string, size: number, color: string, opts: { anchor?: "start" | "middle" | "end"; mono?: boolean; weight?: number; ls?: number } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}"${opts.anchor && opts.anchor !== "start" ? ` text-anchor="${opts.anchor}"` : ""}${opts.weight ? ` font-weight="${opts.weight}"` : ""}${opts.ls ? ` letter-spacing="${opts.ls}"` : ""} style="fill:${color}${opts.mono ? `;${MONO}` : ""}">${s}</text>`;
const svg = (body: string) => `<svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`;

type Cover = { alt: string; svg: () => string };

export const PROJECT_COVERS: Record<string, Cover> = {
  // 作品截圖上的 6 家銀行現金賣出匯率；10,000 台幣最好跟最差差 2,395 円＝10000/0.2023 − 10000/0.2126
  "yen-rate-analyzer": {
    alt: "示意圖：六家銀行的日圓匯率點狀圖，台灣銀行 0.2023 最好，一萬台幣比最差的多換 2,395 日圓",
    svg: () => {
      const rows: [string, number][] = [["台灣銀行", 0.2023], ["國泰世華", 0.2058], ["第一銀行", 0.2059], ["元大銀行", 0.206], ["華南銀行", 0.2061], ["玉山銀行", 0.2126]];
      const x = (r: number) => 560 + ((r - 0.2) / 0.014) * 170;
      return svg(`
        ${text(64, 118, "最佳匯率", 26, M, { ls: 4 })}
        ${text(58, 214, "0.2023", 96, A, { mono: true, weight: 300 })}
        ${text(64, 258, "台灣銀行 · TWD/JPY", 24, M)}
        <line x1="64" y1="300" x2="350" y2="300" ${stroke(LINE, 2)}/>
        ${text(64, 344, "一萬台幣多換", 26, M)}
        ${text(64, 396, "2,395 円", 44, T, { mono: true })}
        ${rows.map(([n, r], i) => {
          const y = 96 + i * 56, best = i === 0;
          return `${text(420, y + 9, n, 25, best ? A : M)}
            <line x1="560" y1="${y}" x2="740" y2="${y}" ${stroke(LINE, 2)}/>
            <circle cx="${x(r).toFixed(1)}" cy="${y}" r="${best ? 11 : 8}" ${best ? fill(A) : stroke(M, 2.5)}/>`;
        }).join("")}
        ${text(740, 420, "越左越划算", 22, M, { anchor: "end" })}`);
    },
  },

  // 截圖上的示範資料：12 筆、總花費 3,300、預算 8,000；類別比例照圓餅圖
  "expense-tracker": {
    alt: "示意圖：記帳程式的消費類別圓環圖，交通 46.5%、飲食 25.8%、娛樂 23.3%、其他 4.4%，總花費 3,300、預算 8,000",
    svg: () => {
      const seg: [string, number, string, number][] = [["交通", 46.5, A, 1], ["飲食", 25.8, A, 0.5], ["娛樂", 23.3, M, 0.45], ["其他", 4.4, M, 0.2]];
      let off = 0;
      const arcs = seg.map(([, p, c, o]) => {
        const s = `<circle cx="225" cy="225" r="132" pathLength="100" stroke-dasharray="${(p - 0.8).toFixed(1)} ${(100 - p + 0.8).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 225 225)" style="fill:none;stroke:${c};stroke-opacity:${o};stroke-width:44"/>`;
        off += p;
        return s;
      }).join("");
      return svg(`${arcs}
        ${text(225, 230, "3,300", 50, T, { anchor: "middle", mono: true })}
        ${text(225, 270, "預算 8,000", 24, M, { anchor: "middle" })}
        ${seg.map(([n, p, c, o], i) => `<rect x="440" y="${100 + i * 62}" width="22" height="22" rx="4" ${fill(c, o)}/>
          ${text(480, 120 + i * 62, n, 30, T)}
          ${text(740, 120 + i * 62, `${p}%`, 28, M, { anchor: "end", mono: true })}`).join("")}
        ${text(440, 384, "預算三段警示", 24, M)}`);
    },
  },

  // highlight：影像不上傳；每次分析約 50–150 token（傳圖片要 5,000–10,000）
  "foodlens-advisor": {
    alt: "示意圖：手機上用 YOLOv8 辨識食物，只把文字標籤傳給 Gemini 做營養分析；每次約 50–150 token，傳圖片要 5,000–10,000",
    svg: () => svg(`
      <rect x="84" y="56" width="184" height="316" rx="30" ${stroke(LINE, 2.5)}/>
      <line x1="150" y1="78" x2="202" y2="78" ${stroke(LINE, 2.5, ";stroke-linecap:round")}/>
      <path d="M118 150v-24h24M234 150v-24h-24M118 276v24h24M234 276v24h-24" ${stroke(A, 5, ";stroke-linecap:round")}/>
      <path d="M134 222h84a42 42 0 0 1-84 0z" ${fill(A)}/>
      <path d="M160 198c-6-8 6-12 0-20M176 198c-6-8 6-12 0-20M192 198c-6-8 6-12 0-20" ${stroke(M, 3, ";stroke-opacity:.6;stroke-linecap:round")}/>
      ${text(176, 416, "YOLOv8 在手機上", 26, M, { anchor: "middle" })}
      <line x1="296" y1="214" x2="476" y2="214" ${stroke(LINE, 2.5, ";stroke-dasharray:7 8")}/>
      <path d="M466 204l12 10-12 10" ${stroke(M, 2.5, ";stroke-linecap:round;stroke-linejoin:round")}/>
      ${text(386, 192, "只傳文字", 28, T, { anchor: "middle" })}
      ${text(386, 252, "影像不上傳", 24, M, { anchor: "middle" })}
      <rect x="500" y="146" width="236" height="136" rx="18" ${stroke(LINE, 2.5)}/>
      ${text(618, 210, "Gemini", 36, T, { anchor: "middle" })}
      ${text(618, 252, "營養分析", 25, M, { anchor: "middle" })}
      ${text(500, 352, "50–150 token", 32, A, { mono: true })}
      ${text(500, 396, "傳圖片要 5,000–10,000", 24, M)}`),
  },

  // highlight：完整報名流程：填表 → 付款確認 → Email 通知（LINE／Email 付款、Google Sheets 存資料）
  "ticketing-system": {
    alt: "示意圖：一張活動票券，下面是報名流程三步：填表、付款確認、Email 通知",
    svg: () => {
      const steps = ["填表", "付款確認", "Email 通知"];
      return svg(`
        <path d="M230 70h340a0 0 0 0 1 0 0v44a22 22 0 0 0 0 44v44H230v-44a22 22 0 0 0 0-44z" ${fill(A)}/>
        <line x1="480" y1="84" x2="480" y2="188" style="fill:none;stroke:var(--surface);stroke-width:3;stroke-dasharray:8 8"/>
        <path d="M300 138l28 26 52-56" style="fill:none;stroke:var(--surface);stroke-width:10;stroke-linecap:round;stroke-linejoin:round"/>
        <line x1="160" y1="300" x2="640" y2="300" ${stroke(LINE, 2.5)}/>
        ${steps.map((s, i) => {
          const x = 160 + i * 240;
          return `<circle cx="${x}" cy="300" r="${i === 2 ? 15 : 11}" ${i === 2 ? fill(A) : `style="fill:var(--surface);stroke:${M};stroke-width:3"`}/>
            ${text(x, 360, s, 28, i === 2 ? T : M, { anchor: "middle" })}`;
        }).join("")}
        ${text(400, 412, "LINE／Email 付款 · Google Sheets", 23, M, { anchor: "middle" })}`);
    },
  },

  // 社群道路危險點地圖：回報坑洞、危險路口 → 大家附議驗證 → 管理後台審核
  "lukou-pailei": {
    alt: "示意圖：十字路口上標了三個危險點，旁邊是回報、附議、審核三個步驟",
    svg: () => {
      const pin = (x: number, y: number, main = false) =>
        `<path d="M${x} ${y}c-18 0-32 14-32 32 0 24 32 52 32 52s32-28 32-52c0-18-14-32-32-32z" ${main ? fill(A) : `style="fill:var(--surface);stroke:${A};stroke-width:4"`}/>
         ${main ? `<line x1="${x}" y1="${y + 18}" x2="${x}" y2="${y + 36}" style="stroke:var(--surface);stroke-width:6;stroke-linecap:round"/><circle cx="${x}" cy="${y + 47}" r="3.5" style="fill:var(--surface)"/>` : ""}`;
      return svg(`
        <rect x="40" y="186" width="420" height="78" ${fill(M, 0.16)}/>
        <rect x="211" y="40" width="78" height="370" ${fill(M, 0.16)}/>
        <line x1="40" y1="225" x2="196" y2="225" ${stroke(M, 2.5, ";stroke-opacity:.5;stroke-dasharray:16 14")}/>
        <line x1="304" y1="225" x2="460" y2="225" ${stroke(M, 2.5, ";stroke-opacity:.5;stroke-dasharray:16 14")}/>
        <line x1="250" y1="40" x2="250" y2="172" ${stroke(M, 2.5, ";stroke-opacity:.5;stroke-dasharray:16 14")}/>
        <line x1="250" y1="278" x2="250" y2="410" ${stroke(M, 2.5, ";stroke-opacity:.5;stroke-dasharray:16 14")}/>
        ${pin(250, 120, true)}
        ${pin(120, 150)}
        ${pin(370, 268)}
        ${["回報危險點", "大家附議", "後台審核"].map((s, i) =>
          `<circle cx="540" cy="${150 + i * 76}" r="${i === 0 ? 10 : 8}" ${i === 0 ? fill(A) : stroke(M, 2.5)}/>
           ${text(568, 159 + i * 76, s, 28, i === 0 ? T : M)}`).join("")}
        <line x1="540" y1="162" x2="540" y2="290" ${stroke(LINE, 2)}/>`);
    },
  },

  // Orange：aqi_data.csv → 80/20 分割 → kNN／SVM／決策樹／隨機森林／神經網路；決策樹、隨機森林測試集 17/17 全對
  "aqi-classification": {
    alt: "示意圖：空氣品質資料分成訓練與測試，比較五種分類器，決策樹和隨機森林在 17 筆測試資料全對",
    svg: () => {
      const models: [string, boolean][] = [["kNN", false], ["SVM", false], ["決策樹", true], ["隨機森林", true], ["神經網路", false]];
      return svg(`
        <circle cx="96" cy="225" r="40" ${fill(M, 0.18)}/>
        ${text(96, 233, "AQI", 24, T, { anchor: "middle", mono: true })}
        ${text(96, 304, "80／20 分割", 22, M, { anchor: "middle" })}
        ${models.map(([m, hit], i) => {
          const y = 70 + i * 78;
          return `<path d="M136 225C220 225 220 ${y} 300 ${y}" ${stroke(hit ? A : LINE, hit ? 3 : 2)}/>
            <rect x="300" y="${y - 25}" width="190" height="50" rx="25" ${hit ? fill(A) : stroke(LINE, 2)}/>
            ${text(395, y + 9, m, 25, hit ? "var(--surface)" : M, { anchor: "middle" })}`;
        }).join("")}
        <path d="M490 226C540 226 540 225 580 225M490 304C540 304 540 225 580 225" ${stroke(A, 3)}/>
        ${text(590, 218, "17/17", 60, A, { mono: true, weight: 300 })}
        ${text(594, 262, "測試集全對", 26, M)}`);
    },
  },

  // highlight：抓到參考答案少一個 JOIN，業績被灌大 18～27 倍（2017、2018 兩年）
  "sql-analysis": {
    alt: "示意圖：參考答案的 SQL 少了一個 JOIN 條件，業績被重複計算灌大 18 到 27 倍；補上之後數字正確",
    svg: () => svg(`
      ${text(64, 96, "FROM orderdetail od,", 26, M, { mono: true })}
      ${text(64, 138, "     product p …", 26, M, { mono: true })}
      ${text(64, 180, "WHERE …", 26, M, { mono: true })}
      <rect x="52" y="198" width="380" height="48" rx="6" ${fill(A, 0.12)}/>
      ${text(64, 231, "+ od.ProdID = p.ProdID", 26, A, { mono: true })}
      ${text(64, 296, "參考答案少這一行", 28, T)}
      ${text(64, 338, "每筆明細乘上所有產品", 24, M)}
      <line x1="470" y1="390" x2="750" y2="390" ${stroke(LINE, 2)}/>
      <rect x="500" y="84" width="96" height="306" rx="4" ${fill(M, 0.35)}/>
      <rect x="630" y="374" width="96" height="16" rx="4" ${fill(A)}/>
      ${text(548, 424, "參考答案", 22, M, { anchor: "middle" })}
      ${text(678, 424, "修正後", 22, A, { anchor: "middle" })}
      ${text(678, 290, "×18～27", 36, T, { anchor: "middle", mono: true })}
      ${text(678, 330, "被灌大", 24, M, { anchor: "middle" })}`),
  },

  // highlight：5 萬筆只刪 168 列，其餘全部補值或 IQR 縮尾保留（報告裡 6 個欄位的箱型圖處理前後）
  "churn-preprocessing": {
    alt: "示意圖：同一個欄位處理前有一長串極端值，用 IQR 縮尾後收進範圍；五萬筆資料只刪 168 列",
    svg: () => {
      const box = (y: number, label: string, out: boolean) => `
        ${text(64, y + 9, label, 26, out ? M : T)}
        <line x1="250" y1="${y}" x2="${out ? 430 : 470}" y2="${y}" ${stroke(M, 2.5)}/>
        <line x1="250" y1="${y - 18}" x2="250" y2="${y + 18}" ${stroke(M, 2.5)}/>
        <line x1="${out ? 430 : 470}" y1="${y - 18}" x2="${out ? 430 : 470}" y2="${y + 18}" ${stroke(M, 2.5)}/>
        <rect x="${out ? 290 : 300}" y="${y - 34}" width="${out ? 92 : 120}" height="68" rx="4" ${out ? `style="fill:var(--surface);stroke:${M};stroke-width:2.5"` : fill(A)}/>
        <line x1="${out ? 330 : 352}" y1="${y - 34}" x2="${out ? 330 : 352}" y2="${y + 34}" style="stroke:${out ? M : "var(--surface)"};stroke-width:3"/>
        ${out ? [470, 505, 530, 580, 610, 660, 690, 740].map((x) => `<circle cx="${x}" cy="${y}" r="6" ${stroke(M, 2.5)}/>`).join("") : ""}`;
      return svg(`
        ${box(130, "處理前", true)}
        ${box(270, "IQR 縮尾", false)}
        <line x1="64" y1="350" x2="736" y2="350" ${stroke(LINE, 2)}/>
        ${text(64, 404, "50,000 筆只刪", 28, M)}
        ${text(268, 406, "168 列", 40, A, { mono: true })}`);
    },
  },

  // Jetson Nano 跑 YOLOv8 追蹤人，Arduino＋H 橋驅動沿用 FRC 的底盤；2024 全國專題競賽動力機械群全國佳作
  "auto-following-robot": {
    alt: "示意圖：工具車用鏡頭框住前面的人，跟著他走；Jetson Nano 跑 YOLOv8，2024 全國專題競賽佳作",
    svg: () => svg(`
      <line x1="40" y1="360" x2="760" y2="360" ${stroke(LINE, 2)}/>
      <rect x="80" y="250" width="250" height="70" rx="12" ${fill(A)}/>
      <rect x="110" y="214" width="190" height="36" rx="6" ${stroke(A, 3)}/>
      <circle cx="120" cy="334" r="24" style="fill:var(--surface);stroke:${A};stroke-width:5"/>
      <circle cx="290" cy="334" r="24" style="fill:var(--surface);stroke:${A};stroke-width:5"/>
      <rect x="276" y="168" width="40" height="30" rx="6" ${fill(M, 0.55)}/>
      <line x1="296" y1="198" x2="296" y2="214" ${stroke(M, 4)}/>
      <path d="M318 183L520 120M318 183L520 340" ${stroke(LINE, 2, ";stroke-dasharray:6 8")}/>
      <circle cx="600" cy="122" r="26" ${fill(M, 0.55)}/>
      <path d="M560 336v-120a40 40 0 0 1 80 0v120" ${fill(M, 0.55)}/>
      <path d="M528 84h-0v-0M528 84h26M528 84v26M672 84h-26M672 84v26M528 352h26M528 352v-26M672 352h-26M672 352v-26" ${stroke(A, 5, ";stroke-linecap:round")}/>
      ${text(680, 80, "person", 22, A, { mono: true })}
      ${text(80, 416, "Jetson Nano · YOLOv8", 24, M, { mono: true })}
      ${text(740, 416, "2024 全國佳作", 26, T, { anchor: "end" })}`),
  },
};

// 原本的封面也是照這些資料畫的（school repo 的資料夾檔案數、高工各科實習成品、2024 台積電均線回測圖）
Object.assign(PROJECT_COVERS, {
  // 2330 台積電 2024 收盤價走勢（照回測圖描的月線位置，示意用）＋ MA60；▲ 站上 MA10 買、▼ 跌破賣。原程式報酬數字有 bug，不放數字
  "ma-backtest": {
    alt: "示意圖：2330 台積電 2024 年的股價線與 60 日均線，標出均線交叉的買進與賣出點",
    svg: () => {
      const px = (m: number) => 70 + (m / 12) * 660;
      const py = (v: number) => 400 - ((v - 560) / 560) * 320;
      const price: [number, number][] = [[0, 590], [0.6, 585], [1, 645], [1.6, 700], [2, 700], [2.5, 785], [3, 780], [3.5, 820], [3.8, 760], [4.3, 800], [5, 870], [5.5, 900], [6, 980], [6.4, 1080], [6.8, 960], [7.2, 815], [7.6, 970], [8, 950], [8.3, 890], [8.8, 945], [9.2, 1010], [9.6, 1085], [10.2, 1070], [10.6, 1035], [11, 1000], [11.5, 1085], [12, 1090]];
      const ma60: [number, number][] = [[3.2, 690], [4, 760], [5, 800], [6, 860], [6.8, 920], [7.6, 950], [8.5, 960], [9.5, 960], [10.5, 1000], [12, 1050]];
      const line = (pts: [number, number][]) => pts.map(([m, v], i) => `${i ? "L" : "M"}${px(m).toFixed(1)} ${py(v).toFixed(1)}`).join("");
      const buys: [number, number][] = [[0.6, 585], [1.9, 700], [5.1, 860], [7.6, 960], [9.2, 1010], [11.2, 1035]];
      const sells: [number, number][] = [[1.1, 630], [3.8, 760], [6.6, 1030], [8.2, 900], [10.6, 1035]];
      return svg(`
        ${text(70, 70, "2330 · 2024", 28, T, { mono: true })}
        ${text(730, 70, "MA10 × MA60", 24, M, { anchor: "end", mono: true })}
        <line x1="70" y1="410" x2="730" y2="410" ${stroke(LINE, 2)}/>
        <path d="${line(ma60)}" ${stroke(M, 2.5, ";stroke-dasharray:8 7")}/>
        <path d="${line(price)}" ${stroke(T, 2.5, ";stroke-opacity:.75;stroke-linejoin:round")}/>
        ${buys.map(([m, v]) => { const x = px(m), y = py(v) + 22; return `<path d="M${x.toFixed(1)} ${(y - 9).toFixed(1)}l10 16h-20z" ${fill(A)}/>`; }).join("")}
        ${sells.map(([m, v]) => { const x = px(m), y = py(v) - 22; return `<path d="M${x.toFixed(1)} ${(y + 9).toFixed(1)}l10 -16h-20z" ${stroke(M, 2.5, ";stroke-linejoin:round")}/>`; }).join("")}
        ${text(70, 440, "▲ 買進　▽ 賣出　- - 60 日均線", 22, M)}`);
    },
  },

  // school repo：8 門課、448 個檔（程式設計二 101、網頁設計 99、資料庫 98、大數據倉儲 47、程式設計三 43、Orange 34、大數據商業分析 19、投資決策 7）
  school: {
    alt: "示意圖：大學課程學習記錄，8 門課 448 個檔，程式設計（二）、網頁設計、資料庫最多",
    svg: () => {
      const rows: [string, number][] = [["程式設計（二）", 101], ["網頁設計", 99], ["資料庫", 98], ["大數據倉儲", 47], ["程式設計（三）", 43], ["Orange 資料探勘", 34]];
      return svg(`
        ${text(64, 196, "448", 96, A, { mono: true, weight: 300 })}
        ${text(68, 248, "個檔 · 8 門課", 28, M)}
        ${text(68, 300, "作業、考試練習", 24, M)}
        ${text(68, 336, "期末報告", 24, M)}
        ${rows.map(([n, v], i) => {
          const y = 90 + i * 56;
          return `${text(330, y, n, 23, i < 3 ? T : M)}
            <rect x="330" y="${y + 12}" width="${Math.round((v / 101) * 400)}" height="8" rx="4" ${fill(i < 3 ? A : M, i < 3 ? 1 : 0.45)}/>
            ${text(740, y, String(v), 22, M, { anchor: "end", mono: true })}`;
        }).join("")}`);
    },
  },

  // 高工資訊科各科實習報告裡做出來的東西（高一 3 項、高二 4 項）
  "vocational-records": {
    alt: "示意圖：高工兩年的實習成品，高一 App Inventor、VB.NET、Arduino，高二 Verilog、CMOS、ESP32、介面卡電路板",
    svg: () => {
      const col = (x: number, year: string, items: string[]) => `
        ${text(x, 92, year, 30, A)}
        <line x1="${x + 6}" y1="122" x2="${x + 6}" y2="${118 + items.length * 74}" ${stroke(LINE, 2)}/>
        ${items.map((s, i) => `<circle cx="${x + 6}" cy="${150 + i * 74}" r="7" ${i === 0 ? fill(A) : stroke(M, 2.5)}/>
          ${text(x + 32, 159 + i * 74, s, 25, T)}`).join("")}`;
      return svg(`
        ${col(64, "高一", ["App Inventor 占卜 App", "VB.NET 線上測驗", "Arduino 溫控風扇"])}
        ${col(424, "高二", ["Verilog BCD 加法器", "CMOS 光控 LED", "ESP32 LINE 警報", "乙級介面卡電路板"])}`);
    },
  },
} satisfies Record<string, Cover>);

export function projectCover(slug: string): Cover | undefined {
  return PROJECT_COVERS[slug];
}
