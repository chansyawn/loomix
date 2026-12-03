import type { ReactNode } from "react";
import { SwatchFace } from "@/features/omnidex/dress-up/swatch-face";
import { qualityBackgrounds, qualityNames } from "@/features/omnidex/quality";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { DyeingTool } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import { shortColorName } from "@loomix/schema/website-views/tools/hair-dyeing/query";

export function LookupFilters({ children }: { children: ReactNode }) {
  return <div className="mb-6 grid gap-2.5">{children}</div>;
}

function FilterRow({
  label,
  value,
  onChange,
  children,
  allowAll = true,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  children: ReactNode;
  allowAll?: boolean;
}) {
  const selected = value?.toString() ?? "all";
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="flex-none text-xs/8 font-medium text-muted-foreground">{label}</span>
      <ToggleGroup
        aria-label={label}
        className="min-w-0 flex-wrap"
        value={[selected]}
        onValueChange={([next]) => {
          if (next !== undefined) onChange(next === "all" ? null : Number(next));
        }}
      >
        {allowAll && <ToggleGroupItem value="all">全部</ToggleGroupItem>}
        {children}
      </ToggleGroup>
    </div>
  );
}

export function TargetFilter({
  data,
  value,
  onChange,
  allowAll,
}: {
  data: DyeingTool;
  value: number | null;
  onChange: (id: number | null) => void;
  allowAll?: boolean;
}) {
  if (!data.targets.length) return null;
  return (
    <FilterRow label="目标发色" value={value} onChange={onChange} allowAll={allowAll}>
      {data.targets.map((group) => {
        const label = `反查${group.name}的配方`;
        return (
          <ToggleGroupItem key={group.id} value={String(group.id)} aria-label={label} title={label}>
            <SwatchFace shape="group" color={group.color} scaleOutline className="size-4" />
            {shortColorName(group.name)}
          </ToggleGroupItem>
        );
      })}
    </FilterRow>
  );
}

export function QualityFilter({
  data,
  value,
  onChange,
}: {
  data: DyeingTool;
  value: number | null;
  onChange: (quality: number | null) => void;
}) {
  if (!data.qualities.length) return null;
  return (
    <FilterRow label="花材品阶" value={value} onChange={onChange}>
      {data.qualities.map((quality) => (
        <ToggleGroupItem key={quality} value={String(quality)}>
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ background: qualityBackgrounds[quality] }}
          />
          {qualityNames[quality]}
        </ToggleGroupItem>
      ))}
    </FilterRow>
  );
}
