import { m } from "@/paraglide/messages.js";
import { guidePages } from "@/features/handbook/guide-pages";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { PageEmpty } from "@/features/wiki-pages/page-states";
import { ToolWorkspace } from "@/features/wiki-pages/tool-workspace";
import { FertilizerLayout } from "./layout";
import type { FertilizerData } from "./data";
import { BlendPanel, BlendSummary, blendPreview } from "./blend-panel";
import { FarmingLevel } from "./farming-level";
import { IngredientPicker } from "./ingredient-picker";
import { setIngredientCount, type IngredientSelection } from "./model";
import { fertilizerSearchFor, resolveFertilizerSearch, type FertilizerSearch } from "./search";

export function FertilizerPage({
  data,
  search,
  onChange,
}: {
  data: FertilizerData;
  search: FertilizerSearch;
  onChange: (search: FertilizerSearch) => void;
}) {
  const { blend } = data;
  const { levels, defaultLevel, level, selected } = resolveFertilizerSearch(data, search);
  if (level === undefined)
    return (
      <FertilizerLayout>
        <PageEmpty title={m.list_empty({ title: m.nav_fertilizer() })} />
      </FertilizerLayout>
    );
  const preview = blendPreview(data, level, selected);
  const update = (items: IngredientSelection[], nextLevel = level) =>
    onChange(fertilizerSearchFor(items, nextLevel === defaultLevel ? undefined : nextLevel));
  const changeCount = (item: IngredientSelection) =>
    update(setIngredientCount(selected, item, blend.maxIngredients));
  return (
    <FertilizerLayout
      action={
        <FarmingLevel
          blend={blend}
          level={level}
          levels={levels}
          onChange={(next) => update(selected, next)}
        />
      }
    >
      <GuideDialog
        header
        title={m.fertilizer_guide()}
        localLabel={m.calculation_instructions()}
        pages={[
          guidePages.mixingFertilizer,
          guidePages.fertilizerIngredients,
          guidePages.fertilizer,
          guidePages.fertilizerEffects,
          guidePages.applyingFertilizer,
        ]}
      >
        <p className="type-reading wrap-anywhere">{m.fertilizer_calculation()}</p>
      </GuideDialog>
      <ToolWorkspace
        title={m.fertilizer_preview()}
        summary={<BlendSummary preview={preview} />}
        result={
          <BlendPanel
            data={data}
            preview={preview}
            selected={selected}
            onChange={changeCount}
            onClear={() => update([])}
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
