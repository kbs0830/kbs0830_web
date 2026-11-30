import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { useMenuDismiss } from "./menu-dismiss";

// useMenuDismiss（首頁 NavBar 抽屜、子頁面 PageMenu 共用）在真的瀏覽器裡測：焦點、Esc、點外面、捲動。
// 最重要的是第二個：onClose 換了新的函式（呼叫端沒包 useCallback）時 effect 不能重跑——
// 2026-11-30 改用 useEffectEvent 之前，onClose 是 effect 的依賴，選單開著時父層一 render 焦點就被拉回第一個連結。
function Harness({ open, onClose }: { open: boolean; onClose: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useMenuDismiss(open, onClose, { container, button, panel });
  return (
    <div>
      <div ref={container}>
        <button ref={button} type="button">
          選單
        </button>
        {open && (
          <div ref={panel}>
            <a href="#one">第一個</a>
            <a href="#two">第二個</a>
          </div>
        )}
      </div>
      <p>外面</p>
      <div style={{ height: "3000px" }} />
    </div>
  );
}

const active = () => document.activeElement?.textContent;

afterEach(() => {
  window.scrollTo(0, 0);
});

describe("useMenuDismiss", () => {
  it("打開時焦點移到選單第一個連結", async () => {
    await render(<Harness open onClose={() => {}} />);
    await vi.waitFor(() => expect(active()).toBe("第一個"));
  });

  it("onClose 換成新的函式（重新 render）不會把焦點拉回第一個連結，Esc 呼叫的是最新那個", async () => {
    const first = vi.fn();
    const screen = await render(<Harness open onClose={first} />);
    await vi.waitFor(() => expect(active()).toBe("第一個"));
    (document.querySelector<HTMLAnchorElement>('a[href="#two"]'))?.focus();
    expect(active()).toBe("第二個");

    const latest = vi.fn();
    await screen.rerender(<Harness open onClose={latest} />);
    expect(active()).toBe("第二個");

    await userEvent.keyboard("{Escape}");
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    expect(active()).toBe("選單");
  });

  it("點選單外面收起，點選單裡面不收", async () => {
    const onClose = vi.fn();
    const screen = await render(<Harness open onClose={onClose} />);
    await userEvent.click(screen.getByText("第二個"));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText("外面"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("捲動超過 40px 收起，沒超過不收", async () => {
    const onClose = vi.fn();
    await render(<Harness open onClose={onClose} />);
    window.scrollTo(0, 30);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    expect(onClose).not.toHaveBeenCalled();
    window.scrollTo(0, 120);
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("沒打開時什麼都不做", async () => {
    const onClose = vi.fn();
    const screen = await render(<Harness open={false} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByText("外面"));
    expect(onClose).not.toHaveBeenCalled();
  });
});
