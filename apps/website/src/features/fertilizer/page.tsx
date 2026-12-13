import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { FertilizerLayout, FertilizerColumns } from "./layout";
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
  search,
}: {
  data: FertilizerData;
  search: FertilizerSearch;
}) {
  const levels = selectableLevels(data.blend);
  const initialLevel = levels.at(-1);
  return (
    <FertilizerLayout>
      {initialLevel === undefined ? (
        <PageEmpty title={m.list_empty({ title: m.nav_fertilizer() })} />
      ) : (
        <Calculator
          data={data}
          search={search}
          levels={levels}
          initialLevel={initialLevel}
          key={search.itemId ?? ""}
        />
      )}
    </FertilizerLayout>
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
        <p className="text-sm text-muted-foreground" role="status">
          {m.fertilizer_ingredient_invalid()}
        </p>
      )}
      <FertilizerColumns>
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
      </FertilizerColumns>
    </>
  );
}
