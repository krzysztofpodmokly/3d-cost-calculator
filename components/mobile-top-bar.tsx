import { SidebarTrigger } from "@/components/ui/sidebar";
import { APP_NAME } from "@/lib/app-name";

export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-2 md:hidden">
      <SidebarTrigger aria-label="Otwórz menu" />
      <span className="text-sm font-semibold">{APP_NAME}</span>
    </header>
  );
}
