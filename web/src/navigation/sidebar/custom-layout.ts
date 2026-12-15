import { Folder } from "lucide-react";

import type { NavigationSection } from "./navigation";

type LayoutGroup = { id: string; name?: string; items: string[] };

// Pinned pages retain their place in a home group. Unpinning is therefore lossless.
export type SidebarLayout = { groups: LayoutGroup[]; pins: string[] };

const customId = /^folder-[a-zA-Z0-9-]+$/;

export function defaultLayout(base: NavigationSection[]): SidebarLayout {
  return { groups: base.map(({ id, items }) => ({ id, items: items.map((item) => item.id) })), pins: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function takePages(value: unknown, available: Set<string>): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string" && available.delete(id));
}

// Treat storage as a hint for ordering. The current role-filtered catalog alone
// supplies valid page IDs, URLs, icons and permissions.
export function normalizeLayout(raw: unknown, base: NavigationSection[]): SidebarLayout {
  if (!isRecord(raw) || !Array.isArray(raw.groups)) return defaultLayout(base);

  const builtins = new Map(base.map((section) => [section.id, section]));
  const available = new Set(base.flatMap((section) => section.items.map((item) => item.id)));
  const pins = takePages(raw.pins, new Set(available));
  const saved = new Map<string, LayoutGroup>();

  for (const entry of raw.groups) {
    if (!isRecord(entry) || typeof entry.id !== "string" || saved.has(entry.id)) continue;
    const { id } = entry;
    const label = typeof entry.name === "string" ? entry.name.trim() : "";
    const name = label && label.length <= 48 ? label : undefined;
    if (!builtins.has(id) && (!customId.test(id) || !name)) continue;
    const group: LayoutGroup = { id, items: takePages(entry.items, available) };
    if (name) group.name = name;
    saved.set(id, group);
  }

  // Restore removed built-ins and newly available pages without losing saved moves.
  const plain: LayoutGroup[] = [];
  for (const section of base) {
    const group: LayoutGroup = saved.get(section.id) ?? { id: section.id, items: [] };
    for (const item of section.items) {
      if (available.delete(item.id)) group.items.push(item.id);
    }
    if (section.icon) saved.set(section.id, group);
    else {
      plain.push(group);
      saved.delete(section.id);
    }
  }
  return { groups: [...plain, ...saved.values()], pins };
}

export function layoutSections(layout: SidebarLayout, base: NavigationSection[]): NavigationSection[] {
  const { groups, pins } = normalizeLayout(layout, base);
  const pages = new Map(base.flatMap((section) => section.items.map((item) => [item.id, item] as const)));
  const resolve = (ids: string[]) => ids.flatMap((id) => pages.get(id) ?? []);
  const sections: NavigationSection[] = [];
  if (pins.length) sections.push({ id: "pinned", items: resolve(pins) });

  const pinned = new Set(pins);
  for (const group of groups) {
    const source = base.find((section) => section.id === group.id);
    const items = resolve(group.items.filter((id) => !pinned.has(id)));
    // Keep a newly created user folder visible even before its first page is added.
    if (source && !items.length) continue;
    const section: NavigationSection = { ...(source ?? { id: group.id, icon: Folder }), items };
    if (group.name) section.name = group.name;
    sections.push(section);
  }
  return sections;
}

export function togglePin(layout: SidebarLayout, id: string): SidebarLayout {
  if (layout.pins.includes(id)) return { ...layout, pins: layout.pins.filter((pin) => pin !== id) };
  return movePage(layout, id, "pinned");
}

function position(index: number | undefined, length: number) {
  return index === undefined || !Number.isFinite(index) ? length : Math.max(0, Math.min(Math.trunc(index), length));
}

/** The index is the final visible position after removing the dragged page. */
export function movePage(layout: SidebarLayout, id: string, destination: string, index?: number): SidebarLayout {
  const home = layout.groups.find((group) => group.items.includes(id));
  if (!home) return layout;
  const pins = layout.pins.filter((pin) => pin !== id);
  if (destination === "pinned") {
    pins.splice(position(index, pins.length), 0, id);
    return { ...layout, pins };
  }

  const target = layout.groups.find((group) => group.id === destination);
  if (!target) return layout;
  const items = target.items.filter((item) => item !== id);
  const visible = items.filter((item) => !pins.includes(item));
  const slot = position(index, visible.length);
  if (target === home) {
    // A drag between visible rows must not silently move hidden pins out of their home slots.
    visible.splice(slot, 0, id);
    let next = 0;
    const reordered = target.items.map((item) => (pins.includes(item) ? item : visible[next++]));
    const groups = layout.groups.map((group) => (group === target ? { ...group, items: reordered } : group));
    return { groups, pins };
  }
  const before = visible[slot];
  items.splice(before === undefined ? items.length : items.indexOf(before), 0, id);
  const groups = layout.groups.map((group) => {
    if (group === target) return { ...group, items };
    if (group === home) return { ...group, items: group.items.filter((item) => item !== id) };
    return group;
  });
  return { groups, pins };
}

/** Only flyouts can be reordered. The first one (Spectrum) or two (classic) groups are plain links. */
export function moveFolder(layout: SidebarLayout, id: string, index: number): SidebarLayout {
  const first = layout.groups[0]?.id === "function" ? 2 : 1;
  const from = layout.groups.findIndex((group) => group.id === id);
  if (from < first) return layout;
  const groups = [...layout.groups];
  const [folder] = groups.splice(from, 1);
  groups.splice(first + position(index, groups.length - first), 0, folder);
  return { ...layout, groups };
}

export function removeFolder(layout: SidebarLayout, id: string): SidebarLayout {
  const folder = layout.groups.find((group) => group.id === id);
  if (!folder || !customId.test(id)) return layout;
  const groups = layout.groups.filter((group) => group.id !== id);
  if (!groups.length) return layout;
  groups[0] = { ...groups[0], items: [...groups[0].items, ...folder.items] };
  return { ...layout, groups };
}
