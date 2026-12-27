import { m } from "@/paraglide/messages.js";
import type { ReactNode } from "react";
import { HandbookPopover } from "@/features/handbook/handbook-popover";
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
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 type-body text-muted-foreground">
      <span className="inline-flex min-w-0 items-center gap-1.5 font-medium wrap-anywhere text-foreground">
        {children}
      </span>
      <span className="min-w-0 wrap-anywhere">
        <span className="sr-only">{m.entry_category_prefix()}</span>
        {category}
      </span>
    </p>
  );
}

export function DetailFields({ groups }: { groups: readonly DetailFieldGroup[] }) {
  return groups.map((group, index) => {
    const fields = group.fields.filter(({ value }) =>
      Array.isArray(value) ? value.length > 0 : value != null && value !== "",
    );
    if (!fields.length) return null;
    return (
      <section
        key={group.anchor ?? index}
        id={group.anchor}
        aria-label={group.title}
        className="grid min-w-0 gap-1 not-first-of-type:border-t not-first-of-type:border-dashed not-first-of-type:pt-3"
      >
        {(!!group.guides?.length || !!group.handbook) && (
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="min-w-0 type-name wrap-anywhere">{group.title}</h2>
            <HandbookPopover subject={group.title} pages={group.guides}>
              {group.handbook}
            </HandbookPopover>
          </div>
        )}
        <DetailFieldList fields={fields} />
      </section>
    );
  });
}
