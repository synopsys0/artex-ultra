import { Activity, Boxes, Cpu, Flag, ListChecks, type LucideIcon, Settings2, ShieldCheck } from "lucide-react";

import { type NavSubItem, sidebarItems } from "./sidebar-items";

// Both the rail and page search use the same localized, role-filtered sections.
// The route definitions, disabled states and targets stay in sidebar-items.ts.
export interface NavigationSection {
  id: string;
  name?: string;
  icon?: LucideIcon;
  items: NavSubItem[];
}

const classic: NavigationSection[] = sidebarItems.map((group) => ({
  id: group.id === 1 ? "function" : "system",
  items: group.items.flatMap<NavSubItem>((item) => item.subItems ?? [item]),
}));

const allLinks = classic.flatMap((section) => section.items);
const byId = new Map(allLinks.map((item) => [item.id, item]));
const spectrumIcons: Record<string, LucideIcon> = { tasks: ListChecks, findings: Flag, assets: Boxes };

function links(...ids: string[]) {
  return ids.map((id) => {
    const item = byId.get(id);
    if (!item) throw new Error(`Unknown navigation item: ${id}`);
    return { ...item, icon: spectrumIcons[id] ?? item.icon };
  });
}

const spectrum: NavigationSection[] = [
  { id: "main", items: links("tasks", "dashboard", "chat", "findings", "assets", "workspace") },
  { id: "activity", icon: Activity, items: links("traffic", "commands", "llm-records", "sync", "logs") },
  { id: "models", icon: Cpu, items: links("llm", "agents", "mcp", "skills", "tools") },
  { id: "oversight", icon: ShieldCheck, items: links("threat-intel", "intercept", "asset-intercept", "approvals") },
  { id: "system", icon: Settings2, items: links("notify", "users", "settings") },
];

export function visibleNavigation(role: string, useSpectrum: boolean): NavigationSection[] {
  const sections = useSpectrum ? spectrum : classic;
  if (role === "admin") return sections;
  return sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.id !== "users"),
  }));
}

// Static exports append a trailing slash. Match complete path segments and
// prefer the deepest link so nested destinations don't light up two items.
export function activeLink(pathname: string): string | undefined {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    /* retain an invalid escape literally */
  }
  const path = decoded.replace(/\/+$/, "");
  let match: NavSubItem | undefined;
  for (const item of allLinks) {
    if ((path === item.url || path.startsWith(`${item.url}/`)) && (!match || item.url.length > match.url.length)) {
      match = item;
    }
  }
  return match?.id;
}
