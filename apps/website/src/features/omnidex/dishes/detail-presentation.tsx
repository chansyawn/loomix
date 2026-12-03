import { ResourceImage } from "@/features/resources/resource-image";
import { SeriesImage } from "../series-image";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import { collectionMembers } from "../detail-relations";
import type { CatalogDetailPresentation } from "../entry-detail/catalog-detail-presentation";
import type { DishesDetail } from "@loomix/schema/website-views/omnidex/dishes/detail";
import { DishRecipe } from "./recipe";
import { dishRecipeAnchor } from "../entry-location";
import { hintField, textField } from "@/features/wiki-pages/detail-page/field-model";
import { conceptField } from "@/features/omnidex/concept-icon";
import { DishEffects } from "./effects";
import { catalogTagField, type OverviewTag } from "../entry-detail/overview-tags";
import { chanceSourceLabel, dishUnlockLabel, strengthText } from "./presentation";

export function dishesDetailPresentation(
  detail: DishesDetail,
  origins: readonly OverviewTag[],
): CatalogDetailPresentation {
  if (detail.kind === "series") {
    const { record, items } = detail;
    return {
      image: (
        <SeriesImage
          name={record.name}
          image={record.image}
          memberIds={record.dishIds}
          items={items ?? []}
          eager
        />
      ),
      ...collectionMembers("dish", items),
    };
  }
  const { record } = detail;
  const unlock = dishUnlockLabel(record);
  const sections: DetailSection[] = [];
  if (record.slots.length || record.recipeItems.length)
    sections.push({
      id: dishRecipeAnchor,
      title: "烹饪配方",
      content: <DishRecipe detail={detail} />,
    });
  return {
    image: <ResourceImage image={record.image} name={record.name} className="aspect-2/1" eager />,
    fields: [
      conceptField(
        "难度",
        record.difficulty ? [{ label: record.difficulty, icon: record.difficultyIcon }] : [],
      ),
      ...(unlock === null ? [] : [hintField("解锁条件", unlock)]),
      ...(record.chanceSource
        ? [textField("获得方式", chanceSourceLabel(record.chanceSource))]
        : []),
      textField("口味", record.tastes?.join("、")),
      catalogTagField("星系风味", origins),
      conceptField(
        "炊具",
        record.cookware ? [{ label: record.cookware, icon: record.cookwareIcon }] : [],
      ),
    ],
    consumptionEffects: {
      title: "食用效果",
      fields: [
        textField("基础效果", strengthText(record.strength)),
        {
          kind: "content",
          label: "特殊效果",
          fullWidth: true,
          value: record.effects?.length ? <DishEffects effects={record.effects} /> : null,
        },
      ],
    },
    sections,
  };
}
