import { useLayoutEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages.js";
import { ListChoiceSelect } from "@/features/wiki-pages/list-page/choice-filter";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { FlowerBreedingGraph } from "./flower-breeding-graph";
import { FlowerBreedingViewport } from "./flower-breeding-viewport";
import { flowerLineage, type Flower } from "./flower-lineage";
import type { FlowerBreedingSeries } from "./model";

export const flowerBreedingSectionId = "flower-breeding";

export function FlowerBreeding({
  series,
  currentId,
}: {
  series: FlowerBreedingSeries[];
  currentId?: number;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {series.map((group) => (
        <DetailBreeding key={`${group.id}:${currentId}`} group={group} currentId={currentId} />
      ))}
    </div>
  );
}

function DetailBreeding({ group, currentId }: { group: FlowerBreedingSeries; currentId?: number }) {
  const [targetId, setTargetId] = useState<number>();
  return (
    <FlowerBreedingChart
      group={group}
      currentId={currentId}
      targetId={targetId}
      onTargetChange={setTargetId}
    />
  );
}

export function FlowerBreedingChart({
  group,
  currentId,
  targetId,
  onTargetChange,
}: {
  group: FlowerBreedingSeries;
  currentId?: number;
  targetId?: number;
  onTargetChange: (id?: number) => void;
}) {
  const lineage = flowerLineage(group, targetId);
  if (!lineage) return <p className="type-body text-muted-foreground">{m.no_breeding_recipes()}</p>;
  const { recipes, targets, target } = lineage;
  const filtered = { ...group, recipes };
  return (
    <div className="group/chart grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-y-4">
      <FlowerTargets targets={targets} target={target} onChange={onTargetChange} />
      <FlowerBreedingViewport
        key={`${group.id}:${target?.id}`}
        series={filtered}
        label={m.flower_tree({ name: target?.name ?? group.name })}
      >
        {(layout) => (
          <FlowerBreedingGraph
            group={filtered}
            currentId={currentId}
            targetId={target?.id}
            layout={layout}
          />
        )}
      </FlowerBreedingViewport>
    </div>
  );
}

function FlowerTargets({
  targets,
  target,
  onChange,
}: {
  targets: Flower[];
  target?: Flower;
  onChange: (id?: number) => void;
}) {
  const label = m.target_flower_color();
  const value = target ? String(target.id) : "";
  const options = targets.map(({ id, name }) => ({ value: String(id), label: name }));
  const select = (next: string) => onChange(next ? Number(next) : undefined);
  const available = useRef<HTMLDivElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(true);
  useLayoutEffect(() => {
    const space = available.current;
    const row = choices.current;
    if (!space || !row) return;
    const measure = () => setCollapsed(row.offsetWidth > space.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(space);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="max-w-1/2 shrink-0 type-title wrap-anywhere">{label}</span>
      <div ref={available} className="relative flex min-w-0 flex-1">
        <div className={collapsed ? "invisible absolute inset-0 overflow-clip" : undefined}>
          <ToggleGroup
            ref={choices}
            aria-label={label}
            value={[value || "all"]}
            className="w-max"
            onValueChange={([next]) => {
              if (next !== undefined) select(next === "all" ? "" : next);
            }}
          >
            <ToggleGroupItem value="all">{m.scope_all()}</ToggleGroupItem>
            {options.map((option) => (
              <ToggleGroupItem key={option.value} value={option.value}>
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
        {collapsed && (
          <ListChoiceSelect
            label={label}
            allLabel={m.scope_all()}
            options={options}
            value={value}
            onChange={select}
          />
        )}
      </div>
    </div>
  );
}
