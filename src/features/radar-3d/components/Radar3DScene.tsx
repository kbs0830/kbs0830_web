"use client";

import { useEffect, useMemo, useRef, type ComponentRef, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, Color, type Group, type LineSegments } from "three";
import { BUFFER_MS, VIEW_KM, altY, flightNo, inView, poseAt, trailAt, type Pt, type Shown } from "@/features/radar-3d/lib/radar-3d";
import { coastLines, glidePath, gridSegments, khhRunway, otherRunways } from "@/features/radar-3d/lib/ground";
import type { ThemeColors } from "@/features/radar-3d/lib/use-theme-colors";

// /radar/3d 的 three.js 場景（Radar3D.tsx 用 lazy() 載入：沒 WebGL、減少動態的訪客不會下載 three.js）。
// 1 單位＝1 km；原點＝小港機場；y 朝上＝高度（× 誇張倍率）。地面只有方格、海岸線、機場，**沒有接收器、沒有距離圈**。
// 每格要改的東西（飛機位置、尾跡）都在 useFrame 裡直接改 three 物件，不經 React state。

export type LiveData = { index: Map<string, Pt[]>; delayMs: number; offset: number };

type Props = {
  dataRef: RefObject<LiveData>;
  shown: Shown[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  exaggerate: number;
  colors: ThemeColors;
  autoRotate: boolean;
  onInteract: () => void;
  resetKey: number;
  active: boolean;
  narrow: boolean;
};

const CAMERA: [number, number, number] = [0, 40, 80];
const CAMERA_NARROW: [number, number, number] = [0, 70, 128]; // 手機直向畫面窄，往後拉才看得到兩端進場
const TARGET: [number, number, number] = [0, 4, 0];
const MAX_TRAIL = 240;

/** 一組 [x,y,z] 點的折線／線段 → three 物件（顏色、透明度由呼叫端決定） */
function segGeometry(points: [number, number, number][]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points.flat()), 3));
  return g;
}

