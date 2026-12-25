import { m } from "@/paraglide/messages.js";
import { OverflowList } from "@/ui/components/overflow-list";
import { OverflowText } from "@/ui/components/overflow-text";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { MissingCell } from "@/features/wiki-pages/list-page/table-columns";
import type { IngredientItem } from "./data/entry";
import { relatedItemLocation } from "./entry-location";

type RelatedItem = Pick<IngredientItem, "id" | "name" | "image" | "rarity" | "browsable" | "card">;

export function RelatedItemsCell({
  label,
  items,
}: {
  label: string;
  items: readonly (RelatedItem | { id: number })[];
}) {
  if (!items.length) return <MissingCell />;
  return (
    <OverflowList
      label={label}
      items={items}
      getKey={(item) => item.id}
      renderItem={(item, mode) =>
        "name" in item ? (
          <GameplayRelationItem
            layout={mode === "expanded" ? "row" : "inline"}
            lines={mode === "expanded" ? "all" : mode === "preview" ? 1 : 2}
            itemId={item.id}
            name={item.name}
            rarity={item.rarity}
            media={cardFaceMedia(item.image, item.card?.face)}
            destination={relatedItemLocation(item)}
          />
        ) : (
          <span data-static-entry="" className="text-muted-foreground">
            {mode === "expanded" ? (
              m.not_listed()
            ) : (
              <OverflowText lines={mode === "preview" ? 1 : 2}>{m.not_listed()}</OverflowText>
            )}
          </span>
        )
      }
    />
  );
}
