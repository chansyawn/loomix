import { ChevronRightIcon, Gamepad2Icon } from "lucide-react";
import { useContext, useState } from "react";
import { Link } from "@tanstack/react-router";
import { activityLocation } from "../../location";
import { createPortal } from "react-dom";
import { m } from "@/paraglide/messages.js";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { useSidebar } from "@/features/site-shell/sidebar";
import { Button } from "@/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/components/dialog";
import { SheetBody, SheetContent, SheetHeader, SheetTitle } from "@/ui/components/sheet";
import { HangoutRewardList } from "./reward-list";

export function HangoutHeaderAction() {
  const target = useContext(HeaderActionsContext);
  return target && createPortal(<HangoutRewardsButton from="header" />, target);
}

type TriggerProps = { from: "header" | "islet" } | { from: "item"; itemId: number };

export function HangoutRewardsButton(props: TriggerProps) {
  const { isMobile } = useSidebar();
  const [open, setOpen] = useState(false);
  const title = m.hangout_rewards_title();
  const itemId = props.from === "item" ? props.itemId : undefined;
  const body = (
    <>
      <HangoutRewardList itemId={itemId} close={() => setOpen(false)} />
      <Link
        {...activityLocation("hangouts", { item: itemId })}
        onClick={() => setOpen(false)}
        className="control-row mt-3 inline-flex min-h-9 items-center gap-1 rounded-lg px-2 link-label"
      >
        {m.handbook_open()} <ChevronRightIcon className="size-4" aria-hidden />
      </Link>
    </>
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {props.from === "header" ? (
        <DialogTrigger render={<HeaderAction label={m.hangout_rewards()} />}>
          <Gamepad2Icon aria-hidden="true" />
        </DialogTrigger>
      ) : (
        <DialogTrigger
          render={
            <Button
              size="sm"
              className="-ms-2 h-auto min-h-7 w-fit max-w-full text-start wrap-anywhere whitespace-normal"
            />
          }
        >
          {props.from === "item" ? m.hangout_view_all() : m.hangout_view_rewards()}
          <ChevronRightIcon aria-hidden="true" data-icon="inline-end" />
        </DialogTrigger>
      )}
      {isMobile ? (
        <SheetContent side="bottom" className="max-h-[90dvh]">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <SheetBody>{body}</SheetBody>
        </SheetContent>
      ) : (
        <DialogContent className="grid-rows-[auto_minmax(0,1fr)] overflow-hidden sm:max-w-137">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="-mx-6 -mb-4 min-h-0 scroll-py-4 overflow-y-auto overscroll-contain px-6 pb-4">
            {body}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
