import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { use } from "react";
import { Badge } from "@/ui/components/badge";
import { RelationLinkState } from "./relation-link-state";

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
      data-static-entry={!destination || undefined}
      render={destination && <Link {...destination} />}
    >
      {name}
    </Badge>
  );
}
