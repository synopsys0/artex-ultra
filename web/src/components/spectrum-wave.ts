// The two layers use the same clock so every crest and highlight meets at the loop boundary.
const TAU = 2 * Math.PI;
const PERIOD = 12_000;
const INTERVAL = 1000 / 30;

function peak(x: number, center: number, radius: number) {
  return Math.exp(-(((x - center) / radius) ** 2));
}

function ribbon(x: number, strand: number, front: boolean, phase: number) {
  // Vary the position of the crests separately from the smaller travelling ripples.
  const sweep = Math.sin(phase);
  const swell = Math.sin(phase * 2);
  if (front) {
    return (
      0.73 +
      0.11 * strand -
      (0.34 + 0.065 * swell) * peak(x, 0.35 + 0.06 * strand + 0.068 * sweep, 0.145) +
      0.04 * Math.sin(13 * x + strand * 3 - phase * 2) -
      (0.6 - 0.31 * strand - 0.04 * sweep) *
        peak(x, 0.83 - 0.165 * strand - 0.047 * swell + 0.026 * strand * sweep, 0.12 + 0.063 * strand) -
      (0.49 + 0.07 * swell) * strand * peak(x, 1.03, 0.2)
    );
  }
  return (
    0.69 +
    0.11 * strand -
    (0.21 - 0.05 * sweep) * peak(x, 0.27 + strand * 0.23 - 0.047 * swell, 0.17) -
    (0.38 + 0.07 * swell) * peak(x, 0.63 + 0.25 * strand + 0.085 * sweep, 0.125 + 0.05 * strand) +
    0.09 * Math.sin(12 * x - 3 * strand - phase * 3) -
    0.21 * peak(x, 1.01, 0.12)
  );
}

// Keep the grid and diffuse glow on a separate surface. Only the strands and sparks change per frame.
function backdrop(canvas: HTMLCanvasElement, dark: boolean, scale: number) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const base = document.createElement("canvas");
  base.width = canvas.width;
  base.height = canvas.height;
  const ctx = base.getContext("2d");
  if (!ctx) return base;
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

  return base;
}

function createPainter(canvas: HTMLCanvasElement, dark: boolean) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height) return null;
  const scale = Math.min(2, window.devicePixelRatio || 1, 2400 / width, 1280 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const base = backdrop(canvas, dark, scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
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
  const steps = Math.max(64, Math.min(180, Math.ceil(width / 4)));
  // Seed once so sparks stay attached to their strands through resizes and pauses.
  let seed = 3187;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sparks = Array.from({ length: Math.min(385, width) }, (_, i) => ({
    x: random(),
    strand: random(),
    front: i % 2 === 0,
    offset: (random() - 0.5) * random() * 0.55,
    alpha: 0.16 + random() * 0.82,
    radius: 0.25 + random() * 0.92,
  }));

  return (elapsed: number) => {
    const phase = TAU * (elapsed / PERIOD);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(base, 0, 0, base.width / scale, base.height / scale);
    ctx.globalCompositeOperation = dark ? "lighter" : "source-over";

    for (const front of [false, true]) {
      ctx.strokeStyle = front ? warm : cool;
      for (const soft of [true, false]) {
        const count = soft ? 18 : 42;
        ctx.lineWidth = soft ? 6.4 : 0.7;
        for (let i = 0; i < count; i++) {
          const strand = i / (count - 1);
          ctx.beginPath();
          for (let j = 0; j <= steps; j++) {
            const x = j / steps;
            ctx.lineTo(x * width, ribbon(x, strand, front, phase) * height);
          }
          ctx.globalAlpha = (soft ? 0.055 : 0.2 + 0.2 * Math.cos(strand * 4.3) ** 2) * (dark ? 1 : 1.1);
          ctx.stroke();
        }
      }
    }

    for (const spark of sparks) {
      const x = spark.x + 0.025 * Math.sin(phase + spark.strand * TAU);
      const y = ribbon(x, spark.strand, spark.front, phase) + spark.offset;
      ctx.fillStyle = spark.front ? cool : warm;
      ctx.globalAlpha = spark.alpha * (0.85 + 0.15 * Math.cos(phase * 2 + spark.x * TAU));
      ctx.beginPath();
      ctx.arc(x * width, y * height, spark.radius, 0, TAU);
      ctx.fill();
    }
  };
}

/** The canvas owns its clock. No animation frame updates React state. */
export function mountSpectrumWave(canvas: HTMLCanvasElement, dark: boolean, reduced: boolean) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paint: ReturnType<typeof createPainter> = null;
  let visible = false;
  let frame: number | null = null;
  let elapsed = 0;
  let lastTime: number | null = null;
  let nextDraw = 0;

  function tick(now: number) {
    if (now >= nextDraw) {
      if (lastTime !== null) elapsed = (elapsed + now - lastTime) % PERIOD;
      lastTime = now;
      nextDraw = now + INTERVAL - ((now - nextDraw) % INTERVAL);
      paint?.(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }

  function update() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
    if (!paint || !visible || document.hidden) return;
    if (reduced || motion.matches) {
      paint(0);
      return;
    }
    nextDraw = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const size = new ResizeObserver(() => {
    paint = createPainter(canvas, dark);
    update();
  });
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  size.observe(canvas);
  viewport.observe(canvas);
  motion.addEventListener("change", update);
  document.addEventListener("visibilitychange", update);

  return () => {
    if (frame !== null) cancelAnimationFrame(frame);
    size.disconnect();
    viewport.disconnect();
    motion.removeEventListener("change", update);
    document.removeEventListener("visibilitychange", update);
  };
}
