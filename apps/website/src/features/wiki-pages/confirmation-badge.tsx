import type { Confirmation } from "@loomix/schema/common";
import type { ReactNode } from "react";
import { InfoIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/ui/components/popover";

type Explanation = {
  subject: string;
  description: ReactNode;
};

export function ConfirmationBadge({
  status,
  kind = "number",
  ...explanation
}: Explanation & {
  status: Exclude<Confirmation["status"], "confirmed">;
  kind?: "number" | "rule";
}) {
  const label =
    status === "unresolved"
      ? m.confirmation_unresolved()
      : kind === "rule"
        ? m.confirmation_deduced()
        : m.confirmation_inferred();
  return <ExplanationBadge {...explanation} label={label} />;
}

export function ExplanationBadge({ label, subject, description }: Explanation & { label: string }) {
  const title = `${subject} · ${label}`;
  return (
    <Popover>
      <PopoverTrigger render={<Badge render={<button type="button" />} />} aria-label={title}>
        {label}
        <InfoIcon aria-hidden data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle className="sr-only">{title}</PopoverTitle>
        <PopoverDescription>
          <span className="wrap-anywhere hyphens-auto">{description}</span>
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
