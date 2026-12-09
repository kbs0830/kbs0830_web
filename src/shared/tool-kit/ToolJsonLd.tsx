import JsonLd from "@/shared/ui/JsonLd";
import { breadcrumbLd, webApplicationLd } from "@/shared/site/json-ld";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN, toolPath } from "@/shared/registry/tool-en";
import { jaToolPath, toolJa } from "@/shared/registry/tool-ja";
import type { Locale } from "@/shared/i18n/config";

// 工具頁的結構化資料（TODO V7，2026-11-27）：WebApplication＋麵包屑（首頁 › 小工具 › 這個工具）。
// 名稱、說明取自 shared/registry/site-map.ts 的 TOOL_PAGES（跟 /tools、Ctrl+K 同一份），所以新增工具只要加進那裡、頁面放這個元件就好。
// href 一律傳「中文網址」；locale="en" 時名稱、說明取自 shared/registry/tool-en.ts，網址換成 /en 開頭、inLanguage 為 en
export default function ToolJsonLd({ href, locale = "zh-Hant" }: { href: string; locale?: Locale }) {
  const tool = ALL_TOOL_PAGES.find((t) => t.href === href);
  if (!tool) return null;
  if (locale === "ja") {
    const ja = toolJa(href);
    if (!ja) return null;
    const path = jaToolPath(href);
    return (
      <>
        <JsonLd data={webApplicationLd({ name: ja.name, description: ja.desc, path, inLanguage: "ja" })} />
        <JsonLd
          data={breadcrumbLd([
            { name: "ホーム", path: "/ja" },
            { name: "旅行ツール", path: "/ja/tools" },
            { name: ja.name, path },
          ])}
        />
      </>
    );
  }
  const en = locale === "en";
  const enInfo = TOOL_EN[href];
  if (en && !enInfo) return null;
  const name = en ? enInfo.name : tool.zh;
  const path = toolPath(locale, tool.href);
  return (
    <>
      <JsonLd data={webApplicationLd({ name, description: en ? enInfo.desc : tool.desc, path, ...(en && { inLanguage: "en" }) })} />
      <JsonLd
        data={breadcrumbLd([
          { name: en ? "Home" : "首頁", path: en ? "/en" : "" },
          { name: en ? "Tools" : "小工具", path: toolPath(locale, "/tools") },
          { name, path },
        ])}
      />
    </>
  );
}
