import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { use, type PointerEvent } from "react";
import { Badge } from "@/ui/components/badge";
import { RelationLinkState } from "./relation-link-state";

export const textLinkClass =
  "rounded-sm text-link underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-ring";

function clearTouchPress(event: PointerEvent<HTMLAnchorElement>) {
  delete event.currentTarget.dataset.touchPressed;
}

export const linkPressProps = {
  onPointerDown(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType === "touch") event.currentTarget.dataset.touchPressed = "";
  },
  onPointerUp: clearTouchPress,
  onPointerCancel: clearTouchPress,
};

export function EntryLink(props: LinkComponentProps<"a">) {
  const state = use(RelationLinkState);
  return <Link {...props} state={state} />;
}

export function TagLink({
  name,
  destination,
}: {
  name: string;
  destination?: LinkComponentProps<"a">;
}) {
  return (
    <Badge
      variant={destination ? "secondary" : "outline"}
      className="min-h-6 max-w-full wrap-anywhere whitespace-normal"
      render={destination && <Link {...destination} />}
    >
      {name}
    </Badge>
  );
}
