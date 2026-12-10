// 對齊檢查的本體（2026-12-02，使用者：「對齊看起來真的很重要」）：scripts/align-check.mjs（全站報告）跟 e2e/alignment.spec.ts（擋改版）共用。
// 起因：12/02 正式站首頁作品區 1440px，同一排的「雷達站」「選舉地圖」兩張卡頂端差約 7px。
//
// 量四件事（都在頁面裡用 getBoundingClientRect 量，單位 CSS px）：
//   rows     同一排的卡片（grid／橫向 flex 的同層子元素）頂端、底端、圖片區高度：差 ≥ 2px 列出來
//            ——容器是 align-items: center 就比中心、end 就比底端、baseline 不比（那是刻意的）
//   left     內容左緣有沒有落在格線上：統計 <main> 裡標題、段落、清單、表格、卡片的左緣（文字看第一個字的位置），
//            出現 ≥ 3 次的 x 當「格線」，差格線 2～8px 的列出來（差更多的多半是刻意的縮排／欄位，不報）
//   spacing  同一個列表裡卡片的內距（padding 四邊）、卡片之間的橫向／縱向間距：差 ≥ 2px 列出來
//   icons    圖示（≤ 40px 的 svg／img、≤ 12px 的色點）跟同一行文字的垂直中心：差 ≥ 2px 列出來
//            文字中心＝那一行文字的 inline box（字型的 ascent～descent）中心，跟 CSS 的 align-items: center 是同一個基準；
//            字型本身的視覺重心（例如英文大寫偏上）不算在內
//
// 「動畫中」：卡片用 <Reveal> 捲動淡入（從下面滑上來），同一排每張的 delay 不同就會一張高一張低，播完才對齊。
// 12/02 那 7px 就是這個（同排第二張 delay 多 0.1 秒）。probeRevealRows() 重新載入頁面、把每一排捲到畫面 75% 的位置，
// 每一幀量一次同排頂端差，記下最大值——靜止的畫面量不到。

/** 刻意的不對齊：整塊不量。每一條都要寫理由 */
export const ALIGN_EXCLUDE = [
  // Hero：置中的大字、打字動畫、3D 背景，任務明說排除
  ["#top", "首頁 Hero：置中大字＋打字動畫＋3D 背景，刻意的構圖"],
  ["canvas, .hero-scene", "3D／圖表畫布：內容是畫出來的，沒有版面可量"],
  // 地圖：圖磚、標記都是 absolute 定位
  [".leaflet-container, .maplibregl-map", "互動地圖：圖磚、標記是 absolute 定位"],
  ["pre, code", "程式碼區塊：等寬排版，縮排是內容的一部分"],
  ["[data-align-ignore]", "個別元素手動排除（寫在元件裡，旁邊註明理由）"],
];

/** 預設檢查的寬度（淺色）：手機、平板直向、筆電、桌機 */
export const ALIGN_WIDTHS = [390, 768, 1280, 1440];

export const viewportFor = (width) => ({
  viewport: { width, height: width < 768 ? 844 : width < 1280 ? 1024 : width < 1440 ? 800 : 900 },
  isMobile: width < 768,
  hasTouch: width < 768,
});

/**
 * 把整頁捲過一遍（觸發 <Reveal>、延遲載入的區塊），等有限長度的動畫都播完，再回到頂端。
 * 用跟訪客一樣的「沒有減少動態效果」：量的是訪客真的看到的最後樣子
 */
export async function settle(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.round(innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: "instant" });
      await wait(60);
    }
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
    const t0 = performance.now();
    while (performance.now() - t0 < 4000) {
      const running = document.getAnimations().filter((a) => {
        if (a.playState !== "running") return false;
        const t = a.effect?.getComputedTiming();
        return t && Number.isFinite(t.endTime) && t.endTime !== Infinity;
      });
      if (!running.length) break;
      await wait(100);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    await wait(150);
  });
}

/**
 * 在頁面裡跑（page.evaluate 整段送過去，不能用到這個檔案的其他東西）。
 * 回傳 findings：{ check, kind, sig, px, ids }；ids 是有問題的元素（已經加上 data-align-hit="<id>"，截圖時用來框起來）
 * @param {{ only: string[], scope?: string, exclude: string[], tol?: number }} opt
 */
