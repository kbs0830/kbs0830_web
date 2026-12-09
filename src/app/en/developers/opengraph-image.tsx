import { pageCardImage } from "@/shared/site/og-card";
import { TOOLS } from "@/features/developers/lib/mcp";
import { API_ENDPOINTS } from "@/features/developers/lib/public-api";

// 英文版這頁的分享圖（版面在 shared/site/og-card.tsx），字全部英文
export const alt = "PINGWEI LI · Developers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const card = { eyebrow: "Developers", title: "Public API and MCP server", description: "Read projects and posts as JSON, or let an AI assistant query them." };
  return pageCardImage({ ...card, eyebrowEn: card.eyebrow, titleEn: card.title, descriptionEn: card.description,
    stats: [
      [String(API_ENDPOINTS.length), "API endpoints", "API endpoints"],
      [String(TOOLS.length), "MCP tools", "MCP tools"],
    ] });
}
