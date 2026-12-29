import { dyeFlowerQuantities } from "@loomix/schema/hair-dyeing";
import { ArrowRightIcon } from "lucide-react";
import { m } from "@/paraglide/messages.js";
import { RelationQuantity } from "@/features/entry-relations/gameplay-relation-item";
import { ItemSticker } from "@/features/omnidex/display/item-sticker";
import { RarityDot, rarityNames } from "@/features/omnidex/display/rarity";
import type { LocalGuide } from "@/features/handbook/guide-content";
import type { HairDyeingData } from "./model";
import { GroupName, MatchColor, RecipeColors, ShadeSamples } from "./palette";
import type { DyeSelection } from "./selection";

export function dyeingGuide(data: HairDyeingData, selection: DyeSelection): LocalGuide {
  const { first, second, recipe } = selection;
  const flowers = second ? [first, second] : [first];
  return {
    title: m.dye_guide(),
    sections: [
      {
        heading: m.dye_match_title(),
        body: m.dye_match_help(),
        example: (
          <div className="grid gap-2 @xs/guide:gap-1">
            {flowers.map((flower) => (
              <div
                key={flower.id}
                className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 @xs/guide:grid-cols-[auto_minmax(0,1.5fr)_auto_minmax(0,1fr)]"
              >
                <ItemSticker item={flower} className="size-9 @max-xs/guide:row-span-2" />
                {flower.name}
                <ArrowRightIcon
                  className="size-4 text-muted-foreground @max-xs/guide:hidden"
                  aria-hidden="true"
                />
                <MatchColor data={data} tag={flower.tag} />
              </div>
            ))}
          </div>
        ),
      },
      {
        heading: m.dye_group_title(),
        body: m.dye_group_help(),
        example: (
          <div className="flex flex-wrap items-center gap-2">
            <RecipeColors data={data} recipe={recipe} leadingTag={first.tag} />
            <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <GroupName group={recipe.group} />
            <ShadeSamples group={recipe.group} className="min-w-24 flex-1" />
          </div>
        ),
      },
      {
        heading: m.dye_cost_title(),
        body: m.dye_cost_help({ points: 30 }),
        example: (
          <ul className="grid gap-x-4 gap-y-2 @xs/guide:grid-cols-2">
            {dyeFlowerQuantities.map((quantity, rarity) => (
              <li key={rarity} className="flex min-w-0 items-center gap-1.5">
                <RarityDot rarity={rarity} />
                <span className="flex-1">{rarityNames[rarity]()}</span>
                <RelationQuantity value={quantity} />
              </li>
            ))}
          </ul>
        ),
      },
    ],
  };
}
