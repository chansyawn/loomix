import { m } from "@/paraglide/messages.js";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { formatProbability } from "@/features/localization/probability";
import { relatedItemLocation } from "@/features/omnidex/entry-location";
import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { landingLevelName } from "./landing-level";
import { levelProbabilities, type IsletDetail } from "./view";

export function FlowerLevelHint() {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground">
      {m.starsea_flower_levels()}
      <ConfirmationBadge
        status="inferred"
        kind="rule"
        subject={m.starsea_flower_levels()}
        description={m.starsea_flower_hint()}
      />
    </span>
  );
}

export function LandingLevels({ islet }: { islet: IsletDetail }) {
  const { levelWeights, levelFlowerIds, specialties } = islet;
  return (
    <div className="grid min-w-0 gap-1 py-1">
      {levelFlowerIds && <FlowerLevelHint />}
      <ul className="flex min-w-0 flex-wrap gap-x-5 gap-y-2 tabular-nums">
        {levelProbabilities(levelWeights).map((chance, index) => {
          const flower =
            levelFlowerIds && specialties?.find(({ id }) => id === levelFlowerIds[index]);
          return (
            <li key={index} className="grid min-w-0 content-start gap-0.5">
              <span>
                {landingLevelName(index + 1)} {formatProbability(chance)}
              </span>
              {flower && (
                <GameplayRelationItem
                  layout="inline"
                  itemId={flower.id}
                  name={flower.name}
                  media={flower.image}
                  destination={relatedItemLocation(flower)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
