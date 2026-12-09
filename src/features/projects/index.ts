// projects 的公開 API：別的功能只能用這裡列出的檔（eslint no-restricted-imports 照這份自動產生允許清單）。
// 用的時候直接 import 檔案路徑（例：`@/features/projects/lib/x`），**不要 import 這支 index.ts**——
// barrel 會把用不到的 client 元件一起拖進別的頁面（docs/architecture.md「邊界規則」）。
// 這份由 scripts/refactor/move-features.mjs --index 照目前的跨功能 import 重新產生；要公開新的東西就加一行再 import。

export { default as Bonsai } from "./components/Bonsai"; // ← ops
export { default as ProjectHighlight } from "./components/ProjectHighlight"; // ← home
export { default as StatusBadge } from "./components/StatusBadge"; // ← home
export { projectDetailEn } from "./lib/en/projects"; // ← seo
export { imageAlt } from "./lib/image-alt"; // ← home
export { projectCover } from "./lib/project-covers"; // ← home
export { courseProjects, listedProjects, personalProjects, projectCountForTag, projects, tagForSkill, type Project, type ProjectDiagram } from "./lib/projects"; // ← ai、developers、home、resume、seo
export { tagLabel } from "./lib/tag-en"; // ← home、seo
