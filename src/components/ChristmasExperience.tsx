"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { THEMES, ORNAMENT_TYPES, DEFAULT_ORNAMENTS, type ThemeConfig, type OrnamentSettings } from "@/scene/theme/ThemeConfig";
import { ChristmasSceneManager } from "@/scene/ChristmasSceneManager";

const emptySubscribe = () => () => {};
const THEME_NAMES: Record<string, string> = { "Original Aurora": "原始极光", "Classic Christmas": "经典圣诞", "Ice Crystal": "冰晶之境", "Violet Dream": "紫色梦境", "Rose Gold": "玫瑰金" };
const ORNAMENT_NAMES = ["圣诞球", "铃铛", "雪花", "拐杖糖", "星星", "蝴蝶结", "冰晶吊坠"];

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export default function ChristmasExperience() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<ChristmasSceneManager | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);

  const webglSupported = useSyncExternalStore(
    emptySubscribe,
    isWebGLAvailable,
    () => true
  );
  const [canReplay, setCanReplay] = useState(false);
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeConfig>(THEMES["Original Aurora"]);
  const [ornaments, setOrnaments] = useState<OrnamentSettings>(DEFAULT_ORNAMENTS);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => { try { const saved = localStorage.getItem("aurora-studio-v2"); if (saved) { const data = JSON.parse(saved); if (data.theme && data.ornaments) { setTheme({ ...THEMES["Original Aurora"], ...data.theme }); setOrnaments({ ...DEFAULT_ORNAMENTS, ...data.ornaments }); } } } catch { /* Ignore invalid saved settings. */ } setLoaded(true); }, 0); return () => window.clearTimeout(timer); }, []);
  useEffect(() => { if (loaded) managerRef.current?.setTheme(theme); }, [theme, loaded]);
  useEffect(() => { if (loaded) managerRef.current?.setOrnaments(ornaments); }, [ornaments, loaded]);
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      try { localStorage.setItem("aurora-studio-v2", JSON.stringify({ theme, ornaments })); } catch { /* Storage may be unavailable. */ }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [theme, ornaments, loaded]);
  const color = (key: keyof ThemeConfig, value: string) => setTheme(prev => ({ ...prev, [key]: value }));
  const numeric = (key: keyof ThemeConfig, value: number) => setTheme(prev => ({ ...prev, [key]: value }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !webglSupported) return;

    const manager = new ChristmasSceneManager(container, {
      onTitleProgress: (progress) => {
        const el = titleRef.current;
        if (!el) return;
        el.style.opacity = String(progress);
        el.style.transform = `translateY(${(1 - progress) * 14}px)`;
      },
      onTimelineComplete: () => {
        setCanReplay(true);
      },
    });

    managerRef.current = manager;
    manager.setTheme(theme); manager.setOrnaments(ornaments);

    // Allow subtle replay button to appear once intro is underway
    const timer = window.setTimeout(() => setCanReplay(true), 6000);

    return () => {
      window.clearTimeout(timer);
      manager.dispose();
      managerRef.current = null;
    };
  // Settings are updated separately without rebuilding the scene.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglSupported]);

  const handleReplay = useCallback(() => {
    if (!managerRef.current) return;
    if (titleRef.current) {
      titleRef.current.style.opacity = "0";
      titleRef.current.style.transform = "translateY(14px)";
    }
    managerRef.current.replay();
  }, []);

  if (!webglSupported) {
    return (
      <main className="relative flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,#0f2a4a_0%,#050d1e_55%,#020611_100%)] text-slate-100 select-none">
        <div className="pointer-events-none absolute inset-0 opacity-40 bg-[radial-gradient(circle_at_75%_20%,rgba(24,224,158,0.22),transparent_45%),radial-gradient(circle_at_25%_25%,rgba(124,58,237,0.22),transparent_45%)]" />
        <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center">
          <div className="text-5xl text-slate-200/90 drop-shadow-[0_0_24px_rgba(219,234,254,0.65)]">
            ✦
          </div>
          <h1 className="merry-title text-4xl sm:text-6xl">圣诞快乐</h1>
          <p className="max-w-md text-xs tracking-wide text-slate-400">
            当前浏览器不支持 WebGL，无法显示实时三维场景。
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#020611] select-none">
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        aria-label="可交互的极光粒子圣诞树"
      />

      <button className="customize-toggle" type="button" aria-expanded={open} aria-controls="studio-panel" onClick={() => setOpen(!open)}>{open ? "关闭" : "自定义"} <span>{open ? "×" : "+"}</span></button>
      {open && <aside id="studio-panel" className="studio-panel" aria-label="自定义场景">
        <div className="studio-heading"><div><p>打造你的圣诞场景</p><h2>自定义</h2></div><button type="button" onClick={() => { setTheme(THEMES["Original Aurora"]); setOrnaments(DEFAULT_ORNAMENTS); }}>恢复默认</button></div>
        <section><h3>预设主题</h3><div className="preset-list">{Object.entries(THEMES).map(([name, preset]) => <button key={name} type="button" onClick={() => setTheme({ ...preset, ornamentColors: [...preset.ornamentColors] })}><span style={{ background: `linear-gradient(135deg, ${preset.auroraPrimary}, ${preset.auroraSecondary})` }} />{THEME_NAMES[name] ?? name}</button>)}</div></section>
        <section><h3>颜色设置</h3><div className="studio-colors">{([ ["极光主色", "auroraPrimary"], ["极光辅助色", "auroraSecondary"], ["树体颜色", "treePrimary"], ["光带颜色", "ribbonColor"], ["星星颜色", "starColor"], ["地面反射色", "groundReflectionColor"] ] as [string, keyof ThemeConfig][]).map(([label,key]) => <label key={key}>{label}<input type="color" value={theme[key] as string} onChange={e => color(key,e.target.value)} /></label>)}{theme.ornamentColors.map((shade, i) => <label key={i}>挂件颜色 {i + 1}<input type="color" value={shade} onChange={e => setTheme(prev => ({ ...prev, ornamentColors: prev.ornamentColors.map((v,j) => i === j ? e.target.value : v) }))} /></label>)}</div></section>
        <section><h3>挂件设置</h3><p className="studio-hint">挂件较大时，为避免重叠会自动减少数量。</p><div className="ornament-toggles">{ORNAMENT_TYPES.map((name,i) => <label key={name}><input type="checkbox" checked={ornaments.enabled[i]} onChange={e => setOrnaments(prev => ({...prev, enabled: prev.enabled.map((v,j) => i === j ? e.target.checked : v)}))} />{ORNAMENT_NAMES[i]}</label>)}</div>{([ ["数量", "count", 0, 88, 1], ["大小", "size", .5, 1.5, .05], ["密度", "density", .25, 1, .05] ] as const).map(([label,key,min,max,step]) => <label className="range-row" key={key}><span>{label}</span><input type="range" min={min} max={max} step={step} value={ornaments[key]} onChange={e => setOrnaments(prev => ({...prev,[key]: Number(e.target.value)}))} /></label>)}</section>
        <section><h3>灯光设置</h3>{([ ["泛光强度", "bloomStrength", 0, 1.5], ["粒子亮度", "glowIntensity", .2, 2], ["极光强度", "auroraIntensity", 0, 2], ["星星光晕", "starHalo", 0, 2], ["地面反射强度", "reflectionStrength", 0, 1.5] ] as [string,keyof ThemeConfig,number,number][]).map(([label,key,min,max]) => <label className="range-row" key={key}><span>{label}</span><input type="range" min={min} max={max} step="0.05" value={theme[key] as number} onChange={e => numeric(key, Number(e.target.value))} /></label>)}</section>
      </aside>}

      {/* Bottom Merry Christmas typography (revealed at 15-20s via GSAP) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[6.5%] sm:bottom-[5.5%] z-10 flex justify-center px-4">
        <h1
          ref={titleRef}
          style={{ opacity: 0, transform: "translateY(14px)" }}
          className="merry-title text-center text-4xl sm:text-5xl md:text-6xl lg:text-[4.25rem] leading-none will-change-[opacity,transform]"
        >
          圣诞快乐
        </h1>
      </div>

      {/* Subtle Replay button */}
      <button
        type="button"
        onClick={handleReplay}
        aria-label="重新播放圣诞树动画"
        className={`fixed right-5 bottom-5 z-20 rounded-full border border-slate-200/15 bg-slate-950/35 px-3.5 py-1.5 text-[11px] font-light tracking-[0.18em] text-slate-200/75 uppercase backdrop-blur-md transition-all duration-500 hover:border-slate-200/35 hover:bg-slate-900/55 hover:text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-slate-300/60 ${
          canReplay
            ? "opacity-100 translate-y-0"
            : "pointer-events-none opacity-0 translate-y-2"
        }`}
      >
        重新播放
      </button>
    </main>
  );
}
