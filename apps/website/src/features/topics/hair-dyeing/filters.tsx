import type { ReactNode } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { qualityBackgrounds, qualityNames } from "@/features/omnidex/quality";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import type { DyeingTopic } from "./model";
import { shortColorName, type MatrixPick, type MatrixSelection } from "./query";
import styles from "./topic.module.css";

function FilterRow({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  children: ReactNode;
}) {
  const selected = value?.toString() ?? "all";
  return (
    <div className={styles["filter-row"]}>
      <span>{label}</span>
      <ToggleGroup
        aria-label={label}
        variant="outline"
        size="sm"
        spacing={1}
        className="min-w-0 flex-wrap"
        value={[selected]}
        onValueChange={([next = selected]) => onChange(next === "all" ? null : Number(next))}
      >
        <ToggleGroupItem value="all">全部</ToggleGroupItem>
        {children}
      </ToggleGroup>
    </div>
  );
}

export function DyeingFilters({
  data,
  selection,
  onPick,
}: {
  data: DyeingTopic;
  selection: MatrixSelection;
  onPick: (pick: MatrixPick) => void;
}) {
  if (!data.targets.length && !data.qualities.length) return null;
  return (
    <div className={styles.filters}>
      {data.targets.length > 0 && (
        <FilterRow
          label="目标发色"
          value={selection.targetId}
          onChange={(groupId) => onPick({ kind: "target", groupId })}
        >
          {data.targets.map((group) => {
            const label = `反查${group.name}的配方`;
            return (
              <ToggleGroupItem
                key={group.id}
                value={String(group.id)}
                aria-label={label}
                title={label}
              >
                <SwatchFace shape="group" color={group.color} className="size-4" />
                {shortColorName(group.name)}
              </ToggleGroupItem>
            );
          })}
        </FilterRow>
      )}
      {data.qualities.length > 0 && (
        <FilterRow
          label="花材品阶"
          value={selection.quality}
          onChange={(quality) => onPick({ kind: "quality", quality })}
        >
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
      )}
    </div>
  );
}
