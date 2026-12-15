import { Folder } from "lucide-react";
import { describe, expect, it } from "vitest";

import {
  defaultLayout,
  layoutSections,
  moveFolder,
  movePage,
  normalizeLayout,
  removeFolder,
  type SidebarLayout,
  togglePin,
} from "./custom-layout";
import { visibleNavigation } from "./navigation";

const admin = visibleNavigation("admin", true);
const viewer = visibleNavigation("viewer", true);

function grouped(): SidebarLayout {
  const layout = defaultLayout(admin);
  layout.groups.push({ id: "folder-team", name: "Team", items: [] });
  return layout;
}

function pages(layout: SidebarLayout, section: string) {
  return layoutSections(layout, admin)
    .find((group) => group.id === section)
    ?.items.map((item) => item.id);
}

describe("Sidebar layout persistence", () => {
  it("round-trips both defaults and never mutates the catalog", () => {
    for (const base of [admin, viewer, visibleNavigation("admin", false)]) {
      const layout = defaultLayout(base);
      expect(layoutSections(layout, base)).toEqual(base);
      expect(normalizeLayout(JSON.parse(JSON.stringify(layout)), base)).toEqual(layout);
      layout.groups[0].items.length = 0;
      expect(base[0].items.length).toBeGreaterThan(0);
    }
  });

  it("restores all links and built-ins from invalid or stale preferences", () => {
    for (const raw of [null, undefined, 1, [], {}, { groups: "bad" }, { groups: [null, false, 8, {}] }]) {
      expect(normalizeLayout(raw, admin)).toEqual(defaultLayout(admin));
    }
    const layout = normalizeLayout(
      {
        groups: [
          { id: "folder-team", name: " Team ", items: ["chat", "chat", "old-page", 5] },
          { id: "folder-team", name: "Duplicate", items: ["tasks"] },
          { id: "../outside", name: "Invalid", items: ["assets"] },
          { id: "folder-bad/id", name: "Invalid", items: ["assets"] },
          { id: "folder-blank", name: " ", items: ["assets"] },
          { id: "folder-long", name: "x".repeat(49), items: ["assets"] },
          { id: "pinned", name: "Pinned", items: ["tasks"] },
          { id: "main", items: ["chat", "dashboard"] },
        ],
        pins: ["tasks", "old-page", "tasks", "folder-team"],
      },
      admin,
    );
    expect(layout.pins).toEqual(["tasks"]);
    expect(layout.groups.map((group) => group.id)).toEqual([
      "main",
      "folder-team",
      "activity",
      "models",
      "oversight",
      "system",
    ]);
    expect(layout.groups[0].items).toEqual(["dashboard", "tasks", "findings", "assets", "workspace"]);
    expect(layout.groups[1]).toEqual({ id: "folder-team", name: "Team", items: ["chat"] });
    expect(normalizeLayout(layout, admin)).toEqual(layout);
  });

  it("uses only role-visible page metadata, even when moving from admin to a viewer", () => {
    const layout = togglePin(movePage(grouped(), "users", "folder-team"), "users");
    const stored = JSON.parse(JSON.stringify(layout));
    stored.groups[0].items.unshift({ id: "users", url: "/other" });
    stored.groups[0].icon = "invalid";
    stored.groups[0].url = "/other";
    const visible = layoutSections(stored, viewer);
    expect(visible.flatMap((section) => section.items)).toEqual(viewer.flatMap((section) => section.items));
    expect(visible[0]).toEqual(viewer[0]);
    expect(visible.at(-1)).toEqual({ id: "folder-team", name: "Team", items: [], icon: Folder });
    expect(normalizeLayout(stored, viewer).pins).toEqual([]);
    const restored = layoutSections(normalizeLayout(stored, viewer), admin);
    expect(restored.find((group) => group.id === "system")?.items.map((item) => item.id)).toEqual([
      "notify",
      "settings",
      "users",
    ]);
  });

  it("remembers renamed folders, retains empty custom folders, and omits empty built-ins", () => {
    const layout = grouped();
    layout.groups[1].name = "Recent";
    const withPins = layout.groups[2].items.reduce(togglePin, layout);
    const sections = layoutSections(withPins, admin);
    expect(sections.find((g) => g.id === "activity")).toMatchObject({ name: "Recent", icon: admin[1].icon });
    expect(sections.some((g) => g.id === "models")).toBe(false);
    expect(sections.at(-1)).toMatchObject({ name: "Team", icon: Folder, items: [] });
  });
});