export function alignScan({ only, scope, exclude, tol = 2 }) {
  const out = [];
  const T = tol - 0.05; // 浮點誤差：1.98 當 2
  const sx = scrollX;
  const sy = scrollY;
  const vw = document.documentElement.clientWidth;
  const root = (scope && document.querySelector(scope)) || document.querySelector("main") || document.body;
  const EX = exclude.join(", ");
  let nextId = Number(document.documentElement.dataset.alignNext || 0);
  const idOf = (el) => {
    if (!el.dataset.alignHit) el.dataset.alignHit = String(nextId++);
    document.documentElement.dataset.alignNext = String(nextId);
    return el.dataset.alignHit;
  };
  const cs = (el) => getComputedStyle(el);
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left + sx, t: r.top + sy, r: r.right + sx, b: r.bottom + sy, w: r.width, h: r.height };
  };
  const gone = (el) =>
    !el.checkVisibility({ visibilityProperty: true, opacityProperty: false }) ||
    !!el.closest(`[inert], [hidden], dialog:not([open]), .sr-only${EX ? `, ${EX}` : ""}`);
  const flowKids = (el) => {
    const kids = [];
    for (const k of el.children) {
      const s = cs(k);
      if (s.display === "contents") kids.push(...flowKids(k));
      else if (s.position !== "absolute" && s.position !== "fixed" && s.display !== "none" && !gone(k)) kids.push(k);
    }
    return kids;
  };
  const transparent = (c) => c === "transparent" || /rgba\([^)]*,\s*0\)$/.test(c);
  const bgOf = (el) => {
    for (let a = el; a; a = a.parentElement) {
      const c = cs(a).backgroundColor;
      if (!transparent(c)) return c;
    }
    return "";
  };
  const looksLikeCard = (el) => {
    const s = cs(el);
    if (/^(IMG|PICTURE|VIDEO|FIGURE)$/.test(el.tagName)) return true;
    const sides = ["Top", "Right", "Bottom", "Left"].filter((k) => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== "none").length;
    if (sides >= 3) return true;
    if (s.boxShadow !== "none") return true;
    return !transparent(s.backgroundColor) && s.backgroundColor !== bgOf(el.parentElement);
  };
  // 格子裡「看得到的那張卡」：一路往下找唯一的子元素，直到有框線／底色／陰影的那層（最多 4 層）
  const visualBox = (k) => {
    let cur = k;
    for (let d = 0; d < 5; d++) {
      if (looksLikeCard(cur)) return cur;
      const kids = flowKids(cur);
      if (kids.length !== 1) return null;
      cur = kids[0];
    }
    return null;
  };
  const desc = (el) => {
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter((c) => !c.includes(":") && !c.includes("[")).slice(0, 3).join(".") : "";
    const txt = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 14);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""}${txt ? `「${txt}」` : ""}`;
  };
  const spread = (xs) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0);
  const r1 = (x) => Math.round(x * 10) / 10;

  // ---------- 1. 同一排的卡片 ＋ 3. 內距／間距 ----------
  const lists = [];
  if (only.includes("rows") || only.includes("spacing")) {
    for (const c of root.querySelectorAll("*")) {
      if (gone(c)) continue;
      const s = cs(c);
      const grid = s.display.endsWith("grid");
      const flexRow = s.display.endsWith("flex") && s.flexDirection.startsWith("row");
      if (!grid && !flexRow) continue;
      const kids = flowKids(c);
      if (kids.length < 2) continue;
      const items = [];
      for (const k of kids) {
        const vb = visualBox(k);
        const box = vb ?? (grid ? k : null); // grid 的格子沒有框也當一格（文章列表這類）
        if (!box) continue;
        const r = rect(box);
        if (r.h < 48 || r.w < 80) continue;
        items.push({ k, box, r, card: !!vb });
      }
      if (items.length < 2) continue;
      // 分排：垂直範圍重疊超過矮的那張一半，就是同一排
      const rows = [];
      for (const it of [...items].sort((a, b) => a.r.t - b.r.t)) {
        const row = rows.find((R) => R.some((o) => Math.min(o.r.b, it.r.b) - Math.max(o.r.t, it.r.t) > Math.min(o.r.h, it.r.h) / 2));
        if (row) row.push(it);
        else rows.push([it]);
      }
      for (const R of rows) R.sort((a, b) => a.r.l - b.r.l);
      lists.push({ c, s, grid, items, rows });
    }
  }

  if (only.includes("rows")) {
    for (const { c, s, rows } of lists) {
      for (const R of rows) {
        if (R.length < 2) continue;
        const align = (k) => {
          const a = cs(k).alignSelf;
          return a === "auto" || a === "normal" ? s.alignItems : a;
        };
        const al = align(R[0].k);
        if (R.some((it) => align(it.k) !== al) || /baseline/.test(al)) continue;
        const where = `${desc(c)} ＞ ${R.map((it) => desc(it.box)).join("／")}`;
        const ids = R.map((it) => idOf(it.box));
        if (/center/.test(al)) {
          const d = spread(R.map((it) => (it.r.t + it.r.b) / 2));
          if (d >= T) out.push({ check: "rows", kind: "同排卡片中心不齊", sig: where, px: r1(d), ids });
          continue;
        }
        if (/end/.test(al)) {
          const d = spread(R.map((it) => it.r.b));
          if (d >= T) out.push({ check: "rows", kind: "同排卡片底端不齊", sig: where, px: r1(d), ids });
          continue;
        }
        const dt = spread(R.map((it) => it.r.t));
        if (dt >= T) out.push({ check: "rows", kind: "同排卡片頂端不齊", sig: where, px: r1(dt), ids });
        // 底端：只比有框的卡（沒框的格子高度本來就跟內容走）；容器是 start 對齊的，高度不同是刻意的
        if (R.every((it) => it.card) && !/start/.test(al)) {
          const db = spread(R.map((it) => it.r.b));
          if (db >= T) out.push({ check: "rows", kind: "同排卡片底端不齊", sig: where, px: r1(db), ids });
        }
        // 圖片區：卡片裡第一個寬度超過卡片一半的圖（img／svg／video／有 aspect-ratio 的框）
        const media = R.map((it) => {
          for (const m of it.box.querySelectorAll("img, picture, video, svg, [style*=aspect], .aspect-video, .aspect-square")) {
            if (m.closest("svg") !== m && m.tagName.toLowerCase() !== "svg" && m.closest("svg")) continue;
            const mr = rect(m);
            if (mr.w >= it.r.w * 0.5 && mr.h >= 40) return { m, mr };
          }
          return null;
        });
        if (media.filter(Boolean).length >= 2) {
          const ms = media.filter(Boolean);
          const dh = spread(ms.map((x) => x.mr.h));
          if (dh >= T) out.push({ check: "rows", kind: "同排卡片圖片區高度不同", sig: where, px: r1(dh), ids: ms.map((x) => idOf(x.m)) });
          const dmt = spread(ms.map((x) => x.mr.t));
          if (dmt >= T && dt < T) out.push({ check: "rows", kind: "同排卡片圖片區頂端不齊", sig: where, px: r1(dmt), ids: ms.map((x) => idOf(x.m)) });
        }
      }
    }
  }

  if (only.includes("spacing")) {
    for (const { c, s, items, rows } of lists) {
      const cards = items.filter((it) => it.card);
      const where = desc(c);
      if (cards.length >= 2) {
        for (const side of ["Top", "Right", "Bottom", "Left"]) {
          const ps = cards.map((it) => parseFloat(cs(it.box)[`padding${side}`]));
          const d = spread(ps);
          if (d >= T) {
            out.push({ check: "spacing", kind: `同一列表卡片內距不一致（padding-${side.toLowerCase()}）`, sig: `${where}：${[...new Set(ps)].join("／")}px`, px: r1(d), ids: cards.map((it) => idOf(it.box)) });
          }
        }
      }
      if (/space-(between|around|evenly)/.test(s.justifyContent)) continue; // 刻意平均分配，間距本來就會變
      // 間距只比有框的卡片：沒框的格子（時間軸的年份／標題／說明這種 subgrid）是一張卡裡的不同欄位，間距本來就不同
      const cardRows = rows.map((R) => R.filter((it) => it.card)).filter((R) => R.length);
      if (cardRows.flat().length < 3) continue;
      const hg = [];
      for (const R of cardRows) for (let i = 1; i < R.length; i++) hg.push({ g: R[i].r.l - R[i - 1].r.r, a: R[i - 1], b: R[i] });
      if (hg.length >= 2 && spread(hg.map((x) => x.g)) >= T) {
        const gs = hg.map((x) => r1(x.g));
        out.push({ check: "spacing", kind: "同一列表卡片橫向間距不一致", sig: `${where}：${[...new Set(gs)].join("／")}px`, px: r1(spread(gs)), ids: hg.flatMap((x) => [idOf(x.a.box), idOf(x.b.box)]) });
      }
      const vg = [];
      for (let i = 1; i < cardRows.length; i++) vg.push({ g: Math.min(...cardRows[i].map((it) => it.r.t)) - Math.max(...cardRows[i - 1].map((it) => it.r.b)), a: cardRows[i - 1][0], b: cardRows[i][0] });
      if (vg.length >= 2 && spread(vg.map((x) => x.g)) >= T) {
        const gs = vg.map((x) => r1(x.g));
        out.push({ check: "spacing", kind: "同一列表卡片縱向間距不一致", sig: `${where}：${[...new Set(gs)].join("／")}px`, px: r1(spread(gs)), ids: vg.flatMap((x) => [idOf(x.a.box), idOf(x.b.box)]) });
      }
    }
  }

  // ---------- 2. 左緣格線 ----------
  if (only.includes("left")) {
    const scrollerOf = (el) => {
      for (let a = el.parentElement; a && a !== root; a = a.parentElement) if (/auto|scroll/.test(cs(a).overflowX)) return true;
      return false;
    };
    // 文字區塊：第一個字的左緣（標題、段落看的是字，不是盒子）
    const glyphLeft = (el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const i = n.nodeValue.search(/\S/);
        if (i < 0 || gone(n.parentElement) || n.parentElement.closest("svg")) continue;
        const rg = document.createRange();
        rg.setStart(n, i);
        rg.setEnd(n, i + 1);
        const r = rg.getClientRects()[0];
        if (r?.width) return r.left + sx;
      }
      return null;
    };
    // 小卡片／儲存格（統計方塊 <dl> 的一格）裡的字：左緣由卡片自己的 padding 決定，不屬於頁面格線（卡片外框本身照樣會量）
    const inSmallCard = (el) => {
      for (let a = el.parentElement; a && a !== root; a = a.parentElement) {
        if (rect(a).w < root.getBoundingClientRect().width * 0.7 && looksLikeCard(a)) return true;
      }
      return false;
    };
    const pts = [];
    const TEXT = "h1, h2, h3, h4, h5, h6, p, li, dt, dd, blockquote, figcaption";
    // 同一列裡不是第一個的（裝飾線後面的小標、圖示後面的字）：左緣由前面的兄弟決定，不是格線
    const afterSibling = (el) => {
      const ps = el.parentElement && cs(el.parentElement);
      if (!ps || !(/flex|grid/.test(ps.display)) || ps.flexDirection.startsWith("column")) return false;
      const r = el.getBoundingClientRect();
      for (let k = el.previousElementSibling; k; k = k.previousElementSibling) {
        const kr = k.getBoundingClientRect();
        if (kr.width && kr.right <= r.left + 1 && Math.min(kr.bottom, r.bottom) - Math.max(kr.top, r.top) > 0) return true;
      }
      return false;
    };
    for (const el of root.querySelectorAll(`${TEXT}, table, figure, img, hr`)) {
      if (gone(el) || el.closest("svg, [aria-hidden=true], nav, button") || scrollerOf(el) || afterSibling(el) || inSmallCard(el)) continue;
      const s = cs(el);
      if (s.display.startsWith("inline") && el.tagName !== "IMG") continue;
      if (el.tagName === "IMG" && s.display.startsWith("inline")) continue;
      if (s.position === "absolute" || s.position === "fixed") continue;
      const r = rect(el);
      if (r.w < 8 || r.h < 8 || r.l < 0 || r.l > vw) continue;
      let x;
      if (el.matches(TEXT)) {
        if (/center|right|end/.test(s.textAlign)) continue;
        // 跟「上一層的盒子」一樣寬的段落不重複算（li 裡的 p）
        if (el.parentElement?.closest(TEXT) && Math.abs(rect(el.parentElement.closest(TEXT)).l - r.l) < 0.5) continue;
        x = glyphLeft(el);
      } else x = r.l;
      if (x == null) continue;
      pts.push({ el, x: Math.round(x * 2) / 2 });
    }
    // 卡片的外框也算（有框線／底色的盒子）
    for (const { items } of lists) for (const it of items) if (it.card && !scrollerOf(it.box)) pts.push({ el: it.box, x: Math.round(it.r.l * 2) / 2 });
    // 格線各區塊（<section>、沒有就整個 root）分開算：不同區塊的欄位剛好差幾 px 不算
    const secOf = (el) => el.closest("section, article, aside, footer") ?? root;
    const bySec = new Map();
    for (const p of pts) {
      const k = secOf(p.el);
      if (!bySec.has(k)) bySec.set(k, new Map());
      bySec.get(k).set(p.x, (bySec.get(k).get(p.x) ?? 0) + 1);
    }
    for (const p of pts) {
      const count = bySec.get(secOf(p.el));
      const lines = [...count].filter(([, n]) => n >= 3).map(([x]) => x);
      if (lines.includes(p.x)) continue;
      let best = null;
      for (const L of lines) {
        const d = Math.abs(p.x - L);
        if (d >= T && d <= 8 && (!best || d < best.d || (d === best.d && count.get(L) > count.get(best.L)))) best = { L, d };
      }
      if (!best) continue;
      out.push({
        check: "left",
        kind: "左緣偏離格線",
        sig: `${desc(p.el)} 在 x=${p.x}，格線 x=${best.L}（${count.get(best.L)} 個元素）`,
        px: r1(best.d),
        ids: [idOf(p.el)],
      });
    }
  }

  // ---------- 4. 圖示跟文字的垂直置中 ----------
  if (only.includes("icons")) {
    const icons = [];
    for (const el of document.body.querySelectorAll("svg, img, span, i, div")) {
      if (gone(el)) continue;
      const tag = el.tagName.toLowerCase();
      const r = el.getBoundingClientRect();
      if (tag === "svg" || tag === "img") {
        if (el.parentElement?.closest("svg")) continue;
        if (r.width < 6 || r.height < 6 || r.width > 40 || r.height > 40) continue;
      } else {
        // 色點：沒有子元素、沒有字、≤ 12px、有底色（「● 收訊中」、清單的小點）
        if (el.children.length || el.textContent.trim() || r.width < 3 || r.height < 3 || r.width > 12 || r.height > 12) continue;
        if (transparent(cs(el).backgroundColor)) continue;
        if (Math.abs(r.width - r.height) > 1) continue; // 細線不是點
      }
      if (cs(el).position === "absolute" || cs(el).position === "fixed") continue;
      icons.push({ el, r });
    }
    for (const { el, r } of icons) {
      // 往上找最多 3 層，找到第一層「除了圖示自己還有字」的容器
      let box = null;
      for (let a = el.parentElement, d = 0; a && d < 3; a = a.parentElement, d++) {
        const txt = [...a.childNodes].some((n) => (n.nodeType === 3 ? n.nodeValue.trim() : n !== el && !n.contains(el) && n.nodeType === 1 && n.textContent.trim()));
        if (txt) {
          box = a;
          break;
        }
      }
      if (!box) continue;
      // 同一行、最靠近圖示的那段文字
      let best = null;
      const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.nodeValue.trim() || el.contains(n) || n.parentElement.closest("svg") || gone(n.parentElement)) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        for (const tr of rg.getClientRects()) {
          if (!tr.width) continue;
          const overlap = Math.min(tr.bottom, r.bottom) - Math.max(tr.top, r.top);
          if (overlap <= 0) continue;
          const dx = tr.left > r.right ? tr.left - r.right : r.left > tr.right ? r.left - tr.right : 0;
          if (dx > 24) continue; // 隔太遠就不是「這個圖示的字」
          if (!best || dx < best.dx) best = { tr, dx, n };
        }
      }
      if (!best) continue;
      // 文字比圖示高很多（多行段落裡的行內圖示）：比的是那一行，照樣成立
      const d = (r.top + r.bottom) / 2 - (best.tr.top + best.tr.bottom) / 2;
      if (Math.abs(d) < T) continue;
      const host = el.closest("button, a, label, li, [role=tab], [role=button]") ?? box;
      out.push({
        check: "icons",
        kind: "圖示跟文字沒有垂直置中",
        sig: `${desc(host)}：${el.tagName.toLowerCase()} ${Math.round(r.width)}×${Math.round(r.height)} 比字${d > 0 ? "低" : "高"}（字 ${cs(best.n.parentElement).fontSize} ${cs(best.n.parentElement).fontFamily.split(",")[0].replaceAll('"', "")}）`,
        px: r1(Math.abs(d)),
        ids: [idOf(el), idOf(host)],
      });
    }
  }
  return out;
}

/** 頁面上所有「同一排、裡面有 <Reveal> 的卡片」：probeRevealRows 用，要在剛載入（還沒捲到）時量。回 [{ sels, top, where }]（page.evaluate） */
export function revealRows({ scope, exclude }) {
  const root = (scope && document.querySelector(scope)) || document.querySelector("main") || document.body;
  const EX = exclude.join(", ");
  const gone = (el) => !el.checkVisibility({ visibilityProperty: true }) || !!el.closest(`[inert], [hidden], dialog:not([open])${EX ? `, ${EX}` : ""}`);
  const rows = [];
  let n = 0;
  for (const c of root.querySelectorAll("*")) {
    const s = getComputedStyle(c);
    if (!(s.display.endsWith("grid") || (s.display.endsWith("flex") && s.flexDirection.startsWith("row"))) || gone(c)) continue;
    const items = [...c.children]
      .filter((k) => !gone(k) && !/absolute|fixed/.test(getComputedStyle(k).position))
      .map((k) => ({ k, r: k.getBoundingClientRect() }))
      .filter(({ k, r }) => r.height >= 48 && r.width >= 80 && (k.matches("[data-reveal]") || k.querySelector("[data-reveal]")));
    if (items.length < 2) continue;
    const groups = [];
    for (const it of items.sort((a, b) => a.r.top - b.r.top)) {
      const g = groups.find((G) => G.some((o) => Math.min(o.r.bottom, it.r.bottom) - Math.max(o.r.top, it.r.top) > Math.min(o.r.height, it.r.height) / 2));
      if (g) g.push(it);
      else groups.push([it]);
    }
    groups.forEach((G, gi) => {
      if (G.length < 2) return;
      const sels = G.map(({ k }) => {
        k.dataset.alignRow = String(n++);
        return `[data-align-row="${k.dataset.alignRow}"]`;
      });
      rows.push({ sels, top: Math.min(...G.map((it) => it.r.top)) + scrollY, where: `${c.tagName.toLowerCase()}${c.id ? `#${c.id}` : ""} 第 ${gi + 1} 排（${G.length} 張）` });
    });
  }
  return rows;
}

/**
 * 「動畫中」的同排頂端差：剛載入（還沒捲到）的頁面，把每一排捲到畫面 75% 高的位置，接下來 ms 毫秒每一幀量一次同排頂端差。
 * 回 [{ where, top, max, final, at }]：max＝播放期間最大差、final＝播完的差、at＝最大差出現在捲到後第幾 ms
 * @param {import("@playwright/test").Page} page 剛 goto 完、還沒捲動的頁面
 * @param {{ scope?: string, ms?: number, limit?: number }} [opt]
 */
export async function probeRevealRows(page, { scope, ms = 1500, limit = 8 } = {}) {
  // content-visibility: auto 的區塊在畫面外時只有估計高度，量到的位置不準（捲過去就變了）：量測期間一律照實際內容排版
  await page.addStyleTag({ content: ".cv-auto, [class*=cv-auto] { content-visibility: visible !important; }" });
  const rows = await page.evaluate(revealRows, { scope, exclude: ALIGN_EXCLUDE.map(([s]) => s) });
  const vh = page.viewportSize()?.height ?? 800;
  const out = [];
  for (const row of rows.filter((r) => r.top > vh).slice(0, limit)) {
    const res = await page.evaluate(
      async ({ sels, ms }) => {
        const els = sels.map((s) => document.querySelector(s));
        const top = Math.min(...els.map((e) => e.getBoundingClientRect().top)) + scrollY; // 上一排捲過之後位置可能變了，捲之前重量
        window.scrollTo({ top: Math.max(0, top - innerHeight * 0.75), behavior: "instant" });
        const t0 = performance.now();
        let max = 0;
        let at = 0;
        let final = 0;
        while (performance.now() - t0 < ms) {
          await new Promise(requestAnimationFrame);
          const tops = els.map((e) => e.getBoundingClientRect().top); // Reveal 的平移會帶著整格動
          final = Math.max(...tops) - Math.min(...tops);
          if (final > max) {
            max = final;
            at = Math.round(performance.now() - t0);
          }
        }
        return { max: Math.round(max * 10) / 10, final: Math.round(final * 10) / 10, at };
      },
      { sels: row.sels, ms },
    );
    out.push({ where: row.where, top: Math.round(row.top), sels: row.sels, ...res });
  }
  return out;
}
