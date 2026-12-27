import { InfoIcon } from "lucide-react";
import { useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/components/dialog";

export function PageInstructions({ title, children }: { title: string; children: ReactNode }) {
  const header = useContext(HeaderActionsContext);
  if (!header) return null;
  return createPortal(
    <Dialog>
      <DialogTrigger
        render={
          <HeaderAction label={title}>
            <InfoIcon aria-hidden />
          </HeaderAction>
        }
      />
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div
          role="region"
          aria-label={title}
          tabIndex={0}
          className="-mx-3 min-w-0 overflow-y-auto overscroll-contain px-3 focus-visible:control-focus-inset"
        >
          {children}
        </div>
      </DialogContent>
    </Dialog>,
    header,
  );
}
