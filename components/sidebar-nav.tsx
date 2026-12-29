"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CableIcon,
  PackageIcon,
  SpoolIcon,
  type LucideIcon,
} from "lucide-react";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

type NavItem = { href: string; label: string; icon: LucideIcon };

const navItems: NavItem[] = [
  { href: "/products", label: "Produkty", icon: PackageIcon },
  { href: "/filaments", label: "Filamenty", icon: SpoolIcon },
  { href: "/components", label: "Komponenty", icon: CableIcon },
];

export function SidebarNav() {
  return (
    <nav aria-label="Główna nawigacja">
      <SidebarMenu>
        {navItems.map((item) => (
          <SidebarMenuItem key={item.href}>
            {/* usePathname suspends while prerendering routes with unknown
                params; the fallback keeps the link in the static shell. */}
            <Suspense fallback={<NavLink item={item} />}>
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

  if (pathname === item.href) return <NavLink item={item} current="page" />;
  // On a subpage the link marks the current section, not the current page.
  if (pathname.startsWith(`${item.href}/`))
    return <NavLink item={item} current="true" />;
  return <NavLink item={item} />;
}

function NavLink({
  item,
  current,
}: {
  item: NavItem;
  current?: "page" | "true";
}) {
  const { setOpenMobile } = useSidebar();
  const Icon = item.icon;

  return (
    <SidebarMenuButton
      render={<Link href={item.href} />}
      isActive={current !== undefined}
      aria-current={current}
      tooltip={item.label}
      onClick={() => setOpenMobile(false)}
    >
      <Icon />
      <span>{item.label}</span>
    </SidebarMenuButton>
  );
}
