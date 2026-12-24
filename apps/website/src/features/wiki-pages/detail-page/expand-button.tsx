import { ChevronDownIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";

export const relationPreviewCount = 12;

export function ExpandButton({
  label,
  contentId,
  expanded,
  remaining,
  onClick,
}: {
  label: string;
  contentId: string;
  expanded: boolean;
  remaining?: number;
  onClick: ComponentProps<typeof Button>["onClick"];
}) {
  const action = expanded ? m.collapse_group({ label }) : m.expand_all({ label });
  const extra = !expanded && remaining !== undefined ? `+${remaining}` : null;
  return (
    <Button
      type="button"
      size="sm"
      aria-controls={contentId}
      aria-expanded={expanded}
      aria-label={extra ? `${action} ${extra}` : action}
      onClick={onClick}
    >
      {expanded ? m.collapse() : m.expand()}
      {extra && <span className="tabular-nums">{extra}</span>}
      <ChevronDownIcon
        data-icon="inline-end"
        aria-hidden="true"
        className="group-aria-expanded/button:rotate-180"
      />
    </Button>
  );
}
