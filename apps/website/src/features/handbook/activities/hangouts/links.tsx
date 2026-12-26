import { Link } from "@tanstack/react-router";
import { ChevronRightIcon, Gamepad2Icon } from "lucide-react";
import { useContext } from "react";
import { createPortal } from "react-dom";
import { EntryLink } from "@/features/entry-relations/links";
import { HeaderAction } from "@/features/site-shell/header-action";
import { HeaderActionsContext } from "@/features/site-shell/header-actions";
import { m } from "@/paraglide/messages.js";
import { activityLocation } from "../../location";

export function HangoutHeaderAction() {
  const header = useContext(HeaderActionsContext);
  if (!header) return null;
  return createPortal(
    <HeaderAction
      label={m.hangout_rewards()}
      nativeButton={false}
      role="link"
      render={<Link {...activityLocation("hangouts")} />}
    >
      <Gamepad2Icon aria-hidden />
    </HeaderAction>,
    header,
  );
}

export function HangoutRewardsLink({ label }: { label: string }) {
  return (
    <EntryLink
      {...activityLocation("hangouts")}
      className="control-row -ms-2 inline-flex min-h-8 max-w-full items-center gap-1 rounded-lg px-2 link-label focus-visible:control-focus-inset"
    >
      {label}
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </EntryLink>
  );
}
