import { TableFrame } from "@/features/list-page/table-frame";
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

type FriendshipLevel = NeighborDetail["friendshipLevels"][number];

function UpgradeConditions({ level, conditions }: Pick<FriendshipLevel, "level" | "conditions">) {
  if (level === 1) return "初始等级";
  if (!conditions.length) return "—";
  return (
    <div className="grid gap-2">
      {conditions.map((condition, index) => (
        <div key={index} className="grid gap-0.5">
          {condition.title && <span>{condition.title}</span>}
          {condition.routes.length > 1 && (
            <span className="text-xs text-muted-foreground">任选其一</span>
          )}
          {condition.routes.map((route) => (
            <span key={route}>{route}</span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function NeighborFriendshipSection({ levels }: { levels: FriendshipLevel[] }) {
  return (
    <TableFrame>
      <Table aria-label="各级亲密度的升级条件与解锁内容">
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="w-16">
              亲密度
            </TableHead>
            <TableHead scope="col" className="w-1/3">
              升级条件
            </TableHead>
            <TableHead scope="col">解锁内容</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {levels.map((row) => (
            <TableRow key={row.level}>
              <TableHead scope="row" className="h-auto align-top">
                <span className="mt-2 block tabular-nums">{row.level} 级</span>
              </TableHead>
              <TableCell className="align-top wrap-anywhere whitespace-normal">
                <UpgradeConditions level={row.level} conditions={row.conditions} />
              </TableCell>
              <TableCell className="align-top wrap-anywhere whitespace-normal">
                <div className="grid gap-2">
                  {row.unlocks.map((unlock, index) => (
                    <div key={index}>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-medium">
                        {unlock.personal && <Badge>专属</Badge>}
                        <span>{unlock.name ?? "未命名能力"}</span>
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
    </TableFrame>
  );
}
