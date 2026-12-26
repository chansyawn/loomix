import { m } from "@/paraglide/messages.js";
import { flowerBreedingLocation } from "@/features/flowers/search";
import { ExplanationBadge } from "@/features/wiki-pages/confirmation-badge";
import { DetailChapter, type DetailHeading } from "@/features/wiki-pages/detail-page/chapter";
import { useReadingState } from "@/features/wiki-pages/detail-page/reading-state";
import { ListChoiceSelect, ListChoiceToggle } from "@/features/wiki-pages/list-page/choice-filter";
import { cn } from "@/ui/lib/utils";
import { limitedSourceProducts } from "./flower-breeding-series";
import { FlowerBreedingGraph } from "./flower-breeding-graph";
import { flowerBreedingLayout } from "./flower-breeding-layout";
import { FlowerBreedingViewport } from "./flower-breeding-viewport";
import { flowerLineage, type Flower } from "./flower-lineage";
import type { FlowerBreedingSeries } from "./model";

export function FlowerBreedingChapter({
  heading,
  group,
  currentId,
}: {
  heading: DetailHeading;
  group: FlowerBreedingSeries;
  currentId?: number;
}) {
  const [targetId, setTargetId] = useReadingState("breedingTarget", undefined, String(group.id));
  return (
    <DetailChapter
      {...heading}
      link={{
        label: m.open_breeding_tool(),
        destination: flowerBreedingLocation(group.id, targetId),
      }}
    >
      <FlowerBreedingChart
        group={group}
        currentId={currentId}
        targetId={targetId}
        onTargetChange={setTargetId}
      />
    </DetailChapter>
  );
}

export function FlowerBreedingChart({
  group,
  tool = false,
  currentId,
  targetId,
  onTargetChange,
}: {
  group: FlowerBreedingSeries;
  tool?: boolean;
  currentId?: number;
  targetId?: number;
  onTargetChange: (id?: number) => void;
}) {
  const lineage = flowerLineage(group, targetId);
  if (!lineage) return <p className="type-body text-muted-foreground">{m.no_breeding_recipes()}</p>;
  const { recipes, targets, target } = lineage;
  const filtered = { ...group, recipes };
  const layout = flowerBreedingLayout(filtered);
  // 路由会在同名滚动区域之间传递位置，工具和不同详情的视野应各自恢复。
  const source = tool ? "tool" : (currentId ?? "series");
  const viewportId = `flower-breeding-${source}-${group.id}-${target?.id ?? "all"}`;
  return (
    <div
      className={cn(
        "group/chart @container/chart grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-y-4",
        tool && "min-h-0 grid-rows-[auto_minmax(0,1fr)]",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <FlowerTargets targets={targets} target={target} onChange={onTargetChange} />
        <ExplanationBadge
          label={m.breeding_source()}
          subject={m.breeding_recipe()}
          description={
            <>
              {m.breeding_source_hint()}
              {recipes.some(({ productItemId }) => limitedSourceProducts.has(productItemId)) && (
                <span className="mt-2 block">{m.breeding_sparse_sources()}</span>
              )}
              <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <a
                  className="inline-link"
                  href="https://gamewith.ai/petitplanet/zh-hans/articles/flower-guide"
                  target="_blank"
                  rel="noreferrer"
                >
                  GameWith
                </a>
                <a
                  className="inline-link"
                  href="https://tooltip.gg/petit-planet/guides/flower-breeding/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Tooltip.GG
                </a>
              </span>
            </>
          }
        />
      </div>
      {layout ? (
        <FlowerBreedingViewport
          key={viewportId}
          id={viewportId}
          layout={layout}
          tool={tool}
          targetId={target?.id}
          label={m.flower_tree({ name: target?.name ?? group.name })}
        >
          <FlowerBreedingGraph
            group={filtered}
            currentId={currentId}
            targetId={target?.id}
            layout={layout}
          />
        </FlowerBreedingViewport>
      ) : (
        <p className="col-span-full type-body text-muted-foreground">{m.breeding_graph_error()}</p>
      )}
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
    <div className="flex min-w-0 flex-1 basis-56 items-center gap-2">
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
