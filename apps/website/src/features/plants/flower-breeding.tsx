import { useState } from "react";
import { m } from "@/paraglide/messages.js";
import { ListChoiceSelect, ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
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
    <div className="group/chart @container/chart grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-y-4">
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
  const choices = {
    label,
    allLabel: m.scope_all(),
    options: targets.map(({ id, name }) => ({ value: String(id), label: name })),
    value: target ? String(target.id) : "",
    onChange: (next: string) => onChange(next ? Number(next) : undefined),
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="max-w-1/2 shrink-0 type-title wrap-anywhere">{label}</span>
      <div className="@container/targets min-w-0 flex-1">
        <div className="flex @sm/targets:hidden">
          <ListChoiceSelect {...choices} />
        </div>
        <div className="@max-sm/targets:hidden">
          <ListChoiceToggle {...choices} />
        </div>
      </div>
    </div>
  );
}
