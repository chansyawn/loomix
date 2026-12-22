import { m } from "@/paraglide/messages.js";
import { relationGrid } from "@/features/entry-relations/grid";
import { ItemDisplayCard } from "@/features/omnidex/display/item-display-card";
import { DetailSequence } from "@/features/wiki-pages/detail-page/sequence";
import { cropGrowthStages } from "./growth";
import type { PlantGrowth, PlantSeed } from "./model";

type Stage = PlantGrowth["stages"][number];

function StageCard({ stage, position }: { stage: Stage; position?: number }) {
  return (
    <ItemDisplayCard
      variant="member"
      item={{
        id: stage.stageItemId,
        image: stage.image,
        name: position === undefined ? stage.name : `${stage.name} · ${position}`,
        rarity: stage.rarity,
      }}
    />
  );
}

function StageSequence({ label, stages }: { label: string; stages: Stage[] }) {
  return (
    <DetailSequence
      label={label}
      steps={stages.map((stage, index) => {
        const duplicate = stages.some(
          (other) => other.stageItemId !== stage.stageItemId && other.name === stage.name,
        );
        return {
          key: `${stage.stageItemId}-${index}`,
          content: <StageCard stage={stage} position={duplicate ? index + 1 : undefined} />,
        };
      })}
    />
  );
}

export function SeedGrowthStages({ seed: { growth } }: { seed: PlantSeed }) {
  if (growth.kind === "staged")
    return <StageSequence label={m.growth_stage()} stages={growth.stages} />;
  const { sequence, mature, regrowth } = cropGrowthStages(growth);
  return (
    <div className="grid min-w-0 gap-4">
      {sequence.length > 0 && (
        <div className="grid min-w-0 gap-2">
          <h3 className="type-name">{m.growth_process()}</h3>
          <StageSequence label={m.growth_process()} stages={sequence} />
        </div>
      )}
      {mature.length > 0 && (
        <div className="grid min-w-0 gap-2">
          <h3 className="type-name">{m.mature_form()}</h3>
          <ul className={relationGrid.members}>
            {mature.map((stage) => (
              <li key={stage.stageItemId}>
                <StageCard stage={stage} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {regrowth !== "repeat-initial" && regrowth.length > 0 && (
        <div className="grid min-w-0 gap-2">
          <h3 className="type-name">{m.regrowth()}</h3>
          <StageSequence label={m.regrowth()} stages={regrowth} />
        </div>
      )}
    </div>
  );
}
