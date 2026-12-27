import { BookOpenIcon } from "lucide-react";
import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/ui/components/popover";
import { GuidePreview } from "./guide-links";
import type { GuideTarget } from "./guide-pages";

type HandbookPopoverProps = {
  pages?: readonly GuideTarget[];
  children?: ReactNode;
} & ({ header: true; subject?: never } | { header?: false; subject: string });

export function HandbookPopover({ pages, children, header, subject }: HandbookPopoverProps) {
  const portal = useContext(HeaderActionsContext);
  if ((!pages?.length && !children) || (header && !portal)) return null;
  const label = subject ? `${subject} · ${m.nav_handbook()}` : m.nav_handbook();
  const content = (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        className="relative after:absolute after:-inset-1"
        render={
          header ? (
            <HeaderAction iconOnly label={label} />
          ) : (
            <Button size="sm" iconOnly title={label} />
          )
        }
      >
        <BookOpenIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent align={header ? "end" : "start"} className="w-96">
        <PopoverTitle className="sr-only">{label}</PopoverTitle>
        <div className="grid min-w-0 shrink-0 gap-3 divide-y divide-dashed wrap-anywhere hyphens-auto *:not-last:pb-3">
          {children}
          {!!pages?.length && <GuidePreview pages={pages} />}
        </div>
      </PopoverContent>
    </Popover>
  );
  return header && portal ? createPortal(content, portal) : content;
}
