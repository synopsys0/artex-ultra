import { afterEach, describe, expect, it, vi } from "vitest";

import { mountSpectrumWave } from "./spectrum-wave";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mountWave({ reduced = false, systemReduced = false } = {}) {
  vi.useFakeTimers();
  const media = Object.assign(new EventTarget(), { matches: systemReduced });
  vi.stubGlobal("matchMedia", () => media);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");

  const canvas = document.createElement("canvas");
  const width = vi.spyOn(canvas, "clientWidth", "get").mockReturnValue(320);
  vi.spyOn(canvas, "clientHeight", "get").mockReturnValue(100);
  let draws = 0;
  const draw = () => draws++;
  const noop = () => undefined;
  const gradient = () => ({ addColorStop: noop });
  // Count paints to the visible canvas, ignoring any cached background layers.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    return {
      canvas: this,
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      save: noop,
      restore: noop,
      scale: noop,
      translate: noop,
      setTransform: noop,
      clearRect: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      fillRect: noop,
      fill: noop,
      drawImage: this === canvas ? draw : noop,
      stroke: this === canvas ? draw : noop,
    } as unknown as CanvasRenderingContext2D;
  });

  let resize: () => void = noop;
  let intersect: (visible: boolean) => void = noop;
  const disconnectResize = vi.fn();
  const disconnectIntersection = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: (entries: Partial<ResizeObserverEntry>[]) => void) {
        resize = () =>
          callback([{ target: canvas, contentRect: new DOMRect(0, 0, canvas.clientWidth, canvas.clientHeight) }]);
      }
      observe = noop;
      disconnect = disconnectResize;
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        intersect = (visible) =>
          callback([{ target: canvas, isIntersecting: visible, intersectionRatio: Number(visible) }]);
      }
      observe = noop;
      disconnect = disconnectIntersection;
    },
  );

  const stop = mountSpectrumWave(canvas, true, reduced);
  resize();
  intersect(true);
  vi.advanceTimersByTime(250);
  const initiallyPainted = draws > 0;

  return {
    initiallyPainted,
    stop,
    disconnectResize,
    disconnectIntersection,
    intersect,
    setWidth(value: number) {
      width.mockReturnValue(value);
      resize();
    },
    setHidden(value: boolean) {
      hidden.mockReturnValue(value);
      visibility.mockReturnValue(value ? "hidden" : "visible");
      document.dispatchEvent(new Event("visibilitychange"));
    },
    setReduced(value: boolean) {
      media.matches = value;
      media.dispatchEvent(Object.assign(new Event("change"), { matches: value }));
    },
    expectAnimating(active: boolean) {
      vi.advanceTimersByTime(150);
      const before = draws;
      vi.advanceTimersByTime(200);
      expect(draws > before).toBe(active);
      if (!active) expect(vi.getTimerCount()).toBe(0);
    },
  };
}

describe("Spectrum wave", () => {
  it("renders a still frame when reduced motion is requested in the app", () => {
    const wave = mountWave({ reduced: true });
    expect(wave.initiallyPainted).toBe(true);
    wave.expectAnimating(false);
    wave.setReduced(true);
    wave.setReduced(false);
    wave.expectAnimating(false);
    wave.stop();
  });

  it("responds to changes in the system motion preference", () => {
    const wave = mountWave({ systemReduced: true });
    expect(wave.initiallyPainted).toBe(true);
    wave.expectAnimating(false);
    wave.setReduced(false);
    wave.expectAnimating(true);
    wave.setReduced(true);
    wave.expectAnimating(false);
    wave.stop();
  });

  it("pauses offscreen, when collapsed or when the document is hidden, and resumes only when visible", () => {
    const wave = mountWave();
    wave.expectAnimating(true);
    wave.intersect(false);
    wave.expectAnimating(false);
    wave.setHidden(true);
    wave.intersect(true);
    wave.expectAnimating(false);
    wave.setHidden(false);
    wave.expectAnimating(true);
    wave.setWidth(0);
    wave.expectAnimating(false);
    wave.setWidth(320);
    wave.expectAnimating(true);
    wave.stop();
  });

  it("releases observers and cannot restart after unmount", () => {
    const wave = mountWave();
    wave.stop();
    expect(wave.disconnectResize).toHaveBeenCalled();
    expect(wave.disconnectIntersection).toHaveBeenCalled();
    wave.setHidden(true);
    wave.setHidden(false);
    wave.setReduced(true);
    wave.setReduced(false);
    wave.expectAnimating(false);
  });
});
