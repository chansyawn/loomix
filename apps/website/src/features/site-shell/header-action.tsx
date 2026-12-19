import { ListIcon } from "lucide-react";
import { useContext, type ComponentProps, type ReactNode } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Kbd } from "@/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { HeaderLayoutContext } from "./header-layout";

type HeaderActionProps = ComponentProps<typeof Button> & {
  label: string;
  shortcut?: ReactNode;
};

export function HeaderAction({
  label,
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
          <Button
            variant="ghost"
            size="icon"
            className="relative w-auto after:absolute after:-inset-1"
            {...props}
          >
            <span className="flex aspect-square h-full items-center justify-center">
              {children}
            </span>
            <span data-header-part="label">
              <span className="block w-max pr-2">{label}</span>
            </span>
            {shortcut && (
              <span
                data-header-part="shortcut"
                aria-hidden="true"
                className="pointer-coarse:hidden"
              >
                <span className="flex w-max pr-2">
                  <Kbd className="h-4.5">{shortcut}</Kbd>
                </span>
              </span>
            )}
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
