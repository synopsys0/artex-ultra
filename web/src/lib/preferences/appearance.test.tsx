import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LayoutControls } from "@/app/(main)/_components/sidebar/layout-controls";
import { deleteClientCookie, getClientCookie } from "@/lib/cookie.client";
import { PreferencesStoreProvider } from "@/stores/preferences/preferences-provider";

import messages from "../../../messages/en.json";
import { PREFERENCE_DEFAULTS, type PreferenceValueMap } from "./preferences-config";
import { THEME_PRESET_VALUES } from "./theme";

vi.mock("@/lib/fonts/registry", () => ({
  fontRegistry: { geist: {} },
  fontOptions: [{ key: "geist", label: "Geist" }],
}));
vi.mock("@/components/spectrum-art", () => ({ SpectrumArt: () => null }));

function openAppearance(systemReduced = false, saved: Partial<PreferenceValueMap> = {}) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduced-motion") && systemReduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  const root = document.documentElement;
  root.classList.toggle("dark", saved.theme_mode !== "light");
  for (const [key, value] of Object.entries({ ...PREFERENCE_DEFAULTS, ...saved })) {
    root.setAttribute(`data-${key.replaceAll("_", "-")}`, value);
  }
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <PreferencesStoreProvider
        themeMode="dark"
        themePreset="spectrum"
        font="geist"
        contentLayout="full-width"
        navbarStyle="sticky"
      >
        <LayoutControls />
      </PreferencesStoreProvider>
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Appearance" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  const root = document.documentElement;
  root.classList.remove("dark", "disable-transitions");
  root.style.removeProperty("color-scheme");
  for (const key of Object.keys(PREFERENCE_DEFAULTS)) {
    deleteClientCookie(key);
    root.removeAttribute(`data-${key.replaceAll("_", "-")}`);
  }
});

describe("Appearance", () => {
  it("persists presentation options and restores the complete initial profile", () => {
    openAppearance();
    expect(screen.getByRole("dialog", { name: "Appearance" })).toBeTruthy();
    fireEvent.click(screen.getByText("Compact"));
    fireEvent.click(screen.getByRole("switch", { name: "Reduce motion" }));
    fireEvent.click(screen.getByRole("switch", { name: "Color wave" }));
    expect(getClientCookie("spectrum_density")).toBe("compact");
    expect(getClientCookie("spectrum_motion")).toBe("reduced");
    expect(getClientCookie("spectrum_wave")).toBe("off");
    fireEvent.click(screen.getByText("Use classic appearance"));
    expect(getClientCookie("theme_preset")).toBe("default");
    expect(getClientCookie("theme_mode")).toBe("light");
    expect(getClientCookie("sidebar_variant")).toBe("floating");
    fireEvent.click(screen.getByText("Restore defaults"));
    for (const [key, value] of Object.entries(PREFERENCE_DEFAULTS)) {
      expect(getClientCookie(key)).toBe(value);
      expect(document.documentElement.getAttribute(`data-${key.replaceAll("_", "-")}`)).toBe(value);
    }
  });

  it("respects the device motion setting without overwriting the user's choice", () => {
    openAppearance(true);
    const toggle = screen.getByRole("switch", { name: "Reduce motion" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(toggle.hasAttribute("disabled")).toBe(true);
    expect(getClientCookie("spectrum_motion")).toBeUndefined();
  });

  it("adopts a saved layout, preset and color from the initial document", () => {
    openAppearance(false, { theme_mode: "light", theme_preset: "tangerine", sidebar_variant: "inset" });
    expect(screen.getByRole("radio", { name: "Light", checked: true })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Theme preset" }).textContent).toContain("Tangerine");
    fireEvent.click(screen.getByText("Fonts and layout"));
    expect(screen.getByRole("radio", { name: "Inset", checked: true })).toBeTruthy();
    expect(getClientCookie("theme_preset")).toBeUndefined();
  });

  it("keeps existing presets and advanced controls available", () => {
    openAppearance();
    expect(THEME_PRESET_VALUES).toEqual(
      expect.arrayContaining(["default", "brutalist", "soft-pop", "tangerine", "spectrum"]),
    );
    fireEvent.click(screen.getByText("Fonts and layout"));
    for (const label of ["Page layout", "Header position", "Sidebar style", "Collapsed sidebar"]) {
      expect(screen.getByRole("radiogroup", { name: label })).toBeTruthy();
    }
    expect(screen.getByRole("combobox", { name: "Font" })).toBeTruthy();
  });
});
