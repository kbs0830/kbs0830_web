"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import SceneErrorBoundary from "@/features/home/components/canvas/SceneErrorBoundary";
import { useMediaQuery, usePrefersReducedMotion } from "@/shared/client/hooks";
import { isNotMe } from "@/features/stats/lib/not-me";
import { deviceTier, type DeviceTier } from "@/features/home/lib/device-tier";

const HeroScene = dynamic(() => import("@/features/home/components/canvas/HeroScene"), {
  ssr: false,
  loading: () => <HeroSceneSkeleton />,
});

// 桌機＋拿得到真的 GPU：WebGPU 版（更多玩法、粒子數依效能調整，見 HeroSceneGPU）
const HeroSceneGPU = dynamic(() => import("@/features/home/components/canvas/HeroSceneGPU"), {
  ssr: false,
  loading: () => <HeroSceneSkeleton />,
});

// 手機：Canvas 2D 的輕量版（見 HeroSceneLite），一樣是確定是手機才下載
const HeroSceneLite = dynamic(() => import("@/features/home/components/canvas/HeroSceneLite"), {
  ssr: false,
  loading: () => <HeroSceneSkeleton />,
});

const SceneFallback = () => (
  <div className="absolute inset-0 bg-gradient-to-br from-(--bg) via-(--surface) to-(--bg)" />
);

// 載入中：什麼都不畫（2026-11-26 使用者：「首頁最剛開始的線條載入動畫拿掉」）。
// 原本是 7 條會呼吸的細線骨架屏，但真的場景出來時線條位置全換，像閃了一下；手機夜晚還跟星空對不上。
// 現在載入期間只看得到後面 HeroSky 的天空色層，場景的 canvas 一出現就 1.2 秒淡入（globals.css 的 .hero-scene canvas）。
const HeroSceneSkeleton = () => null;

type Tier = "probe" | "gpu" | "gl";

// 版本統計（決策表 B13）：每個分頁只回報一次實際拿到哪一版、WebGPU 退回時再報一次原因。只存次數（/stats 看）。
// 本人（NotMeToggle）不記；伺服器端另外擋機器人跟沒經過 Cloudflare 的請求
const REPORT_KEY = "hero-reported";
function reportHero(body: { variant?: "lite" | "static" | "gl" | "gpu"; fallback?: string }) {
  try {
    if (isNotMe()) return;
    if (body.variant) {
      if (sessionStorage.getItem(REPORT_KEY)) return;
      sessionStorage.setItem(REPORT_KEY, "1");
    }
    void fetch("/api/hero-stats", { method: "POST", keepalive: true, body: JSON.stringify(body) }).catch(() => {});
  } catch {}
}
// 2026-11-22 晚：使用者試了 WebGPU 粒子版：「有點複雜（煩），線條就不錯，有時加個流星」→ 預設不自動用 WebGPU 版，
// 桌機一律 WebGL 線條版（加了流星）。WebGPU 版的程式跟測試都留著，網址加 ?hero=webgpu 還看得到；要恢復自動判斷把這個改成 true
const AUTO_WEBGPU = false;
const TIER_KEY = "hero-tier"; // 這個分頁試過 WebGPU 太慢／失敗就記住，換頁不要每次重試（重試前會閃一下骨架）

/**
 * 桌機用哪一版：拿得到「真的」GPU adapter（不是軟體模擬的 fallback adapter）才用 WebGPU 版。
 * 只看 navigator.gpu 不夠：有 navigator.gpu 但沒有可用顯卡時，WebGPURenderer 會退回它自己的 WebGL2 後端，
 * 2026-11-22 量過從 60 掉到 12 fps。測試用：網址加 ?hero=webgl／?hero=webgpu 強制指定（webgpu 也關掉自動退回）
 */
