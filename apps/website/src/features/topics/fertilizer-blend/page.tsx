import { useState } from "react";
import { Skeleton } from "@/ui/components/skeleton";
import type { loadFertilizerBlendTopic } from "./data";
import { BlendPanel } from "./blend-panel";
import { IngredientPicker } from "./ingredient-picker";
import {
  defaultLevel,
  ingredientCount,
  selectInitialIngredient,
  setIngredientCount,
  type FertilizerBlendSearch,
  type IngredientSelection,
} from "./model";

type Topic = Awaited<ReturnType<typeof loadFertilizerBlendTopic>>;

export function FertilizerBlendPage({
  data,
  search = {},
}: {
  data?: Topic;
  search?: FertilizerBlendSearch;
}) {
  return (
    <article className="pt-2 pb-8" aria-busy={!data}>
      <h1 className="mb-4 text-3xl font-semibold tracking-tight">配肥计算器</h1>
      {data ? (
        <Calculator data={data} search={search} key={search.itemId ?? ""} />
      ) : (
        <Skeleton className="h-52 w-full" />
      )}
    </article>
  );
}

function Calculator({ data, search }: { data: Topic; search: FertilizerBlendSearch }) {
  const { blend, index } = data;
  const initial = selectInitialIngredient(index, search);
  const [selected, setSelected] = useState<IngredientSelection[]>(initial ? [initial] : []);
  const [level, setLevel] = useState(defaultLevel(blend));
  const count = ingredientCount(selected);
  const changeCount = (item: IngredientSelection) =>
    setSelected((current) => setIngredientCount(current, item, blend.maxIngredients));
  return (
    <>
      {search.itemId !== undefined && !initial && (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          这份原料无法带入，请重新选择。
        </p>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:[--blend-height:calc(100dvh-11rem)]">
        <IngredientPicker
          data={data}
          selected={selected}
          full={count >= blend.maxIngredients}
          onToggle={(itemId) =>
            changeCount({
              itemId,
              count: selected.some((entry) => entry.itemId === itemId) ? 0 : 1,
            })
          }
        />
        <BlendPanel
          data={data}
          selected={selected}
          level={level}
          count={count}
          onLevelChange={setLevel}
          onChange={changeCount}
          onClear={() => setSelected([])}
        />
      </div>
    </>
  );
}
