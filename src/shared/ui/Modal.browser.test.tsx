import { useState } from "react";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import Modal from "./Modal";

// <Modal paintFirst>（2026-12-12，手機 INP）：showModal()／close() 等這一格畫完才做，
// 互動當下只改 React 狀態（打開）或加 data-closing（關閉），整頁 inert 的重算不算進按下去的回應時間。
// 在真的 Chromium 裡測：command 按鈕、焦點、馬上打字不掉字、Esc 先退場再關。
function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" command="show-modal" commandfor="t-dialog">
        打開
      </button>
      <Modal id="t-dialog" label="測試" open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} paintFirst>
        {open && <input aria-label="輸入" />}
      </Modal>
      <p data-testid="state">{open ? "open" : "closed"}</p>
    </div>
  );
}

const dialog = () => document.getElementById("t-dialog") as HTMLDialogElement;
const nextTask = () => new Promise((r) => setTimeout(r, 0));

/** 把「下一格」握在手上：rAF 先排隊不跑，frame() 才跑（不然 CDP 來回之間下一格早就過了，測不到中間狀態） */
function holdFrames() {
  const raf = window.requestAnimationFrame;
  let queue: FrameRequestCallback[] = [];
  window.requestAnimationFrame = (cb) => queue.push(cb);
  return {
    frame() {
      const q = queue;
      queue = [];
      q.forEach((cb) => cb(performance.now()));
    },
    restore() {
      window.requestAnimationFrame = raf;
    },
  };
}

describe("Modal paintFirst", () => {
  it("command 按鈕：點的當下不同步打開，畫完下一格才 showModal()，焦點落在第一個輸入框", async () => {
    const screen = await render(<Harness />);
    const button = screen.getByRole("button", { name: "打開" }).element() as HTMLButtonElement;
    button.click(); // 同步派發 command 事件
    expect(dialog().open).toBe(false); // 瀏覽器原本會在這裡就打開（整頁變 inert）
    await expect.poll(() => dialog().open).toBe(true);
    await expect.poll(() => document.activeElement?.getAttribute("aria-label")).toBe("輸入");
    expect(dialog().matches(":modal")).toBe(true);
  });

  it("showModal() 還沒做就開始打字：那一鍵當場打開，字進輸入框", async () => {
    // 「下一格」還沒來，只剩按鍵能打開——Ctrl+K 後馬上打字的情況
    const frames = holdFrames();
    try {
      const screen = await render(<Harness />);
      (screen.getByRole("button", { name: "打開" }).element() as HTMLButtonElement).click();
      await expect.poll(() => document.querySelector('input[aria-label="輸入"]')).not.toBeNull();
      expect(dialog().open).toBe(false); // React 已經畫好輸入框，showModal() 還在等下一格
      await userEvent.keyboard("ab");
      expect(dialog().open).toBe(true);
      await expect.poll(() => (document.querySelector('input[aria-label="輸入"]') as HTMLInputElement).value).toBe("ab");
    } finally {
      frames.restore();
    }
  });

  it("Esc：先加 data-closing（退場動畫），下一格才 close()，然後 onClose", async () => {
    const screen = await render(<Harness />);
    (screen.getByRole("button", { name: "打開" }).element() as HTMLButtonElement).click();
    await expect.poll(() => document.activeElement?.getAttribute("aria-label")).toBe("輸入");
    const frames = holdFrames();
    try {
      await userEvent.keyboard("{Escape}");
      expect(dialog().open).toBe(true); // 瀏覽器原本會在這裡就關（整頁解除 inert）
      expect(dialog().hasAttribute("data-closing")).toBe(true); // 退場動畫已經開始
      frames.frame();
      await nextTask();
      expect(dialog().open).toBe(false);
      expect(dialog().hasAttribute("data-closing")).toBe(false);
      await expect.poll(() => screen.getByTestId("state").element().textContent).toBe("closed");
    } finally {
      frames.restore();
    }
  });
});