describe("Sidebar customization", () => {
  it("lifts pages into an ordered Pinned section and restores the original homes on unpin", () => {
    const start = grouped();
    let layout = togglePin(togglePin(start, "chat"), "logs");
    layout = movePage(layout, "logs", "pinned", 0);
    expect(pages(layout, "pinned")).toEqual(["logs", "chat"]);
    expect(pages(layout, "main")).not.toContain("chat");
    expect(pages(layout, "activity")).not.toContain("logs");
    expect(layout.groups).toEqual(start.groups);
    expect(togglePin(togglePin(layout, "logs"), "chat")).toEqual(start);
    expect(start).toEqual(grouped());
  });

  it("moves pages within and across groups using visible indices, skipping pinned items", () => {
    const start = togglePin(grouped(), "dashboard");
    expect(movePage(start, "tasks", "main", 0)).toEqual(start);
    let layout = movePage(start, "workspace", "main", 1);
    expect(pages(layout, "main")).toEqual(["tasks", "workspace", "chat", "findings", "assets"]);
    layout = movePage(layout, "tasks", "main", 3);
    expect(pages(layout, "main")).toEqual(["workspace", "chat", "findings", "tasks", "assets"]);
    expect(pages(togglePin(layout, "dashboard"), "main")?.[1]).toBe("dashboard");
    layout = movePage(layout, "chat", "folder-team");
    layout = movePage(layout, "dashboard", "folder-team", -1);
    expect(pages(layout, "folder-team")).toEqual(["dashboard", "chat"]);
    expect(layout.pins).toEqual([]);
    expect(pages(layout, "main")).toEqual(["workspace", "findings", "tasks", "assets"]);
    expect(start).toEqual(togglePin(grouped(), "dashboard"));
  });

  it("reorders built-in and custom folders without moving plain sections", () => {
    const spectrum = moveFolder(grouped(), "folder-team", 0);
    expect(spectrum.groups.map((g) => g.id)).toEqual([
      "main",
      "folder-team",
      "activity",
      "models",
      "oversight",
      "system",
    ]);
    expect(moveFolder(spectrum, "main", 1)).toEqual(spectrum);
    expect(moveFolder(spectrum, "folder-team", 999)).toEqual(grouped());

    const classic = defaultLayout(visibleNavigation("admin", false));
    classic.groups.push({ id: "folder-a", name: "A", items: [] }, { id: "folder-b", name: "B", items: [] });
    expect(moveFolder(classic, "system", 1)).toEqual(classic);
    expect(moveFolder(classic, "folder-b", 0).groups.map((g) => g.id)).toEqual([
      "function",
      "system",
      "folder-b",
      "folder-a",
    ]);
  });

  it("keeps pages when removing their folder, including a pin's fallback home", () => {
    const moved = movePage(movePage(grouped(), "logs", "folder-team"), "chat", "folder-team");
    const deleted = removeFolder(togglePin(moved, "chat"), "folder-team");
    expect(pages(deleted, "folder-team")).toBeUndefined();
    expect(pages(deleted, "pinned")).toEqual(["chat"]);
    expect(pages(togglePin(deleted, "chat"), "main")?.slice(-2)).toEqual(["logs", "chat"]);
    expect(deleted.groups.flatMap((group) => group.items)).toHaveLength(23);
  });

  it("ignores unknown IDs and protects built-in groups", () => {
    const layout = grouped();
    expect(removeFolder(layout, "activity")).toEqual(layout);
    expect(togglePin(layout, "missing")).toEqual(layout);
    expect(movePage(layout, "missing", "main")).toEqual(layout);
    expect(movePage(layout, "chat", "missing")).toEqual(layout);
    expect(moveFolder(layout, "missing", 1)).toEqual(layout);
  });
});
