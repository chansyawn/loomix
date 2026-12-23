import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { ChevronRightIcon, PlusIcon } from "lucide-react";
import { ResourceImage } from "@/features/resources/resource-image";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { RarityFilter, TargetPalette } from "./filters";
import { recipeCombinationCount, type DyeRecipe, type HairDyeingData } from "./model";
import { flowersForRarity, matchesRarity, recipeKey, recipeName, recipeTags } from "./query";
import { RecipeWorkspace, ResultCount } from "./recipe-materials";

function RecipeIllustration({
  data,
  recipe,
  rarity,
}: {
  data: HairDyeingData;
  recipe: DyeRecipe;
  rarity: number | null;
}) {
  const tags = recipeTags(recipe);
  return (
    <span aria-hidden="true" className="flex w-24 shrink-0 items-center justify-center gap-0.5">
      {tags.map((tag, index) => {
        const flowers = flowersForRarity(data.flowersByColor.get(tag) ?? [], rarity);
        const sample = flowers[index === 1 && tag === tags[0] ? 1 : 0];
        return (
          <span className="flex items-center gap-0.5" key={index}>
            {index > 0 && <PlusIcon className="size-3 text-muted-foreground" />}
            <ResourceImage
              image={sample?.image ?? null}
              variant="sticker"
              alt=""
              className="size-10"
            />
          </span>
        );
      })}
    </span>
  );
}

export function ColorLookup({ data }: { data: HairDyeingData }) {
  const [targetId, setTargetId] = useState<number | null>(data.targets[0]?.id ?? null);
  const [rarity, setRarity] = useState<number | null>(null);
  const [choice, setChoice] = useState<string>();
  const target = data.targets.find((group) => group.id === targetId);
  const recipes = data.availableRecipes.filter(
    (recipe) => recipe.group?.id === targetId && matchesRarity(recipe, rarity),
  );
  const selected = recipes.find((recipe) => recipeKey(recipe) === choice) ?? recipes[0];
  if (!target)
    return (
      <Empty>
        <EmptyDescription>{m.no_hair_colors()}</EmptyDescription>
      </Empty>
    );
  return (
    <RecipeWorkspace data={data} group={target} recipe={selected} rarity={rarity}>
      {(showResult) => (
        <>
          <div className="flex shrink-0 items-center justify-between gap-2">
            <h2 className="type-title wrap-anywhere">{m.target_hair_color()}</h2>
            <RarityFilter data={data} value={rarity} onChange={setRarity} />
          </div>
          <TargetPalette data={data} value={targetId} onChange={setTargetId} />
          <h2 className="flex shrink-0 flex-wrap items-baseline gap-x-2 border-t border-dashed pt-3 type-title">
            {m.available_recipes()} <ResultCount count={recipes.length} />
          </h2>
          {selected ? (
            <div
              className="grid min-h-32 auto-rows-max content-start gap-1 overflow-y-auto"
              key={`${target.id}:${rarity}`}
            >
              {recipes.map((recipe) => {
                const key = recipeKey(recipe);
                return (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={recipe === selected}
                    onClick={() => {
                      setChoice(key);
                      showResult();
                    }}
                    className="control-row flex min-h-15 min-w-0 items-center gap-2 rounded-2xl px-2 py-1.5 text-start focus-visible:control-focus-inset"
                  >
                    <RecipeIllustration data={data} recipe={recipe} rarity={rarity} />
                    <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 wrap-anywhere">
                      <span className="type-name">{recipeName(data, recipe)}</span>
                      <span className="type-caption text-muted-foreground tabular-nums">
                        {m.dye_combination_count({
                          count: recipeCombinationCount(data, recipe, rarity),
                        })}
                      </span>
                    </span>
                    <ChevronRightIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <Empty>
              <EmptyDescription>{m.no_recipes_for_rarity()}</EmptyDescription>
              <Button size="sm" onClick={() => setRarity(null)}>
                {m.all_rarities()}
              </Button>
            </Empty>
          )}
        </>
      )}
    </RecipeWorkspace>
  );
}
