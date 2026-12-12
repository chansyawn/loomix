import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { SwatchFace } from "@/features/clothing/swatch-face";
import { Button } from "@/ui/components/button";
import { Empty, EmptyDescription } from "@/ui/components/empty";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { RarityFilter, TargetFilter } from "./filters";
import { LookupFilters } from "./layout";
import type { HairDyeingData } from "./model";
import { matchesRarity, recipeKey, recipeName } from "./query";
import { CandidateShades, RecipeMaterials, ResultCount } from "./recipe-materials";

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
    <>
      <LookupFilters>
        <TargetFilter data={data} value={targetId} allowAll={false} onChange={setTargetId} />
        <RarityFilter data={data} value={rarity} onChange={setRarity} />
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
              {m.available_recipes()} <ResultCount count={recipes.length} />
            </h3>
            <ToggleGroup
              aria-label={m.available_recipes()}
              className="max-w-full flex-wrap"
              value={[recipeKey(selected)]}
              onValueChange={([next]) => {
                if (next) setChoice(next);
              }}
            >
              {recipes.map((recipe) => {
                const key = recipeKey(recipe);
                return (
                  <ToggleGroupItem key={key} value={key}>
                    {recipeName(data, recipe)}
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
          </div>
          <RecipeMaterials data={data} recipe={selected} rarity={rarity} />
        </>
      ) : (
        <Empty>
          <EmptyDescription>{m.no_recipes_for_rarity()}</EmptyDescription>
          <Button variant="secondary" size="sm" onClick={() => setRarity(null)}>
            {m.all_rarities()}
          </Button>
        </Empty>
      )}
    </>
  );
}
