import { m } from "@/paraglide/messages.js";
import { useState } from "react";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { ToolWorkspace } from "@/features/wiki-pages/tool-workspace";
import { FertilizerLayout } from "./layout";
import type { FertilizerData } from "./data";
import { BlendPanel, BlendSummary, blendPreview } from "./blend-panel";
import { FarmingLevel } from "./farming-level";
import { IngredientPicker } from "./ingredient-picker";
import {
  selectableLevels,
  selectInitialIngredient,
  setIngredientCount,
  type FertilizerSearch,
  type IngredientSelection,
} from "./model";

export function FertilizerPage({
  data,
  search,
}: {
  data: FertilizerData;
  search: FertilizerSearch;
}) {
  const levels = selectableLevels(data.blend);
  const initialLevel = levels.at(-1);
  if (initialLevel === undefined)
    return (
      <FertilizerLayout>
        <PageEmpty title={m.list_empty({ title: m.nav_fertilizer() })} />
      </FertilizerLayout>
    );
  return (
    <Calculator
      data={data}
      search={search}
      levels={levels}
      initialLevel={initialLevel}
      key={search.itemId ?? ""}
    />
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
  const preview = blendPreview(data, level, selected);
  const changeCount = (item: IngredientSelection) =>
    setSelected((current) => setIngredientCount(current, item, blend.maxIngredients));
  return (
    <FertilizerLayout
      action={<FarmingLevel blend={blend} level={level} levels={levels} onChange={setLevel} />}
    >
      {search.itemId !== undefined && !initial && (
        <p className="type-body text-muted-foreground" role="status">
          {m.fertilizer_ingredient_invalid()}
        </p>
      )}
      <ToolWorkspace
        title={m.fertilizer_preview()}
        summary={<BlendSummary preview={preview} />}
        result={
          <BlendPanel
            data={data}
            preview={preview}
            selected={selected}
            onChange={changeCount}
            onClear={() => setSelected([])}
          />
        }
      >
        <IngredientPicker
          data={data}
          selected={selected}
          full={preview.count >= blend.maxIngredients}
          onChange={changeCount}
        />
      </ToolWorkspace>
    </FertilizerLayout>
  );
}
