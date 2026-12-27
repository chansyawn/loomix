import type { LinkComponentProps } from "@tanstack/react-router";
import { BookOpenIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { EntryLink } from "@/features/entry-relations/links";

export function HandbookLink({
  destination,
  label,
  preview,
}: {
  destination: LinkComponentProps<"a">;
  label: string;
  preview?: ReactNode;
}) {
  return (
    <EntryLink {...destination} className="chapter-link gap-1.5 text-start hyphens-auto">
      {preview ?? <BookOpenIcon aria-hidden className="size-4 shrink-0" />}
      {label}
      <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
    </EntryLink>
  );
}
