import type { AccidentData } from "./model";

// 事故統計檔（public/accidents/kaohsiung.json，約 540 KB）：地圖與篩選的互動元件才抓，載過就放記憶體；失敗不留在快取裡，可以重試。
let cache: Promise<AccidentData> | null = null;

export function loadAccidents(): Promise<AccidentData> {
  if (!cache) {
    cache = (async () => {
      const res = await fetch("/accidents/kaohsiung.json", { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`accidents: HTTP ${res.status}`);
      return (await res.json()) as AccidentData;
    })();
    void cache.catch(() => {
      cache = null;
    });
  }
  return cache;
}
