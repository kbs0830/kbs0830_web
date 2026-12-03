import { siteConfig } from "@/config/site.config";

// 全站共用的網址與聯絡方式。值全部來自 src/config/site.config.ts（TODO E12，2026-11-29 起），
// 這裡用原本的名字匯出，其他檔案的 import 不用改。原本網址 16 處、email 5 處、GitHub 4 處散在各檔案逐字重複。
export const SITE_URL = siteConfig.siteUrl;
// 網站上公開的聯絡信箱（全站只有這一個）。2026-11-30 起是系統信箱 otemon，真人信箱不再顯示在網站上——
// 使用者那天分幾次改：說明頁 →「頁尾跟 JSON-LD」→「Contact 跟 llms.txt」→「剩下的也全部改 otemon」。
// 中間一度另外開了 PUBLIC_EMAIL 給已改的地方用，全部改完後併回 EMAIL、改 site.config.ts 的值。
export const EMAIL = siteConfig.email;
// 系統用信箱（告警信也寄這裡）：/.well-known/security.txt、/security 的聯絡方式（TODO B8，2026-11-23 使用者指定用這個）。目前跟 EMAIL 同一個
export const SECURITY_EMAIL = siteConfig.securityEmail;
export const GITHUB_URL = siteConfig.github;
export const LINKEDIN_URL = siteConfig.linkedin;
// 這個網站自己的 repo（公開）：/changelog 每一項連到對應的 commit
export const REPO_URL = `${GITHUB_URL}/${siteConfig.repoName}`;
// 2026-11-05 起先不用（Contact 連結跟 JSON-LD sameAs 都拿掉了），恢復時從這裡引用
export const FACEBOOK_URL = siteConfig.facebook;
// /hire 接案頁 2026-11-27 先隱藏（使用者：「接案先隱藏」）：頁面程式還在，但回 404、不進 sitemap／llms.txt／Ctrl+K／頁尾、/ask 不連過去。
// 恢復：把 site.config.ts 的 hireEnabled 改成 true（接案條件還沒定：價位、每週時數、接不接日本案子，見待辦「接案條件」）
export const HIRE_ENABLED: boolean = siteConfig.hireEnabled;
export const INSTAGRAM_URL = siteConfig.instagram;
// 24 小時雷達直播：用頻道的 /live 網址，OBS 每次重開直播都是新的影片 ID，這個網址會自動指到正在播的那一場（不要寫死某一場的影片 ID）
export const RADAR_LIVE_URL = "https://www.youtube.com/channel/UC6-bs8uaBaugLxMIdsN203Q/live";
/** 頁面上顯示的名字（標題尾巴、頁尾、OG 圖）。中文本名不在這裡，見 site.config.ts 的 altNames */
export const OWNER_NAME = siteConfig.name;

// 結構化資料（JSON-LD）裡「這個人」的固定 ID：layout 的 Person、首頁的 ProfilePage、
// 文章的 author 都指向它，搜尋引擎才會把它們認成同一個人
export const PERSON_ID = `${SITE_URL}/#person`;
