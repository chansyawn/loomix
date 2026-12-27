import { ArrowUpRightIcon, ListIcon } from "lucide-react";
import { useContext, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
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
  iconOnly: alwaysIcon,
  shortcut,
  "aria-label": description = label,
  children,
  ...props
}: HeaderActionProps) {
  const layout = useContext(HeaderLayoutContext);
  const iconOnly = alwaysIcon || layout === "icons" || layout === "collapsed";

  const expanded = props["aria-expanded"] === true;
  const returningFocus = useRef(false);
  useEffect(() => {
    if (expanded) returningFocus.current = true;
  }, [expanded]);

  return (
    <Tooltip
      disabled={!iconOnly || expanded}
      disableHoverablePopup
      onOpenChange={(open, details) => {
        if (!open || !returningFocus.current) return;
        returningFocus.current = false;
        // 浮层卸载后归还焦点时来源元素已离开文档，保留后续 Tab 导航的图标提示。
        if (details.reason === "trigger-focus" && !details.event.relatedTarget) details.cancel();
      }}
    >
      <TooltipTrigger
        aria-label={description}
        render={
          <Button iconOnly={iconOnly} className="after:absolute after:-inset-1" {...props}>
            <span className="flex items-center">
              {children}
              {!alwaysIcon && (
                <span data-header-part="label">
                  <span className="flex w-max items-center pl-2">
                    {label}
                    {external && <ArrowUpRightIcon aria-hidden className="-me-1 size-4" />}
                  </span>
                </span>
              )}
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
