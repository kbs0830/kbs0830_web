import type { CountyGeo, DsId, Meta, NominalNotes, PartyDs, RefData, TownGeo } from "./types";
import type { PopData } from "./pop";
import { dsDef } from "./model";

// 資料檔在 public/election/（Python 專案 election-analysis 產生，整理與驗證過程在那邊）。
// 各檔切到才載入、載過就放在記憶體；失敗不留在快取裡，再點一次可以重試。
const BASE = "/election";
const cache = new Map<string, Promise<unknown>>();

function loadJson<T>(name: string): Promise<T> {
  let p = cache.get(name);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${BASE}/${name}.json`, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
      return (await res.json()) as unknown;
    })();
    void p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p as Promise<T>;
}

export const loadCountyGeo = () => loadJson<CountyGeo>("geo-county");
export const loadTownGeo = () => loadJson<TownGeo>("geo-town");
export const loadNominal = () => loadJson<NominalNotes>("nominal");
export const loadMeta = () => loadJson<Meta>("meta");
export const loadPop = () => loadJson<PopData>("pop");
export const loadRef = () => loadJson<RefData>("ref");
export const loadPartyDs = (id: DsId) => loadJson<PartyDs>(dsDef(id).file);
