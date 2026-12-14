"use client";

import { useSyncExternalStore } from "react";

import Image from "next/image";

import { ChevronDown, type LucideIcon, Monitor, Moon, Palette, Rows2, Rows3, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { SpectrumArt } from "@/components/spectrum-art";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type FontKey, fontOptions } from "@/lib/fonts/registry";
import { PREFERENCE_DEFAULTS, type PreferenceKey, type PreferenceValueMap } from "@/lib/preferences/preferences-config";
import { persistPreference } from "@/lib/preferences/preferences-storage";
import { THEME_PRESET_OPTIONS, type ThemePreset } from "@/lib/preferences/theme";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import "@/styles/spectrum-appearance.css";

const motionQuery = "(prefers-reduced-motion: reduce)";

function watchMotion(update: () => void) {
  const media = window.matchMedia?.(motionQuery);
  media?.addEventListener("change", update);
  return () => media?.removeEventListener("change", update);
}

function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string, LucideIcon?][];
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid gap-2">
      <span className="font-medium text-sm">{label}</span>
      <ToggleGroup
        type="single"
        aria-label={label}
        className="appearance-segments"
        value={value}
        spacing={1}
        onValueChange={(choice) => {
          const option = options.find(([key]) => key === choice);
          if (option) onChange(option[0]);
        }}
      >
        {options.map(([key, text, Icon]) => (
          <ToggleGroupItem key={key} value={key}>
            {Icon && <Icon aria-hidden="true" />}
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

function AppearancePanel() {
  const t = useTranslations("appearance");
  const prefs = usePreferencesStore((state) => state);
  const systemReduced = useSyncExternalStore(
    watchMotion,
    () => window.matchMedia?.(motionQuery).matches ?? false,
    () => false,
  );
  const spectrum = prefs.themePreset === "spectrum";
  const change =
    <K extends PreferenceKey>(key: K, setter: (value: PreferenceValueMap[K]) => void) =>
    (value: PreferenceValueMap[K]) => {
      // The provider also resolves light/dark mode when the system preference changes.
      if (key !== "theme_mode") document.documentElement.setAttribute(`data-${key.replaceAll("_", "-")}`, value);
      setter(value);
      void persistPreference(key, value);
    };
  const preset = change("theme_preset", prefs.setThemePreset);
  const mode = change("theme_mode", prefs.setThemeMode);
  const font = change("font", prefs.setFont);
  const density = change("spectrum_density", prefs.setSpectrumDensity);
  const motion = change("spectrum_motion", prefs.setSpectrumMotion);
  const wave = change("spectrum_wave", prefs.setSpectrumWave);
  const layout = change("content_layout", prefs.setContentLayout);
  const navbar = change("navbar_style", prefs.setNavbarStyle);
  const sidebar = change("sidebar_variant", prefs.setSidebarVariant);
  const collapse = change("sidebar_collapsible", prefs.setSidebarCollapsible);

  function restore() {
    preset(PREFERENCE_DEFAULTS.theme_preset);
    mode(PREFERENCE_DEFAULTS.theme_mode);
    font(PREFERENCE_DEFAULTS.font);
    density(PREFERENCE_DEFAULTS.spectrum_density);
    motion(PREFERENCE_DEFAULTS.spectrum_motion);
    wave(PREFERENCE_DEFAULTS.spectrum_wave);
    layout(PREFERENCE_DEFAULTS.content_layout);
    navbar(PREFERENCE_DEFAULTS.navbar_style);
    sidebar(PREFERENCE_DEFAULTS.sidebar_variant);
    collapse(PREFERENCE_DEFAULTS.sidebar_collapsible);
  }

  function classic() {
    preset("default");
    mode("light");
    sidebar("floating");
  }

  return (
    <>
      <SheetHeader className="shrink-0 px-5 pt-5 pr-12 pb-4">
        <SheetTitle className="font-semibold text-lg tracking-tight">{t("title")}</SheetTitle>
        <SheetDescription className="sr-only">{t("description")}</SheetDescription>
      </SheetHeader>
      <div className="appearance-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
        <div className="appearance-preview">
          {spectrum && prefs.spectrumWave === "on" && <SpectrumArt className="appearance-art" />}
          <Image src="/spectrum-icon.png" alt="" width={44} height={44} unoptimized />
          <Select value={prefs.themePreset} onValueChange={(value) => preset(value as ThemePreset)}>
            <SelectTrigger aria-label={t("preset")} className="appearance-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {THEME_PRESET_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: option.primary[prefs.resolvedThemeMode] }}
                  />
                  {option.value === "default" ? t("defaultPreset") : option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="appearance-block">
          <Segments
            label={t("mode")}
            options={[
              ["light", t("light"), Sun],
              ["dark", t("dark"), Moon],
              ["system", t("system"), Monitor],
            ]}
            value={prefs.themeMode}
            onChange={mode}
          />
        </div>
        {spectrum && (
          <div className="appearance-block">
            <Segments
              label={t("density")}
              options={[
                ["comfortable", t("comfortable"), Rows2],
                ["compact", t("compact"), Rows3],
              ]}
              value={prefs.spectrumDensity}
              onChange={density}
            />
          </div>
        )}
        <div className="appearance-block flex items-center justify-between gap-4">
          <div>
            <div className="font-medium">{t("motion")}</div>
            <p className="mt-1 text-muted-foreground text-xs">{systemReduced ? t("systemMotion") : t("motionHelp")}</p>
          </div>
          <Switch
            aria-label={t("motion")}
            disabled={systemReduced}
            checked={systemReduced || prefs.spectrumMotion === "reduced"}
            onCheckedChange={(checked) => motion(checked ? "reduced" : "auto")}
          />
        </div>
        {spectrum && (
          <div className="appearance-block flex items-center justify-between gap-4">
            <div>
              <div className="font-medium">{t("wave")}</div>
              <p className="mt-1 text-muted-foreground text-xs">{t("waveHelp")}</p>
            </div>
            <Switch
              aria-label={t("wave")}
              checked={prefs.spectrumWave === "on"}
              onCheckedChange={(checked) => wave(checked ? "on" : "off")}
            />
          </div>
        )}
        <details className="appearance-advanced group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-4 font-medium">
            {t("advanced")}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="grid gap-5 pb-5">
            <div className="grid gap-2">
              <span className="font-medium">{t("font")}</span>
              <Select value={prefs.font} onValueChange={(value) => font(value as FontKey)}>
                <SelectTrigger aria-label={t("font")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {fontOptions.map((item) => (
                    <SelectItem key={item.key} value={item.key}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-muted-foreground text-xs">{t("fontHelp")}</p>
            </div>
            <Segments
              label={t("layout")}
              value={prefs.contentLayout}
              options={[
                ["centered", t("centered")],
                ["full-width", t("fullWidth")],
              ]}
              onChange={layout}
            />
            <Segments
              label={t("navbar")}
              value={prefs.navbarStyle}
              options={[
                ["sticky", t("sticky")],
                ["scroll", t("scroll")],
              ]}
              onChange={navbar}
            />
            <Segments
              label={t("sidebar")}
              value={prefs.sidebarVariant}
              options={[
                ["inset", t("inset")],
                ["sidebar", t("docked")],
                ["floating", t("floating")],
              ]}
              onChange={sidebar}
            />
            <Segments
              label={t("collapse")}
              value={prefs.sidebarCollapsible}
              options={[
                ["icon", t("icon")],
                ["offcanvas", t("offcanvas")],
              ]}
              onChange={collapse}
            />
          </div>
        </details>
        <Button type="button" className="mb-3 w-full" variant="outline" onClick={classic}>
          {t("classic")}
        </Button>
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t px-5 py-4">
        <Button type="button" variant="outline" onClick={restore}>
          {t("restore")}
        </Button>
        <SheetClose asChild>
          <Button type="button">{t("done")}</Button>
        </SheetClose>
      </div>
    </>
  );
}

export function LayoutControls({ sidebar = false }: { sidebar?: boolean }) {
  const t = useTranslations("appearance");
  return (
    <Sheet>
      <SheetTrigger asChild>
        {sidebar ? (
          <SidebarMenuButton aria-label={t("title")} tooltip={t("title")}>
            <Palette aria-hidden="true" />
            <span>{t("title")}</span>
          </SidebarMenuButton>
        ) : (
          <Button size="icon" variant="ghost" aria-label={t("title")} title={t("title")}>
            <Palette aria-hidden="true" />
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="appearance-panel">
        <AppearancePanel />
      </SheetContent>
    </Sheet>
  );
}
