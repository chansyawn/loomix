import { Link, type LinkComponentProps } from "@tanstack/react-router";
import { use, type ReactNode } from "react";
import { cornerLink } from "@/features/wiki-pages/list-page/card-styles";
import { Badge } from "@/ui/components/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { RelationLinkState } from "./relation-link-state";

export function EntryLink(props: LinkComponentProps<"a">) {
  const state = use(RelationLinkState);
  return <Link {...props} state={state} />;
}

export function EntryIconLink({
  label,
  destination,
  className,
  children,
}: {
  label: string;
  destination: LinkComponentProps<"a">;
  className: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <EntryLink {...destination} aria-label={label} className={`${cornerLink} ${className}`} />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent sideOffset={8}>{label}</TooltipContent>
    </Tooltip>
  );
}

export function TagLink({
  name,
  destination,
}: {
  name: string;
  destination?: LinkComponentProps<"a">;
}) {
  return <Badge render={destination && <Link {...destination} />}>{name}</Badge>;
}
