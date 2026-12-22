import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import { DetailComparison } from "@/features/wiki-pages/detail-page/comparison";
import type { NeighborDetail } from "./data";

type BondLevel = NeighborDetail["bondLevels"][number];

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

function Unlocks({ unlocks }: Pick<BondLevel, "unlocks">) {
  if (!unlocks.length) return "—";
  return (
    <ul className="grid gap-2">
      {unlocks.map((unlock, index) => (
        <li key={index} className="grid gap-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 type-name">
            {unlock.personal && <Badge>{m.exclusive()}</Badge>}
            <span>{unlock.name ?? m.unnamed_ability()}</span>
          </div>
          {unlock.description && <p className="text-muted-foreground">{unlock.description}</p>}
          {unlock.additionalRequirement && <p>{unlock.additionalRequirement.description}</p>}
        </li>
      ))}
    </ul>
  );
}

export function NeighborBondSection({ levels }: { levels: BondLevel[] }) {
  return (
    <DetailComparison
      label={m.bond_requirements_hint()}
      rows={levels}
      getKey={(row) => row.level}
      identity={{
        label: m.bond(),
        width: "15%",
        render: ({ level }) => <span className="tabular-nums">{m.number_level({ level })}</span>,
      }}
      columns={[
        {
          label: m.bond_upgrade(),
          width: "32%",
          render: (row) => <UpgradeConditions level={row.level} conditions={row.conditions} />,
        },
        {
          label: m.unlock_content(),
          render: (row) => <Unlocks unlocks={row.unlocks} />,
        },
      ]}
    />
  );
}
