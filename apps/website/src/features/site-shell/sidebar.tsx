import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/ui/components/sheet";
import { useIsMobile } from "@/ui/hooks/use-mobile";

type SidebarState = {
  isMobile: boolean;
  collapsed: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  toggleSidebar: () => void;
};

const SidebarContext = createContext<SidebarState | null>(null);

export function useSidebar() {
  const sidebar = useContext(SidebarContext);
  if (!sidebar) throw new Error("useSidebar 需要在 SidebarProvider 内使用");
  return sidebar;
}

export function SidebarProvider({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const [collapsed, setCollapsed] = useState(false);
  const [openMobile, setOpenMobile] = useState(false);

  function toggleSidebar() {
    if (isMobile) setOpenMobile((open) => !open);
    else setCollapsed((value) => !value);
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "b" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  return (
    <SidebarContext
      value={{
        isMobile,
        collapsed: !isMobile && collapsed,
        openMobile,
        setOpenMobile,
        toggleSidebar,
      }}
    >
      {children}
    </SidebarContext>
  );
}

export function Sidebar({ children }: { children: ReactNode }) {
  const { isMobile, collapsed, openMobile, setOpenMobile } = useSidebar();
  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent
          side="left"
          showCloseButton={false}
          data-sidebar="sidebar"
          data-mobile="true"
          className="flex flex-col"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{m.navigation()}</SheetTitle>
          </SheetHeader>
          {children}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <aside
      data-sidebar="sidebar"
      data-collapsed={collapsed ? "" : undefined}
      className="group/sidebar fixed hidden p-2 md:block"
    >
      <div data-slot="sidebar-inner" className="flex size-full flex-col overflow-clip">
        {children}
      </div>
    </aside>
  );
}
