import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { ListEmpty } from "@/features/wiki-pages/list-page/states";
import { Skeleton } from "@/ui/components/skeleton";
import type { loadFertilizerData } from "./data";
import { BlendPanel } from "./blend-panel";
import { IngredientPicker } from "./ingredient-picker";
import {
  ingredientCount,
  selectableLevels,
  selectInitialIngredient,
  setIngredientCount,
  type FertilizerSearch,
  type IngredientSelection,
} from "./model";

type FertilizerData = Awaited<ReturnType<typeof loadFertilizerData>>;

export function FertilizerPage({
  data,
  search = {},
}: {
  data?: FertilizerData;
  search?: FertilizerSearch;
}) {
  const levels = data ? selectableLevels(data.blend) : [];
  const initialLevel = levels.at(-1);
  return (
    <article className="pt-2 pb-8" aria-busy={!data}>
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">{m.fertilizer_calculator()}</h1>
      {data ? (
        initialLevel === undefined ? (
          <ListEmpty title={m.nav_fertilizer()} />
        ) : (
          <Calculator
            data={data}
            search={search}
            levels={levels}
            initialLevel={initialLevel}
            key={search.itemId ?? ""}
          />
        )
      ) : (
        <Skeleton className="h-52 w-full" />
      )}
    </article>
  );
}

function Calculator({
  data,
  search,
  levels,
  initialLevel,
}: {
  data: FertilizerData;
  search: FertilizerSearch;
  levels: readonly number[];
  initialLevel: number;
}) {
  const { blend, index } = data;
  const initial = selectInitialIngredient(index, search);
  const [selected, setSelected] = useState<IngredientSelection[]>(initial ? [initial] : []);
  const [level, setLevel] = useState(initialLevel);
  const count = ingredientCount(selected);
  const changeCount = (item: IngredientSelection) =>
    setSelected((current) => setIngredientCount(current, item, blend.maxIngredients));
  return (
    <>
      {search.itemId !== undefined && !initial && (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          {m.fertilizer_ingredient_invalid()}
        </p>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:[--blend-height:calc(100dvh-11rem)]">
        <IngredientPicker
          data={data}
          selected={selected}
          full={count >= blend.maxIngredients}
          onToggle={(itemId) =>
            setSelected((current) =>
              setIngredientCount(
                current,
                { itemId, count: current.some((entry) => entry.itemId === itemId) ? 0 : 1 },
                blend.maxIngredients,
              ),
            )
          }
        />
        <BlendPanel
          data={data}
          selected={selected}
          level={level}
          levels={levels}
          count={count}
          onLevelChange={setLevel}
          onChange={changeCount}
          onClear={() => setSelected([])}
        />
      </div>
    </>
  );
}
