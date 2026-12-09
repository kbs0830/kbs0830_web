"use client";

import ToolRow, { type RowTool } from "./ToolRow";
import { useFavs } from "./FavButton";

// 「我的收藏」：有收藏才出現（server 端、第一次載入都是空的，所以不會造成 hydration 不一致）。搜尋時整區藏起來（ToolSearch 的 data-tools-extra）。
export default function FavTools({ tools, en = false }: { tools: RowTool[]; en?: boolean }) {
  const [favs] = useFavs();
  const list = tools.filter((t) => favs.has(t.href));
  if (list.length === 0) return null;
  return (
    <section data-tools-extra aria-labelledby="tools-favs">
      <h2 id="tools-favs" className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-1">
        {en ? "★ Saved" : "★ 我的收藏"}
      </h2>
      <ul className="grid md:grid-cols-2 lg:grid-cols-3 md:gap-x-8 border-t border-(--border)">
        {list.map((t) => (
          <ToolRow key={t.href} t={t} en={en} />
        ))}
      </ul>
    </section>
  );
}
