"use client";

import * as React from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ChevronRight, Pin, PinOff } from "lucide-react";
import { useTranslations } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { api } from "@/lib/api";
import { activeLink, type NavigationSection } from "@/navigation/sidebar/navigation";
import type { NavSubItem } from "@/navigation/sidebar/sidebar-items";

import { useSectionName, useSidebarLayout } from "./sidebar-layout";

// Reuse one count for the group trigger and the item inside its flyout.
function usePendingCount() {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    async function poll() {
      try {
        const list = await api.interceptPending();
        if (live) setCount(list.length);
      } catch {
        /* ignore */
      }
    }
    void poll();
    const t = setInterval(poll, 5000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  return count;
}

function PendingCount({ count }: { count: number }) {
  const t = useTranslations("nav");
  if (!count) return null;
  return (
    <span className="spectrum-count ml-auto shrink-0 rounded-full bg-amber-200 px-1.5 font-semibold text-amber-950 text-xs tabular-nums">
      <span className="sr-only">{t("item.approvals")} </span>
      {count > 99 ? "99+" : count}
    </span>
  );
}

function PageLink({
  item,
  active,
  count,
  flyout = false,
}: {
  item: NavSubItem;
  active?: string;
  count: number;
  flyout?: boolean;
}) {
  const t = useTranslations("nav");
  const { isMobile, setOpenMobile } = useSidebar();
  const text = t.has(`item.${item.id}`) ? t(`item.${item.id}`) : item.title;
  const selected = item.id === active;
  const editor = useTranslations("sidebarEditor");
  const { layout, pin, ready } = useSidebarLayout();
  const pinned = layout.pins.includes(item.id);
  const pinLabel = editor(pinned ? "unpin" : "pin", { name: text });
  const Mark = pinned ? PinOff : Pin;
  function toggle(restoreFocus: boolean) {
    pin(item.id);
    if (!restoreFocus) return;
    requestAnimationFrame(() => {
      const home = layout.groups.find((group) => group.items.includes(item.id));
      const target =
        document.querySelector<HTMLElement>(`[data-quick-pin="${item.id}"]`) ??
        document.querySelector<HTMLElement>(`[data-menu-folder="${home?.id}"]`);
      target?.focus();
    });
  }
  const link = (
    <Link
      prefetch={false}
      href={item.url}
      target={item.newTab ? "_blank" : undefined}
      rel={item.newTab ? "noreferrer" : undefined}
      aria-current={selected ? "page" : undefined}
      aria-disabled={item.disabled}
      onNavigate={(event) => {
        if (item.disabled) event.preventDefault();
        else if (isMobile) setOpenMobile(false);
      }}
    >
      {item.icon && <item.icon aria-hidden="true" />}
      <span className="spectrum-label">{text}</span>
      {item.id === "approvals" && <PendingCount count={count} />}
      {item.badge && <span className="ml-auto text-xs">{item.badge}</span>}
    </Link>
  );

  if (flyout)
    return (
      <div className="nav-folder-link">
        <DropdownMenuItem asChild disabled={item.disabled}>
          {link}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="nav-folder-pin"
          textValue={pinLabel}
          aria-label={pinLabel}
          title={pinLabel}
          disabled={!ready}
          onSelect={() => toggle(true)}
        >
          <Mark aria-hidden="true" />
        </DropdownMenuItem>
      </div>
    );
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild tooltip={text} isActive={selected}>
        {link}
      </SidebarMenuButton>
      <SidebarMenuAction
        className="nav-quick-pin"
        aria-label={pinLabel}
        title={pinLabel}
        data-quick-pin={item.id}
        onClick={(event) => toggle(event.detail === 0)}
        disabled={!ready}
        showOnHover
      >
        <Mark aria-hidden="true" />
      </SidebarMenuAction>
    </SidebarMenuItem>
  );
}

function GroupMenu({ section, count, active }: { section: NavigationSection; count: number; active?: string }) {
  const { isMobile } = useSidebar();
  const sectionName = useSectionName();
  const editor = useTranslations("sidebarEditor");
  const heading = sectionName(section);
  const selected = section.items.some((item) => item.id === active);
  const hasApprovals = section.items.some((item) => item.id === "approvals");
  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton data-menu-folder={section.id} tooltip={heading} isActive={selected}>
            {section.icon && <section.icon aria-hidden="true" />}
            <span className="spectrum-label">{heading}</span>
            {hasApprovals && <PendingCount count={count} />}
            <ChevronRight aria-hidden="true" className="spectrum-chevron ml-auto" />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side={isMobile ? "bottom" : "right"}
          sideOffset={isMobile ? 4 : 10}
          collisionPadding={12}
          className="spectrum-flyout"
          aria-label={heading}
        >
          <DropdownMenuLabel>{heading}</DropdownMenuLabel>
          {section.items.length === 0 && <p className="nav-empty-folder">{editor("emptyFolderHelp")}</p>}
          <DropdownMenuGroup>
            {section.items.map((item) => (
              <PageLink key={item.id} item={item} count={count} active={active} flyout />
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

function LinkGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel className="group-data-[collapsible=icon]:pointer-events-none">{title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu aria-label={title}>{children}</SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function NavMain({ sections }: { readonly sections: readonly NavigationSection[] }) {
  const t = useTranslations("nav");
  const sectionName = useSectionName();
  const active = activeLink(usePathname());
  const count = usePendingCount();
  const flyouts = sections.filter((group) => group.icon);
  return (
    <>
      {sections
        .filter((group) => !group.icon)
        .map((group) => (
          <LinkGroup key={group.id} title={sectionName(group)}>
            {group.items.map((item) => (
              <PageLink key={item.id} item={item} count={count} active={active} />
            ))}
          </LinkGroup>
        ))}
      {flyouts.length > 0 && (
        <LinkGroup title={t("group.manage")}>
          {flyouts.map((section) => (
            <GroupMenu key={section.id} section={section} count={count} active={active} />
          ))}
        </LinkGroup>
      )}
    </>
  );
}
