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
import styles from "./reference-badge.module.css";
import type { ReferenceNote } from "./reference-notes";

export function ReferenceBadge({ subject, note }: { subject: string; note: ReferenceNote }) {
  const label = m.reference_label();
  const title = `${subject} · ${label}`;
  return (
    <Popover>
      <PopoverTrigger
        render={<Badge className={styles.reference} render={<button type="button" />} />}
        aria-label={title}
      >
        <InfoIcon aria-hidden data-icon="inline-start" />
        {label}
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle className="sr-only">{title}</PopoverTitle>
        <PopoverDescription>
          <span className="wrap-anywhere hyphens-auto">{note.description}</span>
          {note.sources && (
            <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {note.sources.map(({ name, url }) => (
                <a key={url} className="inline-link" href={url} target="_blank" rel="noreferrer">
                  {name}
                </a>
              ))}
            </span>
          )}
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
