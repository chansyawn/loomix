import { m } from "@/paraglide/messages.js";
import { DetailSequence } from "@/features/wiki-pages/detail-page/sequence";
import { MaterialList } from "@/features/entry-relations/material-list";
import type { NeighborDetail } from "./data";
import { ResourceImage } from "@/features/resources/resource-image";

type HouseStage = NonNullable<NeighborDetail["house"]>["stages"][number];

function HouseUpgradeRequirements({ upgrade }: { upgrade: NonNullable<HouseStage["upgrade"]> }) {
  const { blueprint, materials, materialsIncomplete } = upgrade;
  return (
    <section
      aria-label={m.upgrade_requirements()}
      className="grid min-w-0 items-center gap-4 card-panel @md/detail-content:has-[figure]:grid-cols-[10rem_minmax(0,1fr)]"
    >
      {blueprint && (
        <figure className="mx-auto grid w-full max-w-40 gap-1 text-center">
          <ResourceImage
            variant="illustration"
            image={blueprint.image}
            alt={blueprint.name}
            className="aspect-3/2 has-[img]:journal-sticker"
          />
          <figcaption className="type-name wrap-anywhere">
            {blueprint.name}

            <span className="ms-1 whitespace-nowrap tabular-nums">×{blueprint.quantity}</span>
          </figcaption>
        </figure>
      )}
      {materials.length > 0 && (
        <MaterialList
          label={m.building_materials()}
          materials={materials.map(({ itemId, quantity, ...item }) => ({
            item: { ...item, id: itemId },
            quantity,
          }))}
        />
      )}
      {materialsIncomplete && (
        <p className="col-span-full type-body text-muted-foreground">{m.materials_incomplete()}</p>
      )}
    </section>
  );
}

export function NeighborHouseSection({ stages }: { stages: HouseStage[] }) {
  return (
    <div className="grid min-w-0 gap-4">
      <DetailSequence
        large
        label={m.house()}
        steps={stages.map((stage) => ({
          key: stage.id,
          content: (
            <figure className="grid min-w-0 gap-2 text-center">
              <ResourceImage
                variant="illustration"
                image={stage.image}
                alt={m.stage_illustration({ name: stage.name })}
                className="h-28 has-[img]:journal-sticker @sm:h-36"
              />
              <figcaption className="type-name wrap-anywhere">{stage.name}</figcaption>
            </figure>
          ),
        }))}
      />
      {stages
        .filter((stage) => stage.description || stage.upgrade)
        .map((stage) => (
          <section key={stage.id} className="grid gap-2">
            <h3 className="type-name wrap-anywhere">
              {stage.upgrade ? `${stage.name} · ${m.upgrade_requirements()}` : stage.name}
            </h3>
            {stage.description && (
              <p className="type-reading wrap-anywhere whitespace-pre-line text-muted-foreground">
                {stage.description}
              </p>
            )}
            {stage.upgrade && <HouseUpgradeRequirements upgrade={stage.upgrade} />}
          </section>
        ))}
    </div>
  );
}
