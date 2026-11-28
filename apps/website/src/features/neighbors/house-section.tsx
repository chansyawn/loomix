import { ArrowRightIcon } from "lucide-react";
import { Fragment } from "react";
import { GameplayRelationItem } from "../omnidex/gameplay-relation-item";
import { relatedItemLocation } from "../omnidex/entry-location";
import type { NeighborDetail } from "./data";
import { NeighborImage } from "./image";

type HouseStage = NonNullable<NeighborDetail["house"]>["stages"][number];

function HouseUpgradeRequirements({
  level,
  upgrade,
}: {
  level: number;
  upgrade: NonNullable<HouseStage["upgrade"]>;
}) {
  const { blueprint, materials } = upgrade;
  return (
    <section className="grid gap-3">
      <h3 className="font-medium">升至 {level} 级所需</h3>
      <div className="grid items-start gap-4 @min-[26rem]/detail-content:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <figure className="mx-auto grid w-full max-w-56 gap-2 text-center">
          <NeighborImage image={blueprint.image} name={blueprint.name} className="aspect-3/2" />
          <figcaption className="text-sm font-medium wrap-anywhere">
            {blueprint.name}{" "}
            <span className="whitespace-nowrap tabular-nums">×{blueprint.quantity}</span>
          </figcaption>
        </figure>
        <div className="grid gap-2">
          <h4 className="text-sm text-muted-foreground">建材</h4>
          <ul className="grid gap-2">
            {materials.map((material) => (
              <li key={material.itemId} className="min-w-0">
                <GameplayRelationItem
                  name={material.name}
                  image={material.image}
                  quantity={material.quantity}
                  destination={relatedItemLocation({
                    id: material.itemId,
                    browsable: material.browsable,
                  })}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function NeighborHouseSection({ stages }: { stages: HouseStage[] }) {
  return (
    <div className="grid gap-3">
      <div className="grid auto-cols-fr grid-flow-col gap-6 rounded-xl bg-muted/60 px-2 py-3 @min-[27rem]/detail-content:p-4">
        {stages.map((stage, index) => (
          <figure key={stage.id} className="min-w-0 text-center">
            <div className="relative">
              {index > 0 && (
                <ArrowRightIcon
                  aria-hidden="true"
                  className="absolute top-1/2 -left-3 size-5 -translate-1/2 text-muted-foreground"
                />
              )}
              <NeighborImage
                image={stage.image}
                name={`${stage.name}插图`}
                className="h-[clamp(6.875rem,23cqw,10.5rem)]"
              />
            </div>
            <figcaption className="mt-1 grid gap-0.5">
              <span className="text-xs font-medium text-primary-foreground dark:text-primary">
                {stage.level} 级
              </span>
              <strong className="text-sm font-semibold wrap-anywhere">{stage.name}</strong>
            </figcaption>
          </figure>
        ))}
      </div>
      {stages.map((stage) => (
        <Fragment key={stage.id}>
          {stage.description && (
            <p className="text-sm/6 wrap-anywhere whitespace-pre-line text-muted-foreground">
              <span className="sr-only">{stage.name}：</span>
              {stage.description}
            </p>
          )}
          {stage.upgrade && (
            <HouseUpgradeRequirements level={stage.level} upgrade={stage.upgrade} />
          )}
        </Fragment>
      ))}
    </div>
  );
}
