import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { DetailFieldList } from "./detail-field-list";
import type { DetailFieldGroup } from "./field-model";
export type { DetailField, DetailFieldGroup } from "./field-model";

export function DetailTitleMetadata({
  category,
  children,
}: {
  category: ReactNode;
  children: ReactNode;
}) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 type-body text-muted-foreground">
      <span className="min-w-0 font-medium wrap-anywhere text-foreground">{children}</span>
      <span aria-hidden="true">·</span>
      <span className="min-w-0 wrap-anywhere">
        <span className="sr-only">{m.entry_category_prefix()}</span>
        {category}
      </span>
    </p>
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
        className="grid min-w-0 gap-1 not-first-of-type:border-t not-first-of-type:pt-3"
      >
        {group.titleHint && <p className="type-caption text-muted-foreground">{group.titleHint}</p>}
        <DetailFieldList fields={fields} />
      </section>
    );
  });
}
