import { useLocation } from "@tanstack/react-router";
import {
  type LucideIcon,
  FolderClosedIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  SettingsIcon,
} from "lucide-react";

import type { MessageKey } from "@/lib/i18n-keys";

export type NavItem = {
  to: string;
  labelKey: MessageKey;
  icon: LucideIcon;
};

export type NavGroup = {
  labelKey: MessageKey;
  items: NavItem[];
};

const NAV: NavGroup[] = [
  {
    labelKey: "NAV_GROUP_PLATFORM",
    items: [
      { to: "/dashboard", labelKey: "NAV_DASHBOARD", icon: LayoutDashboardIcon },
      { to: "/files", labelKey: "NAV_FILES", icon: FolderClosedIcon },
      { to: "/todos", labelKey: "NAV_TODOS", icon: ListChecksIcon },
    ],
  },
  {
    labelKey: "NAV_GROUP_GENERAL",
    items: [{ to: "/settings", labelKey: "NAV_SETTINGS", icon: SettingsIcon }],
  },
];

/**
 * Navigation config + the currently active item, derived from the pathname.
 * Components consume `groups` to render and `isActive` to highlight; no routing
 * logic lives in the sidebar itself.
 */
export function useAppNav() {
  const { pathname } = useLocation();

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  const activeGroup = NAV.find((group) => group.items.some((item) => isActive(item.to)));
  const activeItem = activeGroup?.items.find((item) => isActive(item.to));

  return { groups: NAV, isActive, activeGroup, activeItem };
}
