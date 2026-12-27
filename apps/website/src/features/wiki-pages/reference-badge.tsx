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

export function ReferenceBadge({
  subject,
  description,
}: {
  subject: string;
  description: ReactNode;
}) {
  const label = m.reference_label();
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
