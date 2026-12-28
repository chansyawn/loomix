import { m } from "@/paraglide/messages.js";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import { renderBondRewards } from "./bond-rewards";
import styles from "./bond-section.module.css";
import type { NeighborDetail } from "./data";
import type { NeighborRewards } from "./reward-data";

type BondLevel = NeighborDetail["bondLevels"][number];

function LevelHeading({ level, unlocks }: BondLevel) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 @min-[36rem]/table:flex-col @min-[36rem]/table:items-start">
      <span className="tabular-nums">{m.number_level({ level })}</span>
      {unlocks
        .filter((unlock) => !unlock.personal)
        .map(({ name }, index) => (
          <span key={index} className="max-w-full min-w-0 type-caption text-muted-foreground">
            {name ?? m.unnamed_ability()}
          </span>
        ))}
    </div>
  );
}

function UpgradeConditions({ level, conditions }: Pick<BondLevel, "level" | "conditions">) {
  if (level === 1) return m.initial_level();
  if (!conditions.length) return "—";
  return (
    <div className="grid gap-2">
      {conditions.map((condition, index) => (
        <div key={index} className="grid gap-0.5">
          {condition.title && <span>{condition.title}</span>}
          {condition.routes.length > 1 && (
            <span className="type-caption text-muted-foreground">{m.choose_one()}</span>
          )}
          {condition.routes.map((route) => (
            <span key={route}>{route}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function NeighborBondSection({
  neighborId,
  levels,
  exclusive,
}: { neighborId: number; levels: BondLevel[] } & Pick<NeighborRewards, "exclusive">) {
  return (
    <div id="personal-gifts" tabIndex={-1} data-anchor-highlight="" className={styles.levels}>
      <DetailComparison
        label={m.bond_requirements_hint()}
        rows={levels}
        getKey={(row) => row.level}
        identity={{
          label: m.bond(),
          width: "21%",
          render: (row) => <LevelHeading {...row} />,
        }}
        columns={[
          {
            label: m.bond_upgrade(),
            shortLabel: m.bond_upgrade_short(),
            width: "32%",
            render: (row) => <UpgradeConditions level={row.level} conditions={row.conditions} />,
          },
          {
            label: m.bond_exclusives(),
            shortLabel: null,
            render: (row) => renderBondRewards(neighborId, row, exclusive),
          },
        ]}
      />
    </div>
  );
}