export default function Radar3DScene(props: Props) {
  return (
    <div className="absolute inset-0">
      <Canvas
        dpr={[1, 2]}
        frameloop={props.active ? "always" : "never"}
        camera={{ position: props.narrow ? CAMERA_NARROW : CAMERA, fov: 42, near: 0.5, far: 2000 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onPointerMissed={() => props.onSelect(null)}
        aria-hidden
      >
        <fog attach="fog" args={[props.colors.bg, 160, 420]} />
        <Ground colors={props.colors} exaggerate={props.exaggerate} />
        {props.shown.map((s) => (
          <Plane key={s.id} s={s} dataRef={props.dataRef} exaggerate={props.exaggerate} colors={props.colors} selected={props.selected === s.id} dim={props.selected !== null && props.selected !== s.id} onSelect={props.onSelect} />
        ))}
        <Controls autoRotate={props.autoRotate} onInteract={props.onInteract} resetKey={props.resetKey} />
      </Canvas>
    </div>
  );
}

function Controls({ autoRotate, onInteract, resetKey }: { autoRotate: boolean; onInteract: () => void; resetKey: number }) {
  const ref = useRef<ComponentRef<typeof OrbitControls>>(null);
  useEffect(() => {
    if (resetKey > 0) ref.current?.reset();
  }, [resetKey]);
  return (
    <OrbitControls
      ref={ref}
      makeDefault
      target={TARGET}
      enableDamping
      dampingFactor={0.08}
      minDistance={12}
      maxDistance={330}
      maxPolarAngle={Math.PI * 0.47}
      autoRotate={autoRotate}
      autoRotateSpeed={0.35}
      onStart={onInteract}
    />
  );
}

/** 虛線要的 lineDistance（LineSegments 的算法：每段各自從上一段的終點累加） */
function dashed(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute("position") as BufferAttribute;
  const d = new Float32Array(p.count);
  for (let i = 0; i + 1 < p.count; i += 2) {
    d[i] = i === 0 ? 0 : d[i - 1];
    d[i + 1] = d[i] + Math.hypot(p.getX(i + 1) - p.getX(i), p.getY(i + 1) - p.getY(i), p.getZ(i + 1) - p.getZ(i));
  }
  g.setAttribute("lineDistance", new BufferAttribute(d, 1));
  return g;
}

/** 地面：方格、海岸線、附近機場、小港跑道＋進場中心線＋3° 下滑道、北方標記、高度尺 */
function Ground({ colors, exaggerate }: { colors: ThemeColors; exaggerate: number }) {
  const rwy = useMemo(() => khhRunway(), []);
  const grid = useMemo(() => segGeometry(gridSegments().flatMap(([a, b]) => [[a[0], 0, a[1]], [b[0], 0, b[1]]] as [number, number, number][])), []);
  const coast = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (const line of coastLines()) for (let i = 1; i < line.length; i++) pts.push([line[i - 1][0], 0.01, line[i - 1][1]], [line[i][0], 0.01, line[i][1]]);
    return segGeometry(pts);
  }, []);
  const others = useMemo(() => {
    const list = otherRunways();
    const geo = segGeometry(list.flatMap((r) => [[r.a[0], 0.02, r.a[1]], [r.b[0], 0.02, r.b[1]]] as [number, number, number][]));
    const labels = new Map<string, { iata: string; x: number; z: number }>();
    for (const r of list) if (r.iata && !labels.has(r.id)) labels.set(r.id, { iata: r.iata, x: (r.a[0] + r.b[0]) / 2, z: (r.a[1] + r.b[1]) / 2 });
    return { geo, labels: [...labels.values()] };
  }, []);
  // 進場中心線：兩端各往外 15 海里（虛線）；3° 下滑道：兩端各往外 10 海里（高度跟著誇張倍率）
  const centerline = useMemo(() => {
    const km = 15 * 1.852;
    return dashed(segGeometry([
      [rwy.a[0], 0.03, rwy.a[1]], [rwy.a[0] - rwy.dir[0] * km, 0.03, rwy.a[1] - rwy.dir[1] * km],
      [rwy.b[0], 0.03, rwy.b[1]], [rwy.b[0] + rwy.dir[0] * km, 0.03, rwy.b[1] + rwy.dir[1] * km],
    ]));
  }, [rwy]);
  const glide = useMemo(() => dashed(segGeometry([...glidePath(rwy.a, [-rwy.dir[0], -rwy.dir[1]], 10, exaggerate), ...glidePath(rwy.b, rwy.dir, 10, exaggerate)])), [rwy, exaggerate]);
  // 高度尺：方框左後角，0～40,000 ft，每 10,000 ft 一格
  const ruler = useMemo(() => {
    const x = -VIEW_KM;
    const z = -VIEW_KM;
    const pts: [number, number, number][] = [[x, 0, z], [x, altY(40_000, exaggerate), z]];
    for (let ft = 10_000; ft <= 40_000; ft += 10_000) pts.push([x, altY(ft, exaggerate), z], [x + 3, altY(ft, exaggerate), z]);
    return segGeometry(pts);
  }, [exaggerate]);
  useEffect(() => () => {
    for (const g of [grid, coast, others.geo, centerline]) g.dispose();
  }, [grid, coast, others, centerline]);
  useEffect(() => () => glide.dispose(), [glide]);
  useEffect(() => () => ruler.dispose(), [ruler]);

  const mid: [number, number] = [(rwy.a[0] + rwy.b[0]) / 2, (rwy.a[1] + rwy.b[1]) / 2];
  const label = "pointer-events-none select-none whitespace-nowrap font-mono text-xs";
  return (
    <group>
      <lineSegments geometry={grid}>
        <lineBasicMaterial color={colors.border} transparent opacity={colors.dark ? 0.9 : 1} />
      </lineSegments>
      <lineSegments geometry={coast}>
        <lineBasicMaterial color={colors.muted} transparent opacity={colors.dark ? 0.55 : 0.6} />
      </lineSegments>
      <lineSegments geometry={others.geo}>
        <lineBasicMaterial color={colors.muted} transparent opacity={0.8} />
      </lineSegments>
      <lineSegments geometry={centerline}>
        <lineDashedMaterial color={colors.muted} transparent opacity={0.7} dashSize={0.9} gapSize={0.9} />
      </lineSegments>
      <lineSegments geometry={glide}>
        <lineDashedMaterial color={colors.accent} transparent opacity={0.5} dashSize={0.5} gapSize={0.7} />
      </lineSegments>
      <lineSegments geometry={ruler}>
        <lineBasicMaterial color={colors.muted} transparent opacity={0.7} />
      </lineSegments>
      {/* 小港跑道：實際寬 60 m 在這個比例看不到，畫成 0.35 km 寬的平面 */}
      <mesh position={[mid[0], 0.04, mid[1]]} rotation={[-Math.PI / 2, 0, rwy.angle]}>
        <planeGeometry args={[rwy.len, 0.35]} />
        <meshBasicMaterial color={colors.text} />
      </mesh>
      <Html position={[rwy.a[0] - rwy.dir[0] * 1.6, 0.05, rwy.a[1] - rwy.dir[1] * 1.6]} center zIndexRange={[10, 0]}>
        <span aria-hidden className={label} style={{ color: colors.muted }}>09</span>
      </Html>
      <Html position={[rwy.b[0] + rwy.dir[0] * 1.6, 0.05, rwy.b[1] + rwy.dir[1] * 1.6]} center zIndexRange={[10, 0]}>
        <span aria-hidden className={label} style={{ color: colors.muted }}>27</span>
      </Html>
      <Html position={[mid[0], 0.05, mid[1] + 4.5]} center zIndexRange={[10, 0]}>
        <span aria-hidden className={`${label} tracking-[0.15em]`} style={{ color: colors.text }}>KHH 小港</span>
      </Html>
      {others.labels.map((l) => (
        <Html key={l.iata} position={[l.x, 0.05, l.z + 2]} center zIndexRange={[10, 0]}>
          <span aria-hidden className={label} style={{ color: colors.muted }}>{l.iata}</span>
        </Html>
      ))}
      <Html position={[0, 0.05, -VIEW_KM - 4]} center zIndexRange={[10, 0]}>
        <span aria-hidden className={label} style={{ color: colors.muted }}>N ↑</span>
      </Html>
      {[10_000, 20_000, 30_000, 40_000].map((ft) => (
        <Html key={ft} position={[-VIEW_KM + 3.5, altY(ft, exaggerate), -VIEW_KM]} zIndexRange={[10, 0]}>
          <span aria-hidden className={label} style={{ color: colors.muted }}>{(ft / 1000).toFixed(0)}k ft</span>
        </Html>
      ))}
    </group>
  );
}

