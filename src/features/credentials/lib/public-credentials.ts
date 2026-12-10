import "server-only";
import path from "node:path";
import { dataFile, readJsonFile } from "@/shared/server/data-file";

// 公開的證照驗證頁（2026-12-10，使用者：「到時候在公開做一個認證之類的」；方案 A＋B）。
// 資料跟後台證照庫同一份：data/credentials/credentials.json（不進 git；CREDENTIALS_DIR 可換位置，測試用）。
//
// ⚠️ 隱私：這裡是「能出現在公開頁的欄位」的唯一出口，白名單只有 名稱、日期、發證單位（＋分類給頁面分組）。
//    不會回傳 證號、等級、檔案、備註、來源網址——後台那邊才有。
//    研習／培訓的「訓練時數」是例外（2026-12-10，使用者同意公開）：只收 1～9999 的整數，其他一律當沒有。
//    只有 publicOk === "yes" 而且有 publicId 的才列；沒有 publicId 的不列（網址要靠隨機 ID，不用證照 id）。
//    名稱裡不要出現中文本名（Key Constraints 1）；清單是人工標 yes，這裡不做字串過濾。

export type PublicCredential = {
  /** 隨機 ID（10 碼，小寫英數、不含易混字），驗證網址 /credentials/<publicId> */
  publicId: string;
  name: string;
  category: string;
  issuer: string;
  /** YYYY-MM-DD 或 YYYY-MM */
  date: string;
  /** 活動跨天時的結束日（YYYY-MM-DD），沒有就是單日 */
  dateEnd: string | null;
  /** 研習／培訓的訓練時數（小時），沒有就是 null */
  hours: number | null;
};

export const PUBLIC_ID_RE = /^[a-z0-9]{10}$/;
const DATE_RE = /^\d{4}-\d{2}(?:-\d{2})?$/;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** 讀公開清單：新→舊。同步讀檔，呼叫端要先 `await connection()` */
export function readPublicCredentials(): PublicCredential[] {
  const doc = readJsonFile<{ entries?: unknown }>(path.join(dataFile("CREDENTIALS_DIR", "credentials"), "credentials.json"));
  if (!doc || !Array.isArray(doc.entries)) return [];
  const seen = new Set<string>();
  const out: PublicCredential[] = [];
  for (const raw of doc.entries as Record<string, unknown>[]) {
    if (!raw || typeof raw !== "object" || raw.publicOk !== "yes") continue;
    const publicId = str(raw.publicId);
    const name = str(raw.name);
    const date = str(raw.date);
    if (!PUBLIC_ID_RE.test(publicId) || seen.has(publicId) || !name || !DATE_RE.test(date)) continue;
    seen.add(publicId);
    const dateEnd = str(raw.dateEnd);
    out.push({
      publicId,
      name,
      category: str(raw.category) || "其他",
      issuer: str(raw.issuer),
      date,
      dateEnd: DATE_RE.test(dateEnd) && dateEnd > date ? dateEnd : null,
      hours: Number.isInteger(raw.hours) && (raw.hours as number) >= 1 && (raw.hours as number) <= 9999 ? (raw.hours as number) : null,
    });
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function findPublicCredential(publicId: string): PublicCredential | null {
  if (!PUBLIC_ID_RE.test(publicId)) return null;
  return readPublicCredentials().find((c) => c.publicId === publicId) ?? null;
}

/** 日期顯示：單日 2022-03-06；跨天 2022-04-20 ～ 04-23（同月）或完整兩端 */
export function formatPublicDate(c: Pick<PublicCredential, "date" | "dateEnd">): string {
  if (!c.dateEnd) return c.date;
  return c.dateEnd.slice(0, 7) === c.date.slice(0, 7) ? `${c.date} ～ ${c.dateEnd.slice(5)}` : `${c.date} ～ ${c.dateEnd}`;
}
