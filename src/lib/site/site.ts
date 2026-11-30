import { siteConfig } from "@/config/site.config";

// 全站共用的網址與聯絡方式。值全部來自 src/config/site.config.ts（TODO E12，2026-11-29 起），
// 這裡用原本的名字匯出，其他檔案的 import 不用改。原本網址 16 處、email 5 處、GitHub 4 處散在各檔案逐字重複。
export const SITE_URL = siteConfig.siteUrl;
export const EMAIL = siteConfig.email;
// 系統用信箱（告警信也寄這裡）：/.well-known/security.txt 的聯絡方式（TODO B8，2026-11-23 使用者指定用這個，不用真人信箱）
export const SECURITY_EMAIL = siteConfig.securityEmail;
// 公開顯示用的系統信箱（跟 security.txt 同一個）：說明頁（POLICY_PAGES 那 7 頁）、右上角選單「找我」（CONTACT_LINKS）、
// layout.tsx 的 Person JSON-LD、首頁 Contact 區（＋它的 Markdown 版）、llms.txt 都用這個。
// 使用者 2026-11-30：「都用otemon」「頁尾跟 JSON-LD 也改 otemon」「Contact 跟 llms.txt 也改 otemon」。
// 真人信箱 EMAIL 還留在：/resume（＋它的 Markdown 版）、鍵盤快捷鍵 e、終端機彩蛋、/ask 的知識庫（使用者沒說要改）
export const PUBLIC_EMAIL = siteConfig.securityEmail;
export const GITHUB_URL = siteConfig.github;
// 這個網站自己的 repo（公開）：/changelog 每一項連到對應的 commit
export const REPO_URL = `${GITHUB_URL}/${siteConfig.repoName}`;
// 2026-11-05 起先不用（Contact 連結跟 JSON-LD sameAs 都拿掉了），恢復時從這裡引用
export const FACEBOOK_URL = siteConfig.facebook;
// /hire 接案頁 2026-11-27 先隱藏（使用者：「接案先隱藏」）：頁面程式還在，但回 404、不進 sitemap／llms.txt／Ctrl+K／頁尾、/ask 不連過去。
// 恢復：把 site.config.ts 的 hireEnabled 改成 true（接案條件還沒定：價位、每週時數、接不接日本案子，見待辦「接案條件」）
export const HIRE_ENABLED: boolean = siteConfig.hireEnabled;
export const INSTAGRAM_URL = siteConfig.instagram;
/** 頁面上顯示的名字（標題尾巴、頁尾、OG 圖）。中文本名不在這裡，見 site.config.ts 的 altNames */
export const OWNER_NAME = siteConfig.name;

// 結構化資料（JSON-LD）裡「這個人」的固定 ID：layout 的 Person、首頁的 ProfilePage、
// 文章的 author 都指向它，搜尋引擎才會把它們認成同一個人
export const PERSON_ID = `${SITE_URL}/#person`;
