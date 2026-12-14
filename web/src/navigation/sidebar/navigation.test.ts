import { describe, expect, it } from "vitest";

import { activeLink, visibleNavigation } from "./navigation";
import { sidebarItems } from "./sidebar-items";

function destinations(role: string, spectrum: boolean) {
  return visibleNavigation(role, spectrum).flatMap((group) => group.items);
}

describe("Sidebar and page search", () => {
  it("keeps every existing id and route exactly once in either layout", () => {
    const original = sidebarItems
      .flatMap((group) =>
        group.items.flatMap((item) =>
          item.subItems ? item.subItems.map((sub) => [sub.id, sub.url]) : [[item.id, item.url]],
        ),
      )
      .sort();
    expect(original).toHaveLength(23);
    for (const spectrum of [true, false]) {
      const actual = destinations("admin", spectrum)
        .map((item) => [item.id, item.url])
        .sort();
      expect(actual).toEqual(original);
    }
  });

  it("keeps Users & roles admin-only in both layouts", () => {
    for (const spectrum of [true, false]) {
      const allowed = destinations("admin", spectrum).filter((item) => item.id !== "users");
      expect(allowed).toHaveLength(22);
      for (const role of ["operator", "viewer", ""]) expect(destinations(role, spectrum)).toEqual(allowed);
    }
  });

  it("keeps Tasks first and groups the remaining links", () => {
    const groups = visibleNavigation("admin", true);
    expect(groups.map((section) => section.items.length)).toEqual([6, 5, 5, 4, 3]);
    expect(groups[0].items[0].id).toBe("tasks");
    expect(groups[3].items.map((item) => item.id)).toContain("approvals");
  });

  it("matches exact routes, nested items and detail pages with static slashes", () => {
    for (const item of destinations("admin", true)) {
      expect(activeLink(item.url)).toBe(item.id);
      expect(activeLink(`${item.url}/`)).toBe(item.id);
    }
    expect(activeLink("/function/tasks/detail/")).toBe("tasks");
    expect(activeLink("/function/findings/detail")).toBe("findings");
    expect(activeLink("/system/agents/detail/")).toBe("agents");
    expect(activeLink("/function/tasks-extra")).toBeUndefined();
    expect(activeLink("/%zz/")).toBeUndefined();
  });
});
