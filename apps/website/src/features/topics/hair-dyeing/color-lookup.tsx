import { useState } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { QualityFilter, TargetFilter } from "./filters";
import type { DyeingTopic } from "./model";
import { allColors, canPickRecipe, recipeName } from "./query";
import { CandidateShades, RecipeMaterials } from "./recipe-materials";
import styles from "./topic.module.css";

export function ColorLookup({ data }: { data: DyeingTopic }) {
  const [targetId, setTargetId] = useState<number | null>(data.targets[0]?.id ?? null);
  const [quality, setQuality] = useState<number | null>(null);
  const [choice, setChoice] = useState<string>();
  const target = data.targets.find((group) => group.id === targetId);
  const recipes = data.availableRecipes.filter((recipe) =>
    canPickRecipe(recipe, { ...allColors, targetId, quality }),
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
      <div className={styles.filters}>
        <TargetFilter data={data} value={targetId} allowAll={false} onChange={setTargetId} />
        <QualityFilter data={data} value={quality} onChange={setQuality} />
      </div>
      <div className="my-5 flex items-center gap-3">
        <SwatchFace shape="group" color={target.color} scaleOutline className="size-12" />
        <div className="grid gap-1">
          <h2 className="text-xl font-semibold">{target.name}</h2>
          <CandidateShades group={target} />
        </div>
      </div>
      {selected ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h3 className="font-semibold">
              可用配方{" "}
              <small className="font-normal text-muted-foreground">{recipes.length} 种</small>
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
          <Button variant="outline" size="sm" onClick={() => setQuality(null)}>
            查看全部品阶
          </Button>
        </Empty>
      )}
    </>
  );
}
