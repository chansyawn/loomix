import { cn } from "@/ui/lib/utils";
import type { DetailField } from "./field-model";
import { FieldValue } from "./field-value";

function fieldWidth(field: DetailField) {
  if (field.width) return field.width;
  return field.kind === "textList" || field.kind === "entries" || field.kind === "inlineEntries"
    ? "wide"
    : "normal";
}

function fieldRows(fields: readonly DetailField[]) {
  const rows: DetailField[][] = [];
  let pending: DetailField[] = [];
  for (const field of fields) {
    if (fieldWidth(field) === "wide") {
      rows.push([field]);
      pending = [];
    } else {
      if (!pending.length) rows.push(pending);
      pending.push(field);
    }
  }
  return rows;
}

export function DetailFieldList({ fields }: { fields: readonly DetailField[] }) {
  return (
    <div className="grid min-w-0 gap-1">
      {fieldRows(fields).map((row) => (
        <dl
          key={row[0].anchor ?? row[0].label}
          className={cn(
            "grid min-w-0 grid-cols-1 gap-x-5 gap-y-1",
            row.length > 1 && "@min-[30rem]/detail-fields:grid-cols-2",
            row.length >= 3 &&
              row.every((field) => fieldWidth(field) === "compact") &&
              "@min-[48rem]/detail-fields:grid-cols-3",
          )}
        >
          {row.map((field) => {
            const { label, anchor } = field;
            return (
              <div
                key={anchor ?? label}
                id={anchor}
                className="grid min-w-0 grid-cols-[min(5.5rem,28cqi)_minmax(0,1fr)] items-start gap-x-3"
              >
                <dt
                  id={anchor && `${anchor}-heading`}
                  className="min-h-8 content-center py-1.5 type-caption wrap-anywhere text-muted-foreground"
                >
                  {label}
                </dt>
                <dd className="col-start-2 -col-end-1 min-h-8 min-w-0 content-center type-body wrap-anywhere">
                  <FieldValue field={field} />
                </dd>
              </div>
            );
          })}
        </dl>
      ))}
    </div>
  );
}
