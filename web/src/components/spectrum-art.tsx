"use client";

import { useEffect, useRef } from "react";

import Image from "next/image";

import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import "@/styles/spectrum-auth.css";

// Both ribbons use normalized coordinates so they fit a banner or a full-height brand panel.
function peak(x: number, center: number, radius: number) {
  return Math.exp(-(((x - center) / radius) ** 2));
}

function ribbon(x: number, strand: number, front: boolean) {
  if (front) {
    return (
      0.73 +
      0.11 * strand -
      0.34 * peak(x, 0.35 + 0.06 * strand, 0.145) +
      0.04 * Math.sin(13 * x + strand * 3) -
      (0.6 - 0.31 * strand) * peak(x, 0.83 - 0.165 * strand, 0.12 + 0.063 * strand) -
      0.49 * strand * peak(x, 1.03, 0.2)
    );
  }
  return (
    0.69 +
    0.11 * strand -
    0.21 * peak(x, 0.27 + strand * 0.23, 0.17) -
    0.38 * peak(x, 0.63 + 0.25 * strand, 0.125 + 0.05 * strand) +
    0.09 * Math.sin(12 * x - 3 * strand) -
    0.21 * peak(x, 1.01, 0.12)
  );
}

function paint(canvas: HTMLCanvasElement, dark: boolean) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const scale = Math.min(2, window.devicePixelRatio || 1, 2400 / width, 1280 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);

  const glow = (x: number, y: number, rx: number, ry: number, color: string, alpha: number) => {
    ctx.save();
    ctx.translate(x * width, y * height);
    ctx.scale(rx * width, ry * height);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, `${color}00`);
    ctx.fillStyle = gradient;
    ctx.globalAlpha = alpha * (dark ? 1 : 0.55);
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  glow(0.53, 0.5, 0.53, 0.54, "#3411ca", 0.38);
  glow(0.33, 0.62, 0.26, 0.39, "#005dff", 0.36);
  glow(0.8, 0.45, 0.26, 0.52, "#c000ff", 0.27);
  glow(0.87, 0.29, 0.16, 0.27, "#fe1048", 0.23);

  ctx.fillStyle = dark ? "#c5c5ff" : "#343759";
  for (let y = 10; y < height; y += 14) {
    ctx.globalAlpha = 0.13 * Math.sin((Math.PI * y) / height);
    for (let x = 6; x < width; x += 14) ctx.fillRect(x, y, 1, 1);
  }

  const gradient = (stops: [number, string][]) => {
    const result = ctx.createLinearGradient(0, 0, width, 0);
    for (const [at, color] of stops) result.addColorStop(at, color);
    return result;
  };
  const warm = gradient([
    [0, "#04e8ff"],
    [0.26, "#00c8ff"],
    [0.45, "#3157ff"],
    [0.6, "#8b1cff"],
    [0.74, "#ec0af6"],
    [0.855, "#ff1744"],
    [0.94, "#ff0088"],
    [1, "#950bff"],
  ]);
  const cool = gradient([
    [0, "#0379fe"],
    [0.27, "#007bff"],
    [0.4, "#2e51ff"],
    [0.61, "#a219ff"],
    [0.79, "#9100fe"],
    [1, "#e40eff"],
  ]);
  ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
  const steps = Math.max(64, Math.min(180, Math.ceil(width / 4)));
  for (const front of [false, true]) {
    ctx.strokeStyle = front ? warm : cool;
    // A soft underpainting keeps the fine strands visible without a costly blur filter.
    for (const soft of [true, false]) {
      const count = soft ? 18 : 42;
      for (let i = 0; i < count; i++) {
        const strand = i / (count - 1);
        ctx.beginPath();
        for (let j = 0; j <= steps; j++) {
          const x = j / steps;
          ctx.lineTo(x * width, ribbon(x, strand, front) * height);
        }
        ctx.globalAlpha = (soft ? 0.055 : 0.2 + 0.2 * Math.cos(strand * 4.3) ** 2) * (dark ? 1 : 1.1);
        ctx.lineWidth = soft ? 6.4 : 0.7;
        ctx.stroke();
      }
    }
  }
  // Repeatable highlights stay in place when the window is resized.
  let seed = 3187;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < Math.min(385, width); i++) {
    const x = random();
    const y = ribbon(x, random(), i % 2 === 0) + (random() - 0.5) * random() * 0.55;
    ctx.fillStyle = i % 2 ? warm : cool;
    ctx.globalAlpha = 0.16 + random() * 0.82;
    ctx.beginPath();
    ctx.arc(x * width, y * height, 0.25 + random() * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function SpectrumArt({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dark = usePreferencesStore((state) => state.resolvedThemeMode === "dark");

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // Let CSS composite the entrance. Only redraw the artwork after resize or theme changes.
    let timer: number | undefined;
    let firstDraw = true;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      if (firstDraw) {
        firstDraw = false;
        paint(canvas, dark);
        return;
      }
      timer = window.setTimeout(() => paint(canvas, dark), 100);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [dark]);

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
