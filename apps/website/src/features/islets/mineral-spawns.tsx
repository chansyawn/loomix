import { m } from "@/paraglide/messages.js";
import { activityLocation } from "@/features/handbook/location";
import { formatProbability } from "@/features/localization/probability";
import { GameplayRelationItem } from "@/features/entry-relations/gameplay-relation-item";
import { ConfirmationBadge } from "@/features/wiki-pages/confirmation-badge";
import { DetailChapter, type DetailHeading } from "@/features/wiki-pages/detail-page/chapter";
import type { IsletDetail } from "@/features/starsea/view";

export function MineralSpawns({
  id,
  title,
  groups,
}: DetailHeading & {
  groups: IsletDetail["mineralSpawns"];
}) {
  return (
    <DetailChapter
      id={id}
      title={title}
      hint={
        <ConfirmationBadge
          status="unresolved"
          subject={title}
          description={m.starsea_mineral_hint()}
        />
      }
      link={{ label: m.starsea_view_mining(), destination: activityLocation("mining") }}
    >
      <div className="grid min-w-0 gap-4">
        {groups.map((group) => (
          <div key={group.id} className="grid min-w-0 gap-1">
            <h3 className="flex flex-wrap items-baseline gap-x-2 type-name wrap-anywhere">
              {group.id === "standard" ? m.starsea_standard_ore() : m.starsea_rare_ore()}
              <span className="type-caption text-muted-foreground">{m.starsea_spawn_shares()}</span>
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
      </div>
    </DetailChapter>
  );
}
