import { InfoIcon } from "lucide-react";
import { useContext } from "react";
import { createPortal } from "react-dom";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import { Dialog, DialogOverlay, DialogPortal, DialogTrigger } from "@/ui/components/dialog";
import type { LocalGuide } from "./guide-content";
import type { GuideTarget } from "./guide-pages";
import { GuideTopics } from "./guide-topics";

type GuideDialogProps = {
  pages?: readonly GuideTarget[];
  local?: LocalGuide;
} & (
  | { header: true; title?: string; subject?: never }
  | { header?: false; subject: string; title?: never }
);

export function GuideDialog({ header, subject, title, pages = [], local }: GuideDialogProps) {
  const portal = useContext(HeaderActionsContext);
  if (header && !portal) return null;
  if (!pages.length && !local) return null;
  const heading = subject ?? title ?? local?.title ?? m.game_guide();
  const label = subject && !local ? `${subject} · ${m.game_guide()}` : heading;
  const dialog = (
    <Dialog>
      <DialogTrigger
        aria-label={label}
        render={
          header ? (
            <HeaderAction label={label} iconOnly={!title && !local}>
              <InfoIcon aria-hidden />
            </HeaderAction>
          ) : (
            <Button
              size="sm"
              iconOnly
              title={label}
              className="relative shrink-0 after:absolute after:-inset-1"
            >
              <InfoIcon aria-hidden />
            </Button>
          )
        }
      />
      <DialogPortal>
        <DialogOverlay />
        <GuideTopics heading={heading} local={local} pages={pages} />
      </DialogPortal>
    </Dialog>
  );
  return header && portal ? createPortal(dialog, portal) : dialog;
}
