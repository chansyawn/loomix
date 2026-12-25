import { profile } from "../../../profile.ts";
import { fieldSource } from "../../evidence/table.ts";
import type { Tables } from "../decode/tables.ts";
import type { PoolReference } from "../random-pools/model.ts";

export function readResourcePoolReferences(tables: Tables): PoolReference[] {
  return tables.rows(profile.starsea.resourceProfiles).flatMap((row) => {
    const profileId = tables.id(row);
    return (tables.string(row, 3) ?? "").split(",").map((entry) => {
      const match = /^([^:]+):(\d+)$/.exec(entry.trim());
      if (!match) throw new Error(`Invalid starsea resource mapping ${entry}`);
      return {
        kind: "starsea" as const,
        profileId,
        field1: tables.uint(row, 1),
        field2: tables.uint(row, 2),
        label: match[1],
        poolId: Number(match[2]),
        source: fieldSource(row, [0, 1, 2, 3]),
      };
    });
  });
}
