"use client";

import { useLocalStorage } from "@/shared/client/hooks";

// /tools 總覽的收藏（2026-11-29 起有，2026-12-01 改版拆成小元件：清單本身留在 Server Component，只有星號跟「我的收藏」是 client）。
// 存在這個瀏覽器的 localStorage（key：tool-favs，網址用空格分隔），不上傳——已經列在 /cookies。
// useLocalStorage 同一頁的每個實例共用一份 store，按任何一顆星，收藏區跟其他星號一起更新。
export function useFavs(): [Set<string>, (href: string) => void] {
  const [raw, setRaw] = useLocalStorage("tool-favs");
  const favs = new Set(raw.split(" ").filter(Boolean));
  const toggle = (href: string) => {
    const next = new Set(favs);
    if (!next.delete(href)) next.add(href);
    setRaw([...next].join(" "));
  };
  return [favs, toggle];
}

export default function FavButton({ href, name, en = false }: { href: string; name: string; en?: boolean }) {
  const [favs, toggle] = useFavs();
  const fav = favs.has(href);
  return (
    <button
      type="button"
      onClick={() => toggle(href)}
      aria-pressed={fav}
      data-track="tool-fav"
      aria-label={en ? `${fav ? "Remove" : "Save"} ${name}` : fav ? `取消收藏${name}` : `收藏${name}`}
      // relative z-10：整列是連結（ToolRow 的 after:inset-0），星號要浮在上面才按得到；size-11＝44px 點擊範圍
      className={`relative z-10 size-11 shrink-0 grid place-items-center text-lg rounded-sm transition-colors ${fav ? "text-(--accent)" : "text-(--muted) hover:text-(--accent)"}`}
    >
      <span aria-hidden>{fav ? "★" : "☆"}</span>
    </button>
  );
}
