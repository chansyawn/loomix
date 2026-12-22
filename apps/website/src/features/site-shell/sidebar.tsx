import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/ui/components/sheet";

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
  const [viewport, setViewport] = useState<"mobile" | "compact" | "wide">("wide");
  const [mode, setMode] = useState<"auto" | "collapsed" | "expanded">("auto");
  const [openMobile, setOpenMobile] = useState(false);
  const isMobile = viewport === "mobile";
  const collapsed =
    !isMobile && (mode === "collapsed" || (mode === "auto" && viewport === "compact"));

  useEffect(() => {
    const desktop = window.matchMedia("(width >= 48rem)");
    const wide = window.matchMedia("(width >= 72rem)");
    function updateViewport() {
      setViewport(!desktop.matches ? "mobile" : wide.matches ? "wide" : "compact");
      if (desktop.matches) setOpenMobile(false);
    }
    updateViewport();
    desktop.addEventListener("change", updateViewport);
    wide.addEventListener("change", updateViewport);
    return () => {
      desktop.removeEventListener("change", updateViewport);
      wide.removeEventListener("change", updateViewport);
    };
  }, []);

  function toggleSidebar() {
    if (isMobile) setOpenMobile((open) => !open);
    else setMode(collapsed ? "expanded" : "collapsed");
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
        collapsed,
        openMobile,
        setOpenMobile,
        toggleSidebar,
      }}
    >
      <div
        data-slot="sidebar-wrapper"
        data-sidebar-mode={mode}
        className="flex h-dvh min-h-svh overflow-hidden pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:h-svh md:journal-cover"
      >
        {children}
      </div>
    </SidebarContext>
  );
}

export function Sidebar({ children }: { children: ReactNode }) {
  const { isMobile, openMobile, setOpenMobile } = useSidebar();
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
    <aside data-sidebar="sidebar" className="fixed hidden p-2 md:block">
      <div data-slot="sidebar-inner" className="flex h-full flex-col overflow-clip">
        {children}
      </div>
    </aside>
  );
}
