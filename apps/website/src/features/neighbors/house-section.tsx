import { ArrowRightIcon } from "lucide-react";
import { Fragment } from "react";
import { GameplayRelationItem } from "../omnidex/gameplay-relation-item";
import { relatedItemLocation } from "../omnidex/entry-location";
import type { NeighborDetail } from "./data";
import { ResourceImage } from "@/ui/resource-image";

type HouseStage = NonNullable<NeighborDetail["house"]>["stages"][number];

function HouseUpgradeRequirements({ upgrade }: { upgrade: NonNullable<HouseStage["upgrade"]> }) {
  const { blueprint, materials } = upgrade;
  return (
    <section
      aria-label="升级所需"
      className="grid items-start gap-4 @min-[26rem]/detail-content:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <figure className="mx-auto grid w-full max-w-56 gap-2 text-center">
        <ResourceImage
          variant="illustration"
          image={blueprint.image}
          name={blueprint.name}
          className="aspect-3/2"
        />
        <figcaption className="text-sm font-medium wrap-anywhere">
          {blueprint.name}
          {blueprint.quantity > 1 && (
            <span className="ms-1 whitespace-nowrap tabular-nums">×{blueprint.quantity}</span>
          )}
        </figcaption>
      </figure>
      <ul aria-label="建材" className="grid gap-2">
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
              <ResourceImage
                variant="illustration"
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
          {stage.upgrade && <HouseUpgradeRequirements upgrade={stage.upgrade} />}
        </Fragment>
      ))}
    </div>
  );
}
