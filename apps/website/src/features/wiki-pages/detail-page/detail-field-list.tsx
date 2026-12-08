import { cn } from "@/ui/lib/utils";
import type { DetailField } from "./field-model";
import { FieldValue } from "./field-value";

export function DetailFieldList({
  fields,
  maxColumns,
}: {
  fields: readonly DetailField[];
  maxColumns?: 1 | 2;
}) {
  return (
    <dl
      className={cn(
        "grid min-w-0 grid-cols-[fit-content(6rem)_minmax(0,1fr)] gap-x-3 gap-y-1",
        fields.length > 1 &&
          maxColumns !== 1 &&
          "@min-[32rem]/detail-fields:grid-cols-[repeat(2,fit-content(6rem)_minmax(0,1fr))]",
        fields.length > 2 &&
          maxColumns === undefined &&
          "@min-[50rem]/detail-fields:grid-cols-[repeat(3,fit-content(6rem)_minmax(0,1fr))]",
      )}
    >
      {fields.map((field) => {
        const { label, anchor, fullWidth } = field;
        return (
          <div
            key={anchor ?? label}
            id={anchor}
            className={cn(
              "col-span-2 grid min-w-0 grid-cols-subgrid items-start",
              !fullWidth &&
                fields.length > 1 &&
                maxColumns === undefined &&
                ((typeof field.value === "string" && field.value.length > 18) ||
                  (field.kind === "textList"
                    ? field.value.join(field.separator).length > 18
                    : Array.isArray(field.value) && field.value.length > 2)) &&
                "@min-[32rem]/detail-fields:col-span-4",
              fullWidth && "col-span-full",
              field.startRow && "col-start-1",
            )}
          >
            <dt id={anchor && `${anchor}-heading`} className="py-1 text-xs/6 text-muted-foreground">
              {label}
            </dt>
            <dd className="col-start-2 -col-end-1 min-h-8 min-w-0 text-sm/6 wrap-anywhere">
              <FieldValue field={field} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
