import { ExternalLinkIcon, ListIcon } from "lucide-react";
import { useContext, type ComponentProps, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Kbd } from "@/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { HeaderLayoutContext } from "./header-layout";

type HeaderActionProps = ComponentProps<typeof Button> & {
  label: string;
  external?: boolean;
  shortcut?: ReactNode;
};

export function HeaderAction({
  label,
  external,
  shortcut,
  "aria-label": description = label,
  children,
  ...props
}: HeaderActionProps) {
  const layout = useContext(HeaderLayoutContext);
  const iconOnly = layout === "icons" || layout === "collapsed";

  return (
    <Tooltip disabled={!iconOnly}>
      <TooltipTrigger
        aria-label={description}
        render={
          <Button iconOnly={iconOnly} className="after:absolute after:-inset-1" {...props}>
            <span className="flex items-center">
              {children}
              <span data-header-part="label">
                <span className="flex w-max items-center gap-1 pl-2">
                  {label}
                  {external && <ExternalLinkIcon aria-hidden className="size-3.5" />}
                </span>
              </span>
              {shortcut && (
                <span
                  data-header-part="shortcut"
                  aria-hidden="true"
                  className="pointer-coarse:hidden"
                >
                  <span className="flex w-max pl-2">
                    <Kbd className="h-4.5">{shortcut}</Kbd>
                  </span>
                </span>
              )}
            </span>
          </Button>
        }
      />
      <TooltipContent side="bottom">{description}</TooltipContent>
    </Tooltip>
  );
}

export function PageNavigationAction(props: ComponentProps<typeof Button>) {
  return (
    <HeaderAction label={m.navigation()} aria-label={m.page_navigation()} {...props}>
      <ListIcon aria-hidden="true" />
    </HeaderAction>
  );
}
