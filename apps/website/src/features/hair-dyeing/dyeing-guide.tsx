import { dyeFlowerQuantities } from "@loomix/schema/hair-dyeing";
import { ArrowRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { RarityDot, rarityNames } from "@/features/omnidex/display/rarity";
import { GuideDialog } from "@/features/handbook/guide-dialog";
import { guidePages } from "@/features/handbook/guide-pages";
import type { HairDyeingData } from "./model";
import { GroupName, MatchColor, RecipeColors, ShadeSamples } from "./palette";
import type { DyeSelection } from "./selection";

export function DyeingGuide({
  data,
  selection,
}: {
  data: HairDyeingData;
  selection: DyeSelection;
}) {
  const { first, second, recipe } = selection;
  const flowers = second ? [first, second] : [first];
  return (
    <GuideDialog
      header
      title={m.dye_guide()}
      localLabel={m.recipe_instructions()}
      pages={[guidePages.hairDye]}
    >
      <div className="grid min-w-0 gap-4 type-body wrap-anywhere">
        <section className="grid gap-1.5">
          <h3 className="type-title">{m.dye_match_title()}</h3>
          <p>{m.dye_match_help()}</p>
          <div className="grid gap-1 card-surface px-3 py-2">
            {flowers.map((flower) => (
              <div
                key={flower.id}
                className="grid grid-cols-[auto_minmax(0,1.5fr)_auto_minmax(0,1fr)] items-center gap-2"
              >
                <ItemSticker item={flower} className="size-9" />
                {flower.name}
                <ArrowRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                <MatchColor data={data} tag={flower.tag} />
              </div>
            ))}
          </div>
        </section>
        <section className="grid gap-1.5">
          <h3 className="type-title">{m.dye_group_title()}</h3>
          <p>{m.dye_group_help()}</p>
          <div className="flex flex-wrap items-center gap-2 card-surface p-3">
            <RecipeColors data={data} recipe={recipe} leadingTag={first.tag} />
            <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <GroupName group={recipe.group} />
            <ShadeSamples group={recipe.group} className="min-w-24 flex-1" />
          </div>
        </section>
        <section className="grid gap-1.5">
          <h3 className="type-title">{m.dye_cost_title()}</h3>
          <p>{m.dye_cost_help({ points: 30 })}</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 card-surface p-3">
            {dyeFlowerQuantities.map((quantity, rarity) => (
              <li key={rarity} className="flex min-w-0 items-center gap-1.5">
                <RarityDot rarity={rarity} />
                <span className="flex-1">{rarityNames[rarity]()}</span>
                <RelationQuantity value={quantity} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </GuideDialog>
  );
}
