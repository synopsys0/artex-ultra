"use client";

import Link from "next/link";

import { useShallow } from "zustand/react/shallow";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { APP_CONFIG } from "@/config/app-config";
import { useCurrentUser } from "@/hooks/use-current-user";
import { visibleNavigation } from "@/navigation/sidebar/navigation";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

import { LayoutControls } from "./layout-controls";
import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const currentUser = useCurrentUser();
  const { isMobile, setOpenMobile } = useSidebar();
  const { sidebarVariant, sidebarCollapsible, isSynced, spectrum } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.sidebarVariant,
      sidebarCollapsible: s.sidebarCollapsible,
      isSynced: s.isSynced,
      spectrum: s.themePreset === "spectrum",
    })),
  );

  const variant = isSynced ? sidebarVariant : props.variant;
  const collapsible = isSynced ? sidebarCollapsible : props.collapsible;

  return (
    <Sidebar {...props} variant={variant} collapsible={collapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="spectrum-brand">
              <Link
                prefetch={false}
                href="/function/tasks"
                aria-label={APP_CONFIG.name}
                onNavigate={() => {
                  if (isMobile) setOpenMobile(false);
                }}
              >
                {/* biome-ignore lint/performance/noImgElement: Small local icons are bundled for the static export. */}
                <img
                  src={spectrum ? "/spectrum-icon.png" : "/logo.png"}
                  alt=""
                  width={40}
                  height={40}
                  className="shrink-0"
                />
                <span className="spectrum-wordmark">
                  <span>
                    ARTEX <span className="spectrum-ultra">ULTRA</span>
                  </span>
                  <span className="spectrum-edition">
                    <span>ZERODAY</span> edition
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain sections={visibleNavigation(currentUser.role, spectrum)} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu className={spectrum ? undefined : "hidden"}>
          <SidebarMenuItem>
            <LayoutControls sidebar />
          </SidebarMenuItem>
        </SidebarMenu>
        <NavUser user={currentUser} />
      </SidebarFooter>
    </Sidebar>
  );
}