// 每格重複使用的暫存物件（React Compiler 不允許改 useMemo 拿到的值，放 module 層級；HeroScene 同一招）
const tint = { key: "", bg: new Color(), accent: new Color(), tmp: new Color() };

/** 一架飛機：亮點＋光暈＋垂直落地線＋立體尾跡＋地面投影尾跡＋標籤。位置每格從 dataRef 內插 */
function Plane({ s, dataRef, exaggerate, colors, selected, dim, onSelect }: { s: Shown; dataRef: RefObject<LiveData>; exaggerate: number; colors: ThemeColors; selected: boolean; dim: boolean; onSelect: (id: string) => void }) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const trail = useRef<LineSegments>(null);
  const shadow = useRef<LineSegments>(null);
  const stem = useRef<LineSegments>(null);
  // 尾跡畫成線段（每段兩個頂點），最多 MAX_TRAIL 段；建立時配好，之後每格只改內容與 drawRange
  const geos = useMemo(() => {
    const mk = (n: number, withColor: boolean) => {
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
      if (withColor) g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3), 3));
      g.setDrawRange(0, 0);
      return g;
    };
    return { trail: mk(MAX_TRAIL * 2, true), shadow: mk(MAX_TRAIL * 2, false), stem: mk(2, false) };
  }, []);
  useEffect(() => () => {
    geos.trail.dispose();
    geos.shadow.dispose();
    geos.stem.dispose();
  }, [geos]);

  useFrame(({ camera }) => {
    const d = dataRef.current;
    const g = root.current;
    const h = head.current;
    const tl = trail.current;
    const sl = shadow.current;
    const st = stem.current;
    if (!g || !h || !tl || !sl || !st) return;
    const pts = d.index.get(s.id);
    const P = Date.now() + d.offset - d.delayMs - BUFFER_MS;
    const pose = pts ? poseAt(pts, P) : null;
    const visible = Boolean(pose && inView(pose.x, pose.z));
    g.visible = tl.visible = sl.visible = st.visible = visible;
    if (!pose || !pts || !visible) return;
    const y = altY(pose.alt, exaggerate);
    g.position.set(pose.x, y, pose.z);
    // 不管拉多遠，亮點在畫面上大小差不多
    h.scale.setScalar(camera.position.distanceTo(g.position) * (selected ? 0.009 : 0.0075));

    const sp = st.geometry.getAttribute("position") as BufferAttribute;
    sp.setXYZ(0, pose.x, 0, pose.z);
    sp.setXYZ(1, pose.x, y, pose.z);
    sp.needsUpdate = true;
    st.geometry.setDrawRange(0, 2);

    const key = colors.bg + colors.accent;
    if (tint.key !== key) {
      tint.key = key;
      tint.bg.set(colors.bg);
      tint.accent.set(colors.accent);
    }
    const tr = trailAt(pts, P, pose).slice(-(MAX_TRAIL + 1));
    const pos = tl.geometry.getAttribute("position") as BufferAttribute;
    const col = tl.geometry.getAttribute("color") as BufferAttribute;
    const sh = sl.geometry.getAttribute("position") as BufferAttribute;
    const t0 = P - 5 * 60_000;
    let n = 0;
    for (let i = 1; i < tr.length; i++) {
      for (const q of [tr[i - 1], tr[i]]) {
        pos.setXYZ(n, q.x, altY(q.alt, exaggerate), q.z);
        sh.setXYZ(n, q.x, 0.02, q.z);
        // 越舊越淡：顏色從強調色漸漸混進背景色（不靠透明度，線段接點才不會疊出深淺不一）
        const f = 0.12 + 0.88 * Math.min(1, Math.max(0, (q.t - t0) / (P - t0)));
        tint.tmp.copy(tint.bg).lerp(tint.accent, f);
        col.setXYZ(n, tint.tmp.r, tint.tmp.g, tint.tmp.b);
        n++;
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    sh.needsUpdate = true;
    tl.geometry.setDrawRange(0, n);
    sl.geometry.setDrawRange(0, n);
  });

  const arrow = s.phase === "takeoff" || s.phase === "climb" ? " ▲" : s.phase === "approach" || s.phase === "descent" ? " ▼" : "";
  const alt = s.alt === null ? "" : s.alt <= 0 ? " GND" : ` ${Math.round(s.alt / 100).toString().padStart(3, "0")}`;
  return (
    <>
      <lineSegments ref={trail} geometry={geos.trail} frustumCulled={false} visible={false}>
        <lineBasicMaterial vertexColors transparent opacity={dim ? 0.35 : 1} />
      </lineSegments>
      <lineSegments ref={shadow} geometry={geos.shadow} frustumCulled={false} visible={false}>
        <lineBasicMaterial color={colors.muted} transparent opacity={dim ? 0.12 : 0.35} />
      </lineSegments>
      <lineSegments ref={stem} geometry={geos.stem} frustumCulled={false} visible={false}>
        <lineBasicMaterial color={colors.muted} transparent opacity={dim ? 0.15 : 0.45} />
      </lineSegments>
      <group ref={root} visible={false}>
        <group ref={head}>
          <mesh>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color={colors.accent} transparent opacity={dim ? 0.45 : 1} />
          </mesh>
          <mesh scale={selected ? 2.3 : 2}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color={colors.accent} transparent opacity={selected ? 0.28 : colors.dark ? 0.2 : 0.14} depthWrite={false} />
          </mesh>
          {/* 點擊範圍比亮點大（手指點得到）；不畫出來 */}
          <mesh
            onClick={(e) => {
              e.stopPropagation();
              onSelect(s.id);
            }}
            onPointerOver={() => document.body.classList.add("cursor-pointer")}
            onPointerOut={() => document.body.classList.remove("cursor-pointer")}
          >
            <sphereGeometry args={[4, 8, 6]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
          </mesh>
        </group>
        <Html zIndexRange={[12, 0]} style={{ transform: "translate(10px, -50%)" }}>
          <span
            aria-hidden
            className={`pointer-events-none select-none whitespace-nowrap font-mono ${selected ? "text-sm" : "text-xs"}`}
            style={{ color: selected ? colors.accent : colors.text, opacity: dim ? 0.45 : 0.9, textShadow: `0 0 3px ${colors.bg}, 0 0 3px ${colors.bg}` }}
          >
            {flightNo(s)}
            {alt}
            {arrow}
          </span>
        </Html>
      </group>
    </>
  );
}
