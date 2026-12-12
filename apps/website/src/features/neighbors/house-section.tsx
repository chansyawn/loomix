import { m } from "@/paraglide/messages.js";
import { ArrowRightIcon } from "lucide-react";
import { Fragment } from "react";
import {
  GameplayRelationItem,
  RelationQuantity,
} from "@/features/entry-relations/gameplay-relation-item";
import { relatedItemLocation } from "../omnidex/entry-location";
import type { NeighborDetail } from "./data";
import { ResourceImage } from "@/features/resources/resource-image";

type HouseStage = NonNullable<NeighborDetail["house"]>["stages"][number];

function HouseUpgradeRequirements({ upgrade }: { upgrade: NonNullable<HouseStage["upgrade"]> }) {
  const { blueprint, materials, materialsIncomplete } = upgrade;
  return (
    <section
      aria-label={m.upgrade_requirements()}
      className="grid items-start gap-4 @min-[26rem]/detail-content:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      {blueprint && (
        <figure className="mx-auto grid w-full max-w-56 gap-2 text-center">
          <ResourceImage
            variant="illustration"
            image={blueprint.image}
            alt={blueprint.name}
            className="aspect-3/2"
          />
          <figcaption className="text-sm font-medium wrap-anywhere">
            {blueprint.name}
            {blueprint.quantity > 1 && (
              <span className="ms-1 whitespace-nowrap tabular-nums">×{blueprint.quantity}</span>
            )}
          </figcaption>
        </figure>
      )}
      {materials.length > 0 && (
        <ul aria-label={m.building_materials()} className="grid gap-2">
          {materials.map((material) => (
            <li key={material.itemId} className="min-w-0">
              <GameplayRelationItem
                name={material.name}
                media={material.image}
                trailing={<RelationQuantity value={material.quantity} />}
                destination={relatedItemLocation({
                  id: material.itemId,
                  browsable: material.browsable,
                })}
              />
            </li>
          ))}
        </ul>
      )}
      {materialsIncomplete && (
        <p className="col-span-full text-sm text-muted-foreground">{m.materials_incomplete()}</p>
      )}
    </section>
  );
}

export function NeighborHouseSection({ stages }: { stages: HouseStage[] }) {
  return (
    <div className="grid gap-3">
      <div className="grid auto-cols-fr grid-flow-col gap-6 rounded-xl bg-card px-2 py-3 @min-[27rem]/detail-content:p-4">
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
                alt={m.stage_illustration({ name: stage.name })}
                className="h-[clamp(6.875rem,23cqw,10.5rem)]"
              />
            </div>
            <figcaption className="mt-3 text-sm font-semibold wrap-anywhere">
              {stage.name}
            </figcaption>
          </figure>
        ))}
      </div>
      {stages.map((stage) => (
        <Fragment key={stage.id}>
          {stage.description && (
            <p className="text-sm/6 wrap-anywhere whitespace-pre-line text-muted-foreground">
              <span className="sr-only">{m.field_prefix({ label: stage.name })}</span>
              {stage.description}
            </p>
          )}
          {stage.upgrade && <HouseUpgradeRequirements upgrade={stage.upgrade} />}
        </Fragment>
      ))}
    </div>
  );
}
