import { omnidexEntryLocation } from "@/features/omnidex/entry-location";
import type { Pattern } from "./data";

export function constructionLocation(
  { id, view, unlockItemId }: Pick<Pattern, "id" | "view" | "unlockItemId">,
  decalId?: number,
) {
  const location =
    unlockItemId === null
      ? ({
          to: "/construction/$kind/$id",
          params: { kind: view === "roads" ? "road" : "decal-group", id: String(id) },
          search: {},
        } as const)
      : omnidexEntryLocation({ id: unlockItemId });
  return { ...location, hash: decalId ? `decal-${decalId}` : undefined };
}
