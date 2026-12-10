import "server-only";
import fs from "node:fs";
import path from "node:path";
import { dataFile, readJsonFile } from "@/shared/server/data-file";

// 站長後台 · 證照庫（2026-12-10）。資料在 data/credentials/（不進 git、不在 public/）：
//   credentials.json   清單（每筆一張證照，欄位見 RawCredential）
//   files/             原檔（掃描 JPG、PDF）
//   previews/          預覽縮圖（scripts/credentials-previews.py 產生，webp）
// CREDENTIALS_DIR 可以換位置（測試用）。
//
// fs 呼叫的路徑是執行期資料（不是程式碼依賴），加 turbopackIgnore 不然 build 會跳「整個專案被追蹤」警告。
// 檔案只能由「清單裡登記過的 id」取得：前端只看得到 fileId（`<證照 id>~<第幾個檔>`），拿不到路徑；
// 伺服器端再把清單裡的相對路徑解析成真的路徑，並確認落在 files/ 或 previews/ 底下（路徑穿越、符號連結都擋）。

export const CATEGORIES = ["技術士證", "檢定", "競賽", "研習", "志工", "學歷", "課程", "其他"] as const;
export type PublicOk = "yes" | "no" | "ask";

export type CredentialFile = {
  /** 給 /api/admin/credentials/file?id= 用 */
  id: string;
  label: string;
  kind: "image" | "pdf" | "other";
  hasPreview: boolean;
  bytes: number;
};

export type Credential = {
  id: string;
  name: string;
  category: string;
  issuer: string;
  /** YYYY-MM-DD 或 YYYY-MM（只知道月份時） */
  date: string;
  certNo: string | null;
  level: string | null;
  files: CredentialFile[];
  /** 來源（雲端硬碟／Gmail 的連結） */
  source: { type: string; url: string } | null;
  /** 將來公開頁可不可以列出「名稱＋日期＋發證單位」（檔案本身預設都不公開） */
  publicOk: PublicOk;
  /** 公開驗證頁的隨機 ID（/credentials/<publicId>）；只有 publicOk 是 yes 才會有人用到 */
  publicId: string | null;
  notes: string;
};

type RawFile = { path?: unknown; label?: unknown; preview?: unknown };
type RawCredential = Record<string, unknown> & { files?: RawFile[] };

const root = () => dataFile("CREDENTIALS_DIR", "credentials");
const str = (v: unknown, def = "") => (typeof v === "string" ? v : def);
const strOrNull = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};
export const mimeOf = (file: string) => MIME[path.extname(file).toLowerCase()] ?? null;

/** 把清單裡的相對路徑解析成真的路徑：一定要落在 <root>/<sub>/ 底下、存在、是一般檔案、副檔名在白名單；否則回 null */
function resolveInside(rel: unknown, sub: "files" | "previews"): string | null {
  if (typeof rel !== "string" || !rel || rel.includes("\0")) return null;
  const base = path.join(root(), sub);
  const full = path.resolve(base, rel.replace(/^(?:files|previews)[\\/]/, ""));
  try {
    const real = fs.realpathSync(/* turbopackIgnore: true */ full);
    const realBase = fs.realpathSync(/* turbopackIgnore: true */ base);
    if (!real.startsWith(realBase + path.sep)) return null;
    if (!fs.statSync(/* turbopackIgnore: true */ real).isFile() || !mimeOf(real)) return null;
    return real;
  } catch {
    return null;
  }
}

function toCredential(raw: RawCredential): Credential | null {
  const id = str(raw.id);
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return null;
  const files: CredentialFile[] = [];
  (Array.isArray(raw.files) ? raw.files : []).forEach((f, i) => {
    const full = resolveInside(f.path, "files");
    if (!full) return; // 清單寫了但檔案不在：不列（頁面上不會出現壞掉的按鈕）
    const mime = mimeOf(full)!;
    files.push({
      id: `${id}~${i}`,
      label: str(f.label, path.basename(full)),
      kind: mime === "application/pdf" ? "pdf" : "image",
      hasPreview: resolveInside(f.preview, "previews") !== null,
      bytes: fs.statSync(/* turbopackIgnore: true */ full).size,
    });
  });
  const src = raw.source as { type?: unknown; url?: unknown } | null | undefined;
  const publicOk = raw.publicOk === "yes" || raw.publicOk === "no" ? raw.publicOk : "ask";
  return {
    id,
    name: str(raw.name, id),
    category: str(raw.category, "其他"),
    issuer: str(raw.issuer),
    date: str(raw.date),
    certNo: strOrNull(raw.certNo),
    level: strOrNull(raw.level),
    files,
    source: src && typeof src.url === "string" ? { type: str(src.type, "other"), url: src.url } : null,
    publicOk,
    publicId: /^[a-z0-9]{10}$/.test(str(raw.publicId)) ? str(raw.publicId) : null,
    notes: str(raw.notes),
  };
}

/** 讀整份清單（沒有檔案、壞掉、不是陣列＝空清單）。同步讀檔，呼叫端要先 `await connection()` */
export function readCredentials(): Credential[] {
  const doc = readJsonFile<{ entries?: unknown }>(path.join(root(), "credentials.json"));
  if (!doc || !Array.isArray(doc.entries)) return [];
  const seen = new Set<string>();
  const out: Credential[] = [];
  for (const raw of doc.entries as RawCredential[]) {
    const c = raw && typeof raw === "object" ? toCredential(raw) : null;
    if (c && !seen.has(c.id)) {
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}

/** `<證照 id>~<第幾個檔>` → 檔案的真實路徑與型別；id 格式不對、清單沒登記、檔案不在 → null */
export function resolveCredentialFile(fileId: string, preview: boolean): { full: string; mime: string; name: string } | null {
  const m = /^([a-z0-9][a-z0-9-]{0,63})~(\d{1,2})$/.exec(fileId);
  if (!m) return null;
  const doc = readJsonFile<{ entries?: RawCredential[] }>(path.join(root(), "credentials.json"));
  const entry = Array.isArray(doc?.entries) ? doc.entries.find((e) => e && e.id === m[1]) : undefined;
  const file = Array.isArray(entry?.files) ? entry.files[Number(m[2])] : undefined;
  if (!file) return null;
  const full = resolveInside(preview ? file.preview : file.path, preview ? "previews" : "files");
  if (!full) return null;
  return { full, mime: mimeOf(full)!, name: path.basename(full) };
}
