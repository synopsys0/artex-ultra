"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useCurrentUser } from "@/hooks/use-current-user";
import type { CurrentUser } from "@/lib/auth";
import {
  defaultLayout,
  layoutSections,
  normalizeLayout,
  type SidebarLayout,
  togglePin,
} from "@/navigation/sidebar/custom-layout";
import { type NavigationSection, visibleNavigation } from "@/navigation/sidebar/navigation";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

interface SidebarPreferences {
  user: CurrentUser;
  base: NavigationSection[];
  layout: SidebarLayout;
  sections: NavigationSection[];
  ready: boolean;
  save: (layout: SidebarLayout) => void;
  pin: (pageId: string) => void;
}

const SidebarLayoutContext = createContext<SidebarPreferences | null>(null);

function load(key: string, base: NavigationSection[]) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return normalizeLayout(JSON.parse(raw), base);
  } catch {
    // Malformed preferences or unavailable storage must never block navigation.
  }
  return defaultLayout(base);
}

export function SidebarLayoutProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  const spectrum = usePreferencesStore((s) => s.themePreset === "spectrum");
  const base = useMemo(() => visibleNavigation(user.role, spectrum), [user.role, spectrum]);
  const t = useTranslations("sidebarEditor");
  // The local API returns a placeholder numeric ID. Scope by username and by the
  // available navigation model so switching between accounts cannot leak folder labels.
  const username = user.username || (process.env.NEXT_PUBLIC_MOCK === "1" ? "demo" : "");
  const key =
    username && `artex.sidebar.v1:${spectrum ? "spectrum" : "classic"}:${user.role}:${encodeURIComponent(username)}`;
  const [snapshot, setSnapshot] = useState<{ key: string; layout: SidebarLayout }>();
  useEffect(() => {
    if (!key) return;
    const read = () => setSnapshot({ key, layout: load(key, base) });
    read();
    const sync = (e: StorageEvent) => {
      if (e.key === key || e.key === null) read();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key, base]);

  const ready = Boolean(key && snapshot?.key === key);
  const layout = snapshot?.key === key ? snapshot.layout : defaultLayout(base);
  const sections = layoutSections(layout, base);

  function save(next: SidebarLayout) {
    if (!ready) return;
    const normalized = normalizeLayout(next, base);
    setSnapshot({ key, layout: normalized });
    try {
      if (JSON.stringify(normalized) === JSON.stringify(defaultLayout(base))) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, JSON.stringify(normalized));
      toast.success(t("saved"), { id: "sidebar-layout", duration: 1500 });
    } catch {
      toast.error(t("storageError"), { id: "sidebar-layout" });
    }
  }

  return (
    <SidebarLayoutContext.Provider
      value={{ user, base, layout, sections, ready, save, pin: (id) => save(togglePin(layout, id)) }}
    >
      {children}
    </SidebarLayoutContext.Provider>
  );
}

export function useSidebarLayout() {
  const context = useContext(SidebarLayoutContext);
  if (!context) throw new Error("SidebarLayoutProvider is missing");
  return context;
}

export function useSectionName() {
  const nav = useTranslations("nav");
  const editor = useTranslations("sidebarEditor");
  return (section: { id: string; name?: string }) =>
    section.name ?? (section.id === "pinned" ? editor("pinned") : nav(`group.${section.id}`));
}
