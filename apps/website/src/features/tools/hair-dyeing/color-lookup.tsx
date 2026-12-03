import { useState } from "react";
import { SwatchFace } from "@/features/omnidex/dress-up/swatch-face";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { LookupFilters, QualityFilter, TargetFilter } from "@/features/tools/hair-dyeing/filters";
import type { DyeingTool } from "@loomix/schema/website-views/tools/hair-dyeing/model";
import { matchesQuality, recipeName } from "@loomix/schema/website-views/tools/hair-dyeing/query";
import {
  CandidateShades,
  RecipeMaterials,
  ResultCount,
} from "@/features/tools/hair-dyeing/recipe-materials";

export function ColorLookup({ data }: { data: DyeingTool }) {
  const [targetId, setTargetId] = useState<number | null>(data.targets[0]?.id ?? null);
  const [quality, setQuality] = useState<number | null>(null);
  const [choice, setChoice] = useState<string>();
  const target = data.targets.find((group) => group.id === targetId);
  const recipes = data.availableRecipes.filter(
    (recipe) => recipe.group?.id === targetId && matchesQuality(recipe, quality),
  );
  const selected = recipes.find((recipe) => recipeName(recipe) === choice) ?? recipes[0];
  if (!target)
    return (
      <Empty>
        <EmptyDescription>暂无可用发色</EmptyDescription>
      </Empty>
    );
  return (
    <>
      <LookupFilters>
        <TargetFilter data={data} value={targetId} allowAll={false} onChange={setTargetId} />
        <QualityFilter data={data} value={quality} onChange={setQuality} />
      </LookupFilters>
      <div className="mb-5 flex items-center gap-3">
        <SwatchFace shape="group" color={target.color} scaleOutline className="size-14 shrink-0" />
        <div className="grid min-w-0 gap-1">
          <h2 className="font-heading text-2xl/tight font-semibold">{target.name}</h2>
          <CandidateShades group={target} />
        </div>
      </div>
      {selected ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-semibold">
              可用配方 <ResultCount count={recipes.length} />
            </h3>
            <ToggleGroup
              aria-label="可用配方"
              className="max-w-full flex-wrap"
              value={[recipeName(selected)]}
              onValueChange={([next]) => {
                if (next) setChoice(next);
              }}
            >
              {recipes.map((recipe) => {
                const name = recipeName(recipe);
                return (
                  <ToggleGroupItem key={name} value={name}>
                    {name}
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
          </div>
          <RecipeMaterials data={data} recipe={selected} quality={quality} />
        </>
      ) : (
        <Empty>
          <EmptyDescription>当前品阶没有可用配方</EmptyDescription>
          <Button variant="secondary" size="sm" onClick={() => setQuality(null)}>
            查看全部品阶
          </Button>
        </Empty>
      )}
    </>
  );
}
