import { useState, type ReactNode } from "react";
import { InfoIcon } from "lucide-react";
import { Button } from "@/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip";
import { cn } from "@/ui/lib/utils";
import { FieldValue } from "./field-value";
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
        <span className="sr-only">类别：</span>
        {category}
      </span>
      <span aria-hidden="true">·</span>
      <span className="tabular-nums">
        <span className="sr-only">编号：</span>#{id}
      </span>
    </p>
  );
}

export function TitleHint({ title, hint }: { title: string; hint: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        aria-label={`${title}说明`}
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
    const compact = fields.length === 1;
    return (
      <section
        key={group.title}
        id={group.anchor}
        aria-label={group.title}
        className={cn(
          "grid min-w-0 gap-x-4 gap-y-1 border-t pt-2",
          compact && "@min-[27rem]/detail-fields:grid-cols-[auto_minmax(0,1fr)]",
        )}
      >
        <div className="flex items-start gap-1 pt-1 text-muted-foreground">
          <h2 className="text-sm font-medium">{group.title}</h2>
          {group.titleHint && <TitleHint title={group.title} hint={group.titleHint} />}
        </div>
        <FieldList fields={fields} maxColumns={group.maxColumns} />
      </section>
    );
  });
}

function FieldList({ fields, maxColumns }: Pick<DetailFieldGroup, "fields" | "maxColumns">) {
  return (
    <dl
      className={cn(
        "grid min-w-0 grid-cols-[fit-content(6rem)_minmax(0,1fr)] gap-x-3 gap-y-1",
        fields.length > 1 &&
          "@min-[32rem]/detail-fields:grid-cols-[repeat(2,fit-content(6rem)_minmax(0,1fr))]",
        fields.length > 2 &&
          maxColumns !== 2 &&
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
                !maxColumns &&
                ((typeof field.value === "string" && field.value.length > 18) ||
                  (Array.isArray(field.value) && field.value.length > 2)) &&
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
