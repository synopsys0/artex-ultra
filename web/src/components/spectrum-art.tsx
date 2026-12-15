"use client";

import { useEffect, useRef } from "react";

import Image from "next/image";

import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { mountSpectrumWave } from "./spectrum-wave";

import "@/styles/spectrum-auth.css";

export function SpectrumArt({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dark = usePreferencesStore((state) => state.resolvedThemeMode === "dark");
  const reduced = usePreferencesStore((state) => state.spectrumMotion === "reduced");
  const enabled = usePreferencesStore((state) => state.themePreset === "spectrum" && state.spectrumWave === "on");

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !enabled) return;
    return mountSpectrumWave(canvas, dark, reduced);
  }, [dark, enabled, reduced]);

  return <canvas inert className={`spectrum-art ${className}`} ref={ref} />;
}

export function AuthBrand() {
  return (
    <div className="spectrum-brand-panel">
      <h1 className="spectrum-auth-wordmark" aria-label="ARTEX ULTRA ZERODAY edition">
        <Image unoptimized src="/spectrum-icon.png" width={64} height={64} alt="" />
        <span>
          ARTEX ULTRA <small>ZERODAY edition</small>
        </span>
      </h1>
      <SpectrumArt className="spectrum-brand-wave" />
    </div>
  );
}