function useHeroTier(enabled: boolean, reduced: boolean): [Tier, boolean, (reason: string) => void] {
  const [tier, setTier] = useState<Tier>("probe");
  const [forced, setForced] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      const param = new URLSearchParams(window.location.search).get("hero");
      let stored: string | null = null;
      try {
        stored = sessionStorage.getItem(TIER_KEY);
      } catch {}
      let next: Tier = "gl";
      if (param === "webgpu" && "gpu" in navigator) {
        next = "gpu";
        if (!cancelled) setForced(true);
      } else if (AUTO_WEBGPU && param !== "webgl" && !reduced && stored !== "gl" && "gpu" in navigator) {
        try {
          const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
          // isFallbackAdapter：新版在 info 上、舊版在 adapter 上（TS 內建型別都還沒有）
          const soft = (adapter?.info as { isFallbackAdapter?: boolean } | undefined)?.isFallbackAdapter ?? (adapter as { isFallbackAdapter?: boolean } | null)?.isFallbackAdapter;
          if (adapter && !soft) next = "gpu";
        } catch {}
      }
      if (!cancelled) setTier(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, reduced]);
  // 不用 useCallback：HeroSceneGPU 用 useEffectEvent 接，這個函式換不換都不會讓 3D 場景重建（2026-11-30）
  const fallback = (reason: string) => {
    console.info(`[hero] WebGPU 版改回 WebGL 版：${reason}`);
    reportHero({ fallback: reason.slice(0, 60) });
    try {
      sessionStorage.setItem(TIER_KEY, "gl");
    } catch {}
    setTier("gl");
  };
  return [tier, forced, fallback];
}

// Hero 背景：桌機載入 three.js 3D 場景（拿得到 GPU 用 WebGPU 版，不然 WebGL 版），手機載入 Canvas 2D 輕量版（不載 three.js）。
// server 端還不知道是哪種裝置（useMediaQuery 回傳 null）→ 先畫骨架屏，確定裝置（跟 GPU）後才下載對應的 chunk。
export default function HeroBackground() {
  return (
    <div className="hero-scene absolute inset-0">
      <HeroBackgroundInner />
    </div>
  );
}

// 手機（< 768px）的降級（2026-12-07，首頁改版第二批 #6，只動手機、不削弱桌機 3D）：
//   (a) 捲離 Hero 就停 requestAnimationFrame——HeroSceneLite 早就有（IntersectionObserver）
//   (b) 中階機 DPR 上限 1（高階照舊上限 2）
//   (c) 太低階（deviceMemory ≤ 2GB 或核心 ≤ 4）、或實測掉到 18fps 以下（HeroSceneLite 量 rAF 間隔，onSlow）→ 不跑 Canvas，
//       只留 HeroSky 的天空色層＋靜態月相（#top 加 data-hero-static，globals.css 讓手機也顯示 .hero-moon）
// 判斷在 features/home/lib/device-tier.ts（網址加 ?hero=static／?hero=lite 可強制）
const HERO_STATIC_ATTR = "data-hero-static";

const noopSubscribe = () => () => {};
const serverTier = (): DeviceTier | null => null;

function HeroBackgroundInner() {
  const isDesktop = useMediaQuery("(width >= 768px)");
  const reduced = usePrefersReducedMotion();
  const [tier, forced, fallback] = useHeroTier(isDesktop === true, reduced);
  // server 與水合都先是 null（不知道裝置），掛載後才量；量出來之前不畫（跟 isDesktop === null 一樣）
  const measured = useSyncExternalStore(noopSubscribe, deviceTier, serverTier);
  const phoneTier: DeviceTier | null = isDesktop === false ? measured : null;
  const [slow, setSlow] = useState(false);
  const isStatic = isDesktop === false && (phoneTier === "low" || slow);
  const variant = isDesktop === null ? null : !isDesktop ? (phoneTier === null ? null : isStatic ? "static" : "lite") : tier === "probe" ? null : tier;
  useEffect(() => {
    if (variant) reportHero({ variant });
  }, [variant]);
  useEffect(() => {
    if (!isStatic) return;
    const top = document.getElementById("top");
    top?.setAttribute(HERO_STATIC_ATTR, "");
    return () => top?.removeAttribute(HERO_STATIC_ATTR);
  }, [isStatic]);

  if (isDesktop === null) return <HeroSceneSkeleton />;
  if (!isDesktop) {
    if (phoneTier === null) return <HeroSceneSkeleton />;
    if (isStatic) return null; // 天空色層（HeroSky）本來就在後面，這裡什麼都不畫
    return (
      <SceneErrorBoundary fallback={<SceneFallback />}>
        <HeroSceneLite maxDpr={phoneTier === "mid" ? 1 : 2} onSlow={() => setSlow(true)} />
      </SceneErrorBoundary>
    );
  }
  if (tier === "probe") return <HeroSceneSkeleton />;
  const webgl = (
    <SceneErrorBoundary fallback={<SceneFallback />}>
      <HeroScene />
    </SceneErrorBoundary>
  );
  if (tier === "gpu") return (
    // WebGPU 版自己壞掉（shader 編譯失敗之類）就改顯示 WebGL 版
    <SceneErrorBoundary fallback={webgl}>
      <HeroSceneGPU onFallback={fallback} noFallback={forced} />
    </SceneErrorBoundary>
  );
  return webgl;
}
