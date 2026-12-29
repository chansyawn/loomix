import type { LinkComponentProps } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";
import { EntryLink } from "@/features/entry-relations/links";

export function HandbookLink({
  destination,
  label,
}: {
  destination: LinkComponentProps<"a">;
  label: string;
}) {
  return (
    <EntryLink {...destination} className="chapter-link gap-1.5 text-start hyphens-auto">
      {label}
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </EntryLink>
  );
}
