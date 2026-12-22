import { Menu } from "@base-ui/react/menu";
import { DownloadIcon, EllipsisIcon, InfoIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import GithubIcon from "@/assets/icons/github.svg?react";
import { InstallAppDialogContent, type AppInstall } from "@/features/install-app/app-install";
import { LocaleSwitch } from "@/features/localization/locale-switch";
import { SiteNoticeDialogContent } from "@/features/site-info/site-notice";
import { ThemeModeButton } from "@/features/theme/theme-mode-button";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Dialog } from "@/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { useSidebar } from "./sidebar";

function ToolAction({
  label,
  children,
  ...props
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const { collapsed } = useSidebar();
  if (collapsed) {
    return (
      <DropdownMenuItem aria-haspopup="dialog" {...props}>
        {children}
        {label}
      </DropdownMenuItem>
    );
  }
  return (
    <Button iconOnly aria-label={label} title={label} aria-haspopup="dialog" {...props}>
      {children}
    </Button>
  );
}

const github = {
  href: "https://github.com/chansyawn/loomix",
  target: "_blank",
  rel: "noopener noreferrer",
};

export function SidebarTools({ appInstall }: { appInstall: AppInstall | null }) {
  const { collapsed } = useSidebar();
  const moreButton = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<"install" | "notice" | null>(null);
  const finalFocus = collapsed ? moreButton : undefined;

  const tools = (
    <>
      <LocaleSwitch />
      <ThemeModeButton />
      {appInstall && (
        <ToolAction
          label={m.install_app()}
          disabled={appInstall.prompting}
          className="in-data-standalone:hidden [@media(display-mode:standalone)]:hidden"
          onClick={async () => {
            if (!(await appInstall.promptInstall())) setDialog("install");
          }}
        >
          <DownloadIcon aria-hidden="true" />
        </ToolAction>
      )}
      <ToolAction label={m.site_notice()} onClick={() => setDialog("notice")}>
        <InfoIcon aria-hidden="true" />
      </ToolAction>
      {collapsed ? (
        <Menu.LinkItem {...github} closeOnClick className="menu-option">
          <GithubIcon aria-hidden="true" />
          GitHub
        </Menu.LinkItem>
      ) : (
        <Button
          iconOnly
          nativeButton={false}
          aria-label="GitHub"
          title="GitHub"
          render={<a {...github} />}
        >
          <GithubIcon aria-hidden="true" />
        </Button>
      )}
    </>
  );

  return (
    <div data-sidebar="footer" className="flex items-center justify-between py-2">
      <DropdownMenu key={collapsed ? "collapsed" : "expanded"} modal={false}>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  <Button
                    ref={moreButton}
                    data-sidebar="more"
                    iconOnly
                    aria-label={m.sidebar_more()}
                  />
                }
              />
            }
          >
            <EllipsisIcon aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent side="right">{m.sidebar_more()}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent side="right" align="end" className="min-w-40">
          {collapsed && <DropdownMenuGroup>{tools}</DropdownMenuGroup>}
        </DropdownMenuContent>
      </DropdownMenu>
      {!collapsed && tools}
      <Dialog open={dialog === "install"} onOpenChange={() => setDialog(null)}>
        <InstallAppDialogContent finalFocus={finalFocus} />
      </Dialog>
      <Dialog open={dialog === "notice"} onOpenChange={() => setDialog(null)}>
        <SiteNoticeDialogContent finalFocus={finalFocus} />
      </Dialog>
    </div>
  );
}
