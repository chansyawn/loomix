import { Badge } from "@/ui/components/badge";
import { Item, ItemContent, ItemMedia } from "@/ui/components/item";
import type { NeighborDetail } from "./data";
import { NeighborImage } from "./image";

export function NeighborHouseSection({
  stages,
}: {
  stages: NonNullable<NeighborDetail["house"]>["stages"];
}) {
  return (
    <div className="grid gap-3 @min-[34rem]/detail-content:grid-cols-2">
      {stages.map((stage) => (
        <Item key={stage.id} render={<article />} variant="outline" className="min-w-0 items-start">
          <ItemMedia>
            <NeighborImage
              image={stage.image}
              name={`${stage.name}插图`}
              className="size-20 rounded-lg bg-muted sm:size-24"
            />
          </ItemMedia>
          <ItemContent className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-medium">
              <h3 className="min-w-0 wrap-anywhere">{stage.name}</h3>
              <Badge variant="outline">等级 {stage.level}</Badge>
            </div>
            {stage.description && (
              <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">
                {stage.description}
              </p>
            )}
          </ItemContent>
          {stage.upgrade && (
            <details className="min-w-0 basis-full border-t pt-2">
              <summary className="cursor-pointer font-medium">升级所需</summary>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
                <dt className="text-muted-foreground">订单图纸</dt>
                <dd className="wrap-anywhere">
                  {stage.upgrade.blueprint.name} ×{stage.upgrade.blueprint.quantity}
                </dd>
                <dt className="text-muted-foreground">建材</dt>
                <dd>
                  <ul className="grid gap-0.5">
                    {stage.upgrade.materials.map((material) => (
                      <li key={material.itemId} className="wrap-anywhere">
                        {material.name} ×{material.quantity}
                      </li>
                    ))}
                  </ul>
                </dd>
              </dl>
            </details>
          )}
        </Item>
      ))}
    </div>
  );
}
