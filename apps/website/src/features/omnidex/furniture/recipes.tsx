import { InspoCardFace } from "@/features/omnidex/inspo-card-face";
import { RecipeLayout } from "@/features/omnidex/recipe-layout";
import { catalogEntryLocation, relatedItemLocation } from "@/features/omnidex/entry-location";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { cardFaceMedia } from "@/features/resources/card-face-image";
import { gameplayAnchor } from "@/features/omnidex/entry-detail/gameplay-anchors";
import { CardAcquisitionHints } from "@/features/omnidex/card-acquisition-hints";
import type { FurnitureDetail } from "./detail";
import { CardPrices } from "../entry-detail/card-prices";
import type { CardPriceIndex } from "../entry-detail/card-price-data";

type Recipe = Extract<FurnitureDetail, { kind: "item" }>["recipes"][number];
export function FurnitureRecipes({
  recipes,
  productName,
  prices,
}: {
  recipes: Recipe[];
  productName: string;
  prices?: CardPriceIndex;
}) {
  return (
    <ul className="flex min-w-0 flex-col gap-4">
      {recipes.map((recipe) => (
        <li key={recipe.id} id={gameplayAnchor("recipe", recipe.id)}>
          <RecipeLayout face={<InspoCardFace {...recipe.face} productName={productName} />}>
            <h3 className="text-sm font-medium">{recipe.name}</h3>
            <CardAcquisitionHints hints={recipe.acquisitionHints} />
            <CardPrices id={recipe.id} name={recipe.name} prices={prices} />
            {recipe.inspoBoxName && <p className="text-sm">所属创想卡集 · {recipe.inspoBoxName}</p>}
            {recipe.inspoBoxHint && (
              <p className="text-sm whitespace-pre-line text-muted-foreground">
                卡集获取提示 · {recipe.inspoBoxHint}
              </p>
            )}
            {recipe.sourceTrees.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">此卡的来源树木</p>
                <ul className="flex flex-wrap gap-3">
                  {recipe.sourceTrees.map((tree) => (
                    <li key={tree.id}>
                      <GameplayRelationItem
                        variant="inline"
                        name={tree.name}
                        media={tree.image}
                        destination={catalogEntryLocation(tree)}
                        note={tree.sources
                          .map((source) => (source === "felling" ? "砍树掉落" : "果实产物"))
                          .join("、")}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-sm text-muted-foreground">制作材料</p>
            {recipe.materials === null ? (
              <p className="text-sm text-muted-foreground">材料信息未确认</p>
            ) : recipe.materials.length === 0 && !recipe.materialsIncomplete ? (
              <p className="text-sm text-muted-foreground">无需材料</p>
            ) : recipe.materials.length > 0 ? (
              <ul
                aria-label="制作材料"
                className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2"
              >
                {recipe.materials.map(({ item, itemId, quantity }) => (
                  <li key={itemId} className="min-w-0">
                    <GameplayRelationItem
                      name={item.name}
                      media={cardFaceMedia(item.image, item.cardBackground)}
                      trailing={<RelationQuantity value={quantity} />}
                      note={!relatedItemLocation(item) ? "无图鉴详情" : undefined}
                      destination={relatedItemLocation(item)}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
            {recipe.materialsIncomplete && (
              <p className="text-sm text-muted-foreground">材料未完整收录</p>
            )}
          </RecipeLayout>
        </li>
      ))}
    </ul>
  );
}
