import { afterEach, describe, expect, it } from "vitest";
import { isValidTarget, selectorOf, targetOf } from "./vitals-target";

// Web Vitals 元素選擇器（前端組、API 驗）要在真的 DOM 裡測：classList、parentElement、LCP／INP／CLS 的 entry 形狀。
// 最重要的是「前端組出來的一定過得了 API 的檢查」——兩邊對不上的話，回報會被 API 默默丟掉，報表永遠是空的

// 直接放進 body（選擇器往上走到 body 為止，多包一層會多一段）；內容是這裡寫死的測試標記
function mount(html: string) {
  document.body.innerHTML = html;
  return document.body;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("selectorOf", () => {
  it("Tailwind 的 class：有 : / . 的跳過，括號的留著；最多兩個 class、5 層", () => {
    const host = mount(`
      <main class="sm:flex mx-auto max-w-3xl">
        <section class="w-1/2 border-(--border) py-4 px-2">
          <ul><li class="mt-0.5 border-b"><a class="group grid"><span class="min-w-0"><span id="t" class="text-sm font-light">x</span></span></a></li></ul>
        </section>
      </main>`);
    const s = selectorOf(host.querySelector("#t"));
    expect(s).toBe("span#t");
    const leaf = host.querySelector("span.min-w-0")!;
    // 5 層就停（到不了 main）
    expect(selectorOf(leaf)).toBe("section.border-(--border).py-4>ul>li.border-b>a.group.grid>span.min-w-0");
    expect(isValidTarget(selectorOf(leaf))).toBe(true);
    expect(selectorOf(host.querySelector("section"))).toBe("main.mx-auto.max-w-3xl>section.border-(--border).py-4");
  });

  it("id 有怪字元就不用 id、繼續往上；文字節點從它的父元素開始", () => {
    const host = mount(`<div id="ok-1"><p id="a:b" class="lead">hello</p></div>`);
    expect(selectorOf(host.querySelector("p"))).toBe("div#ok-1>p.lead");
    expect(selectorOf(host.querySelector("p")!.firstChild)).toBe("div#ok-1>p.lead");
  });

  it("就算 class／id 是網址或句子也組不出不合格的選擇器", () => {
    const host = mount(`<div class="http://evil.example click here"><b id="see https://x">x</b></div>`);
    const s = selectorOf(host.querySelector("b"));
    expect(s).toBe("div.click.here>b");
    expect(isValidTarget(s)).toBe(true);
  });

  it("SVG 元素也組得出來", () => {
    const host = mount(`<figure class="diagram"><svg viewBox="0 0 10 10"><path d="M0 0"/></svg></figure>`);
    expect(selectorOf(host.querySelector("path"))).toBe("figure.diagram>svg>path");
  });
});

describe("targetOf", () => {
  it("LCP 用最後一筆的 element、INP 用 target、CLS 用位移最大那次的第一個元素", () => {
    const host = mount(`<main id="main"><img class="hero"><button class="btn">ok</button><aside class="ad"></aside></main>`);
    const img = host.querySelector("img")!;
    const btn = host.querySelector("button")!;
    const aside = host.querySelector("aside")!;
    const text = btn.firstChild!;
    expect(targetOf("LCP", [{ element: btn } as unknown as PerformanceEntry, { element: img } as unknown as PerformanceEntry])).toBe("main#main>img.hero");
    expect(targetOf("INP", [{ target: btn } as unknown as PerformanceEntry])).toBe("main#main>button.btn");
    expect(
      targetOf("CLS", [
        { value: 0.02, sources: [{ node: img }] },
        { value: 0.2, sources: [{ node: text }, { node: aside }] },
      ] as unknown as PerformanceEntry[]),
    ).toBe("main#main>aside.ad");
    expect(targetOf("FCP", [])).toBeUndefined();
    expect(targetOf("CLS", [])).toBeUndefined();
  });
});
