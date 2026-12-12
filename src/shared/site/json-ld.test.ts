import { describe, expect, it } from "vitest";
import { breadcrumbLd, webApplicationLd } from "@/shared/site/json-ld";
import { SITE_URL } from "@/shared/site/site";

describe("breadcrumbLd", () => {
  it("position 從 1 起算、依序、item 是完整網址", () => {
    const ld = breadcrumbLd([
      { name: "首頁", path: "" },
      { name: "部落格", path: "/blog" },
      { name: "某篇", path: "/blog/x" },
    ]);
    expect(ld["@type"]).toBe("BreadcrumbList");
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(ld.itemListElement.map((i) => i.name)).toEqual(["首頁", "部落格", "某篇"]);
    expect(ld.itemListElement[2].item).toBe(`${SITE_URL}/blog/x`);
    expect(ld.itemListElement.every((i) => i["@type"] === "ListItem")).toBe(true);
  });
});

describe("webApplicationLd", () => {
  it("免費工具：類別、url 為 canonical、語言預設 zh-Hant", () => {
    const ld = webApplicationLd({ name: "匯率", description: "說明", path: "/tools/jpy" });
    expect(ld["@type"]).toBe("WebApplication");
    expect(ld.name).toBe("匯率");
    expect(ld.url).toBe(`${SITE_URL}/tools/jpy`);
    expect(ld.applicationCategory).toBe("UtilitiesApplication");
    expect(ld.isAccessibleForFree).toBe(true);
    expect(ld.inLanguage).toBe("zh-Hant");
    expect(ld.offers.price).toBe("0");
  });
  it("英日文頁帶對應 inLanguage", () => {
    expect(webApplicationLd({ name: "JPY", description: "d", path: "/en/tools/jpy", inLanguage: "en" }).inLanguage).toBe("en");
    expect(webApplicationLd({ name: "円", description: "d", path: "/ja/tools/jpy", inLanguage: "ja" }).inLanguage).toBe("ja");
  });
});
