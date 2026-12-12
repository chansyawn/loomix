import { m } from "@/paraglide/messages.js";
import { useState, type ReactNode } from "react";
import { InfoIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { DetailFieldList } from "./detail-field-list";
import type { DetailFieldGroup } from "./field-model";
export type { DetailField, DetailFieldGroup } from "./field-model";

export function DetailTitleMetadata({
  id,
  category,
  children,
}: {
  id: number;
  category: string;
  children: ReactNode;
}) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <span className="min-w-0 font-medium wrap-anywhere text-foreground">{children}</span>
      <span aria-hidden="true">·</span>
      <span className="min-w-0 wrap-anywhere">
        <span className="sr-only">{m.entry_category_prefix()}</span>
        {category}
      </span>
      <span aria-hidden="true">·</span>
      <span className="tabular-nums">
        <span className="sr-only">{m.entry_number_prefix()}</span>#{id}
      </span>
    </p>
  );
}

export function TitleHint({ title, hint }: { title: string; hint: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        aria-label={m.field_explanation({ title })}
        closeOnClick={false}
        onClick={() => setOpen(true)}
        render={<Button variant="ghost" size="icon-xs" />}
      >
        <InfoIcon aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

export function DetailFields({ groups }: { groups: readonly DetailFieldGroup[] }) {
  return groups.map((group) => {
    const fields = group.fields.filter(({ value }) =>
      Array.isArray(value) ? value.length > 0 : value != null && value !== "",
    );
    if (!fields.length) return null;
    return (
      <section
        key={group.title}
        id={group.anchor}
        aria-label={group.title}
        className="grid min-w-0 gap-1 first-of-type:border-t first-of-type:pt-3"
      >
        <div className="flex items-start gap-1 pt-1 text-muted-foreground">
          <h2 className="text-sm font-medium">{group.title}</h2>
          {group.titleHint && <TitleHint title={group.title} hint={group.titleHint} />}
        </div>
        <DetailFieldList fields={fields} maxColumns={group.maxColumns} />
      </section>
    );
  });
}
