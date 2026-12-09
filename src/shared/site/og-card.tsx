import { ImageResponse } from "next/og";
import { loadSubsetFont, OG_FONT_NAME } from "@/shared/site/og-font";
import { OWNER_NAME, SITE_URL } from "@/shared/site/site";

// 全站分享圖（opengraph-image.tsx）共用的版面：頂端靛藍細線、小標、大標、英文副標、一句說明，底下一排數字或 tag，右下站名。
// - 獨立頁面（/flights、/hotels、/stats、/now、/radar…，TODO B7，2026-11-21）用 pageCardImage
// - 每篇文章、每個作品（2026-11-09）用 ogCardImage；2026-11-30 之前這兩支各抄了一份 100 行的版面、字型名跟站名寫死，併進這裡
// 中文字型抓不到就整張退回英文（寧可沒中文也不要一排方框）。
// 數字只放 build 時就固定的靜態資料（航班數、飯店數）；/stats、/radar 是即時數字，分享圖不放，不然圖會停在 build 那一刻。
const OG_SIZE = { width: 1200, height: 630 };
const SITE_HOST = new URL(SITE_URL).host;

type Stat = [value: string, label: string, labelEn: string];

interface CardSpec {
  /** 小標（中文版，例：飛行紀錄 · Flight Log）；英文版會轉大寫 */
  eyebrow: string;
  eyebrowEn: string;
  /** 接在小標後面的資訊（文章日期） */
  meta?: string;
  title: string;
  titleEn: string;
  description?: string;
  descriptionEn?: string;
  stats?: Stat[];
  tags?: string[];
  /** "post"：文章用，標題長就縮小、副標字小一點（標題常常兩行） */
  variant?: "page" | "post";
}

export async function ogCardImage(card: CardSpec): Promise<Response> {
  const stats = card.stats ?? [];
  const font = await loadSubsetFont(
    [card.eyebrow, card.meta, card.title, card.description, ...(card.tags ?? []), ...stats.map(([v, l]) => v + l)].join(""),
  );
  if (!font) return render(card, null);
  // 先真的畫一次：字型檔頭正常但內容壞掉時，錯誤要到畫的時候才會出現（會讓整個 build 失敗）
  try {
    const res = render(card, font);
    const png = await res.arrayBuffer();
    return new Response(png, { headers: res.headers });
  } catch (e) {
    console.warn(`[og-card] 中文分享圖畫不出來，改用英文：${e instanceof Error ? e.message : e}`);
    return render(card, null);
  }
}

/** 獨立頁面的分享圖：一定有說明，可選一排數字 */
export const pageCardImage = (card: Omit<CardSpec, "description" | "descriptionEn" | "tags" | "variant"> & { description: string; descriptionEn: string }) =>
  ogCardImage(card);

function render(card: CardSpec, font: ArrayBuffer | null) {
  const serif = font ? OG_FONT_NAME : undefined;
  const zh = Boolean(font);
  const post = card.variant === "post";
  const title = zh ? card.title : card.titleEn;
  const description = zh ? card.description : card.descriptionEn;
  const titleSize = post ? (title.length > 26 ? 50 : 60) : 66;

  return new ImageResponse(
    (
      <div
        style={{
          background: "#fafaf8",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "84px 100px 72px",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 4, background: "#2d5a8e" }} />

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", color: "#2d5a8e", fontSize: 22, letterSpacing: "0.2em", marginBottom: 36, fontFamily: serif }}>
            {zh ? card.eyebrow : card.eyebrowEn.toUpperCase()}
            {card.meta ? `  ·  ${card.meta}` : ""}
          </div>
          <div style={{ display: "flex", color: "#1a1a1a", fontSize: titleSize, lineHeight: post ? 1.4 : 1.3, fontFamily: serif, maxWidth: 1000 }}>
            {title}
          </div>
          {zh &&
            (post ? (
              <div style={{ display: "flex", color: "#6b6b6b", fontSize: 24, marginTop: 24, maxWidth: 1000, lineHeight: 1.4 }}>{card.titleEn}</div>
            ) : (
              <div style={{ display: "flex", color: "#6b6b6b", fontSize: 26, marginTop: 14 }}>{card.titleEn}</div>
            ))}
          {description && (
            <div
              style={{
                display: "flex",
                color: "#1a1a1a",
                fontSize: 28,
                lineHeight: 1.5,
                marginTop: 40,
                paddingLeft: 22,
                borderLeft: "3px solid #2d5a8e",
                maxWidth: 1000,
                fontFamily: serif,
              }}
            >
              {description}
            </div>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", gap: card.tags ? 12 : 48 }}>
            {(card.stats ?? []).map(([value, label, labelEn]) => (
              <div key={labelEn} style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", color: "#1a1a1a", fontSize: 40, lineHeight: 1.1 }}>{value}</div>
                <div style={{ display: "flex", color: "#6b6b6b", fontSize: 18, marginTop: 8, letterSpacing: "0.1em", fontFamily: serif }}>
                  {zh ? label : labelEn}
                </div>
              </div>
            ))}
            {(card.tags ?? []).map((tag) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  color: "#6b6b6b",
                  fontSize: 18,
                  padding: "6px 14px",
                  border: "1px solid #e0ddd8",
                  borderRadius: 3,
                  background: "#f0ede8",
                  fontFamily: serif,
                }}
              >
                {tag}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", color: "#9b9b9b", fontSize: 20, letterSpacing: "0.15em" }}>
            {OWNER_NAME} · {SITE_HOST}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: font ? [{ name: OG_FONT_NAME, data: font, weight: 500, style: "normal" }] : [] },
  );
}
