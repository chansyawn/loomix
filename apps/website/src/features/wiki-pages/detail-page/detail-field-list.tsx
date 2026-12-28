import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";
import { HintTooltip } from "@/ui/components/tooltip";
import type { DetailField } from "./field-model";
import { FieldValue } from "./field-value";

function spansRow(field: DetailField) {
  if (field.wide !== undefined) return field.wide;
  if (field.kind === "entries") return field.value.length > 1 || Boolean(field.note);
  return field.kind === "textList" || field.kind === "inlineEntries";
}

function fieldRows(fields: readonly DetailField[]) {
  const rows: DetailField[][] = [];
  for (const field of fields) {
    const last = rows.at(-1);
    if (last?.length === 1 && !spansRow(last[0]) && !spansRow(field)) last.push(field);
    else rows.push([field]);
  }
  return rows;
}

export function DetailRow({
  label,
  anchor,
  highlightAnchor,
  children,
  paired = false,
}: {
  label: ReactNode;
  anchor?: string;
  highlightAnchor?: boolean;
  paired?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      id={anchor}
      data-anchor-highlight={highlightAnchor ? "" : undefined}
      className={cn(
        "col-span-full grid min-w-0 grid-cols-[min(5rem,26cqi)_minmax(0,1fr)] items-start gap-x-2.5",
        paired && "@min-[30rem]/detail-fields:col-span-1",
      )}
    >
      <dt
        id={anchor && `${anchor}-heading`}
        className="min-h-8 content-center py-1.5 type-caption text-balance wrap-anywhere hyphens-auto text-muted-foreground"
      >
        {label}
      </dt>
      <dd className="min-h-8 min-w-0 content-center type-body wrap-anywhere hyphens-auto">
        {children}
      </dd>
    </div>
  );
}

export function DetailFieldList({ fields }: { fields: readonly DetailField[] }) {
  return (
    <dl className="@container/detail-fields grid min-w-0 grid-cols-2 gap-x-5 gap-y-1">
      {fieldRows(fields).flatMap((row, rowIndex) =>
        row.map((field, columnIndex) => (
          <DetailRow
            key={field.anchor ?? `${rowIndex}-${columnIndex}`}
            anchor={field.anchor}
            highlightAnchor={field.highlightAnchor}
            label={
              field.hint ? <HintTooltip label={field.label} content={field.hint} /> : field.label
            }
            paired={row.length === 2}
          >
            <FieldValue field={field} />
          </DetailRow>
        )),
      )}
    </dl>
  );
}
