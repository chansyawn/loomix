import { m } from "@/paraglide/messages.js";
import { activityLocation } from "@/features/handbook/location";
import { formatProbability } from "@/features/localization/probability";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { DetailChapter, type DetailHeading } from "@/features/wiki-pages/detail-page/chapter";
import { SpawnDisclosure } from "@/features/starsea/spawn-comparison";
import type { IsletDetail } from "@/features/starsea/view";

export function MineralSpawns({
  groups,
  ...heading
}: DetailHeading & {
  groups: IsletDetail["mineralSpawns"];
}) {
  return (
    <DetailChapter
      {...heading}
      link={{ label: m.starsea_view_mining(), destination: activityLocation("mining") }}
    >
      <SpawnDisclosure section={heading.id} label={m.starsea_spawn_shares()}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 type-caption text-muted-foreground">
          {m.starsea_mineral_spawns()}
          <ConfirmationBadge
            status="unresolved"
            subject={m.starsea_mineral_spawns()}
            description={m.starsea_mineral_hint()}
          />
        </div>
        {groups.map((group) => (
          <div key={group.id} className="grid min-w-0 gap-1">
            <h3 className="flex flex-wrap items-baseline gap-x-2 type-name wrap-anywhere">
              {group.id === "standard" ? m.starsea_standard_ore() : m.starsea_rare_ore()}
            </h3>
            <ul className="grid min-w-0 gap-x-4 gap-y-1 @lg:grid-cols-2 @3xl:grid-cols-3">
              {group.candidates.map((deposit) => (
                <li key={deposit.id} className="min-w-0">
                  <GameplayRelationItem
                    name={deposit.name}
                    media={deposit.image ?? undefined}
                    lines="all"
                    note={formatProbability(deposit.share)}
                    destination={activityLocation("mining", { source: deposit.id })}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </SpawnDisclosure>
    </DetailChapter>
  );
}
