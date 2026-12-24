import { m } from "@/paraglide/messages.js";
import { ToolWorkspace } from "@/features/wiki-pages/tool-workspace";
import { ToggleGroup, ToggleGroupItem } from "@/ui/components/toggle-group";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { cn } from "@/ui/lib/utils";
import type { DyeRecipe, HairDyeingData, MatchedFlower } from "./model";
import { GroupName, MatchColor, RecipeColors, ResultCount, ShadeSamples } from "./palette";
import { DyeFormula, FlowerChoice, FlowerSampleLink, revealSelection } from "./recipe-materials";
import {
  chooseFlower,
  chooseRecipe,
  recipeKey,
  type DyeSelection,
  type FlowerSlot,
} from "./selection";

export function ColorLookup({
  data,
  selection,
  onChange,
}: {
  data: HairDyeingData;
  selection: DyeSelection;
  onChange: (value: DyeSelection) => void;
}) {
  const { first, second, recipe } = selection;
  const { group } = recipe;
  const recipes = data.availableRecipes.filter((item) => item.group.id === group.id);
  function select(next: DyeRecipe) {
    onChange(chooseRecipe(data, next, selection));
  }
  function materials(slot: FlowerSlot, chosen: MatchedFlower, other?: MatchedFlower) {
    const flowers = data.flowersByColor.get(chosen.tag)!.filter(({ id }) => id !== other?.id);
    return (
      <section className="flex min-h-0 min-w-0 flex-col gap-1" key={chosen.tag + slot}>
        <h4 className="flex shrink-0 flex-wrap items-center gap-x-2 px-2 type-name">
          <MatchColor data={data} tag={chosen.tag} />
          <ResultCount count={flowers.length} />
        </h4>
        <div
          ref={revealSelection}
          className={cn(
            "relative grid min-h-0 auto-rows-max gap-1 overflow-y-auto",
            !second && "grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))]",
          )}
        >
          {flowers.map((flower) => (
            <FlowerChoice
              key={flower.id}
              flower={flower}
              selected={flower.id === chosen.id}
              onSelect={() => onChange(chooseFlower(data, selection, slot, flower))}
            />
          ))}
        </div>
      </section>
    );
  }
  return (
    <ToolWorkspace
      layout="index"
      title={m.dye_group_recipe({ name: group.name })}
      summary={
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <ItemSticker item={first} className="size-9" />
          {second && <ItemSticker item={second} className="size-9" />}
          <span className="min-w-0 flex-1 type-name wrap-anywhere hyphens-auto">{group.name}</span>
          <span className="max-w-2/5 type-body wrap-anywhere">{m.dye_view_recipe()}</span>
        </span>
      }
      result={
        <>
          <ToggleGroup
            aria-label={m.available_recipes()}
            className="max-w-full shrink-0 flex-wrap"
            value={[recipeKey(recipe)]}
            onValueChange={([key]) => {
              const next = recipes.find((item) => recipeKey(item) === key);
              if (next) select(next);
            }}
          >
            <span className="pe-1 type-caption text-muted-foreground">{m.match_color()}</span>
            {recipes.map((item) => (
              <ToggleGroupItem key={recipeKey(item)} value={recipeKey(item)}>
                <RecipeColors data={data} recipe={item} leadingTag={first.tag} />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <div className="shrink-0 rounded-xl bg-background p-2">
            <DyeFormula
              group={group}
              first={<FlowerSampleLink flower={first} />}
              second={second && <FlowerSampleLink flower={second} />}
            />
          </div>
          <section className="flex min-h-44 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <h3 className="type-title">{m.available_flowers()}</h3>
              <span className="type-caption text-muted-foreground">
                {second ? m.dye_pick_each() : m.dye_pick_one()}
              </span>
            </div>
            <div
              className={cn(
                "grid min-h-0 flex-1 grid-rows-1 gap-2",
                second && "@container/duo grid-cols-2",
              )}
            >
              {materials("first", first, second)}
              {second && materials("second", second, first)}
            </div>
          </section>
        </>
      }
    >
      {(showResult, compact) => (
        <>
          <div className="flex shrink-0 items-baseline justify-between gap-2">
            <h2 className="type-title">{m.target_hair_color()}</h2>
            <span className="type-caption text-muted-foreground">{m.dye_candidate_shades()}</span>
          </div>
          <div
            ref={revealSelection}
            className="relative grid max-h-144 min-h-40 flex-none auto-rows-[minmax(2.75rem,1fr)] gap-1 overflow-y-auto [@media(min-height:32rem)]:flex-1"
          >
            {data.targets.map((target) => (
              <button
                key={target.id}
                type="button"
                className="control-feedback relative grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-2 rounded-xl pe-2 text-start focus-visible:control-focus-inset"
                aria-pressed={target.id === group.id}
                aria-haspopup={compact ? "dialog" : undefined}
                onClick={() => {
                  const next =
                    selection.recipes.get(target.id) ??
                    data.availableRecipes.find((item) => item.group.id === target.id);
                  if (next && target.id !== group.id) select(next);
                  showResult();
                }}
              >
                <GroupName group={target} selectable />
                <ShadeSamples group={target} className="justify-self-end" />
              </button>
            ))}
          </div>
        </>
      )}
    </ToolWorkspace>
  );
}
