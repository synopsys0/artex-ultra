"use client";

import type { ReactNode } from "react";

import { useTranslations } from "next-intl";

import { SpectrumArt } from "@/components/spectrum-art";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

type Section = "dashboard" | "tasks" | "findings" | "chat" | "assets" | "workspace";

export function SpectrumHeading({
  section,
  children,
  fallback = null,
}: {
  section: Section;
  children?: ReactNode;
  fallback?: ReactNode;
}) {
  const labels = useTranslations("nav.item");
  const active = usePreferencesStore((s) => s.themePreset === "spectrum");

  if (!active) return fallback;

  return (
    <div className="spectrum-heading">
      <SpectrumArt className="spectrum-heading-art" />
      <div className="spectrum-heading-text">
        <h1>{labels(section)}</h1>
        {children}
      </div>
    </div>
  );
}
