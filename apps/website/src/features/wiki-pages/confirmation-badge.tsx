import type { Confirmation } from "@loomix/schema/common";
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

export function ConfirmationBadge({
  status,
  subject,
  description,
}: {
  status: Exclude<Confirmation["status"], "confirmed">;
  subject: string;
  description: string;
}) {
  const label = status === "inferred" ? m.confirmation_inferred() : m.confirmation_unresolved();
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
