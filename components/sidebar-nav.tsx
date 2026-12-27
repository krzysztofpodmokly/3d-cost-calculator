"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PackageIcon, type LucideIcon } from "lucide-react";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

type NavItem = { href: string; label: string; icon: LucideIcon };

const navItems: NavItem[] = [
  { href: "/products", label: "Produkty", icon: PackageIcon },
];

export function SidebarNav() {
  return (
    <nav aria-label="Główna nawigacja">
      <SidebarMenu>
        {navItems.map((item) => (
          <SidebarMenuItem key={item.href}>
            {/* usePathname suspends while prerendering routes with unknown
                params; the fallback keeps the link in the static shell. */}
            <Suspense fallback={<NavLink item={item} isActive={false} />}>
              <ActiveNavLink item={item} />
            </Suspense>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </nav>
  );
}

function ActiveNavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const isActive =
    pathname === item.href || pathname.startsWith(`${item.href}/`);

  return <NavLink item={item} isActive={isActive} />;
}

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  const { setOpenMobile } = useSidebar();
  const Icon = item.icon;

  return (
    <SidebarMenuButton
      render={<Link href={item.href} />}
      isActive={isActive}
      aria-current={isActive ? "page" : undefined}
      tooltip={item.label}
      onClick={() => setOpenMobile(false)}
    >
      <Icon />
      <span>{item.label}</span>
    </SidebarMenuButton>
  );
}
