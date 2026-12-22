import { m } from "@/paraglide/messages.js";
import { Badge } from "@/ui/components/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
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

export function NeighborBondSection({ levels }: { levels: BondLevel[] }) {
  return (
    <Table aria-label={m.bond_requirements_hint()} className="@max-[34rem]/detail-content:block">
      <TableHeader className="@max-[34rem]/detail-content:sr-only">
        <TableRow>
          <TableHead scope="col" className="w-16">
            {m.bond()}
          </TableHead>
          <TableHead scope="col" className="w-1/3">
            {m.bond_upgrade()}
          </TableHead>
          <TableHead scope="col">{m.unlock_content()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="@max-[34rem]/detail-content:block">
        {levels.map((row) => (
          <TableRow
            key={row.level}
            className="@max-[34rem]/detail-content:grid @max-[34rem]/detail-content:grid-cols-1"
          >
            <TableHead scope="row" className="h-auto align-top whitespace-normal">
              <span className="mt-2 block tabular-nums">
                {m.number_level({ level: row.level })}
              </span>
            </TableHead>
            <TableCell className="align-top wrap-anywhere whitespace-normal">
              <span
                aria-hidden
                className="mb-1 block type-caption text-muted-foreground @min-[34rem]/detail-content:hidden"
              >
                {m.bond_upgrade()}
              </span>
              <UpgradeConditions level={row.level} conditions={row.conditions} />
            </TableCell>
            <TableCell className="align-top wrap-anywhere whitespace-normal">
              <span
                aria-hidden
                className="mb-1 block type-caption text-muted-foreground @min-[34rem]/detail-content:hidden"
              >
                {m.unlock_content()}
              </span>
              <div className="grid gap-2">
                {row.unlocks.map((unlock, index) => (
                  <div key={index}>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-medium">
                      {unlock.personal && <Badge variant="primary">{m.exclusive()}</Badge>}
                      <span>{unlock.name ?? m.unnamed_ability()}</span>
                    </div>
                    {unlock.description && (
                      <p className="text-muted-foreground">{unlock.description}</p>
                    )}
                    {unlock.additionalRequirement && (
                      <p>{unlock.additionalRequirement.description}</p>
                    )}
                  </div>
                ))}
                {!row.unlocks.length && "—"}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
