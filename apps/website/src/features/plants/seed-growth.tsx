import { m } from "@/paraglide/messages.js";
import { EntryLink } from "@/features/entry-relations/links";
import { cn } from "@/ui/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import { RarityThumbnail } from "@/features/omnidex/display/rarity";
import { ResourceImage } from "@/features/resources/resource-image";
import { cropGrowthStages } from "./growth";
import type { PlantGrowth, PlantSeed } from "./model";

type Stage = PlantGrowth["stages"][number];

const stageRow = "flex items-start gap-x-2 p-1 *:w-24 *:shrink-0 sm:gap-x-7 sm:*:w-26";

function StageThumbnail({ stage, position }: { stage: Stage; position?: number }) {
  return (
    <EntryLink
      {...omnidexEntryLocation({ id: stage.stageItemId })}
      className="block rounded-md outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <RarityThumbnail rarity={stage.rarity} className="mx-auto size-14 p-1">
        <ResourceImage image={stage.image} alt="" variant="thumbnail" className="size-full" />
      </RarityThumbnail>
      <span className="block text-center text-xs/5 wrap-anywhere">
        {stage.name}
        {position !== undefined && <span className="text-muted-foreground"> · {position}</span>}
      </span>
    </EntryLink>
  );
}

function StageSequence({ stages }: { stages: Stage[] }) {
  return (
    <ol className={cn(stageRow, "overflow-x-auto")}>
      {stages.map((stage, index) => (
        <li key={`${stage.stageItemId}-${index}`} className="relative">
          {index > 0 && (
            <ArrowRightIcon
              aria-hidden="true"
              className="absolute top-5 -left-3 size-4 text-muted-foreground sm:-left-5.5"
            />
          )}
          <StageThumbnail
            stage={stage}
            position={
              stages.some(
                (other) => other.stageItemId !== stage.stageItemId && other.name === stage.name,
              )
                ? index + 1
                : undefined
            }
          />
        </li>
      ))}
    </ol>
  );
}

function CropStages({ growth }: { growth: Extract<PlantGrowth, { kind: "crop" }> }) {
  const { sequence, mature, regrowth } = cropGrowthStages(growth);
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">{m.growth_process()}</h3>
        <StageSequence stages={sequence} />
      </div>
      <div className="grid gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">{m.mature_form()}</h3>
        <ul className={cn(stageRow, "flex-wrap gap-y-2")}>
          {mature.map((stage) => (
            <li key={stage.stageItemId}>
              <StageThumbnail stage={stage} />
            </li>
          ))}
        </ul>
      </div>
      {regrowth !== "repeat-initial" && regrowth.length > 0 && (
        <div className="grid gap-2">
          <h3 className="text-sm font-medium">{m.regrowth()}</h3>
          <StageSequence stages={regrowth} />
        </div>
      )}
    </div>
  );
}

export function SeedGrowthStages({ seed: { growth } }: { seed: PlantSeed }) {
  return growth.kind === "staged" ? (
    <StageSequence stages={growth.stages} />
  ) : (
    <CropStages growth={growth} />
  );
}
