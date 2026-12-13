import { listOrigin } from "@/features/entry-relations/list-origin";
import type { ParsedLocation } from "@tanstack/react-router";
import {
  houseLocation,
  omnidexCardLocation,
  omnidexEntryLocation,
} from "@/features/omnidex/entry-location";
import type { SearchTarget } from "./search";

export function searchLocation(target: SearchTarget, origin: ParsedLocation) {
  const params = { id: String(target.id) };
  const state = { listOrigin: listOrigin(origin) };
  switch (target.kind) {
    case "item":
    case "collection":
    case "card":
      return {
        ...(target.kind === "card"
          ? omnidexCardLocation(target.cardKind, target.targetId)
          : omnidexEntryLocation(target)),
        state,
      };
    case "blueprint":
      return {
        ...houseLocation(target.neighborId),
        state,
      };
    case "neighbor":
      return { to: "/neighbors/$id", params, state } as const;
    case "islet":
      return { to: "/islets/$id", params, state } as const;
    case "vignette":
      return { to: "/vignettes/$id", params, state } as const;
    case "region":
      return { to: "/starsea", search: { region: target.id } } as const;
    case "flowerSeries":
      return { to: "/flowers", search: { series: target.id } } as const;
    case "tool":
      return { to: target.id, search: {} } as const;
  }
}
