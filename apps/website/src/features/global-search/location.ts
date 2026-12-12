import type { ParsedLocation } from "@tanstack/react-router";
import { neighborsOrigin } from "../neighbors/navigation";
import {
  houseLocation,
  omnidexCardLocation,
  omnidexEntryLocation,
  omnidexOrigin,
} from "../omnidex/entry-location";
import { starseaSearchSchema } from "../starsea/search";
import { vignetteSearchSchema } from "../vignettes/search";
import type { SearchTarget } from "./search";

export function searchLocation(target: SearchTarget, origin: ParsedLocation) {
  const params = { id: String(target.id) };
  const index = origin.state.__TSR_index;
  switch (target.kind) {
    case "item":
    case "collection":
    case "card":
      return {
        ...(target.kind === "card"
          ? omnidexCardLocation(target.cardKind, target.targetId)
          : omnidexEntryLocation(target)),
        state: { omnidexOrigin: omnidexOrigin(origin) },
      };
    case "blueprint":
      return {
        ...houseLocation(target.neighborId),
        state: { omnidexOrigin: omnidexOrigin(origin), neighborsOrigin: neighborsOrigin(origin) },
      };
    case "neighbor":
      return {
        to: "/neighbors/$id",
        params,
        state: { neighborsOrigin: neighborsOrigin(origin) },
      } as const;
    case "islet":
      return {
        to: "/islets/$id",
        params,
        state: {
          starseaOrigin:
            origin.pathname === "/starsea"
              ? { index, search: starseaSearchSchema.parse(origin.search) }
              : origin.state.starseaOrigin,
        },
      } as const;
    case "vignette":
      return {
        to: "/vignettes/$id",
        params,
        state: {
          vignetteOrigin:
            origin.pathname === "/vignettes"
              ? { index, search: vignetteSearchSchema.parse(origin.search) }
              : origin.state.vignetteOrigin,
        },
      } as const;
    case "region":
      return { to: "/starsea", search: { region: target.id } } as const;
    case "flowerSeries":
      return { to: "/flowers", search: { series: target.id } } as const;
    case "tool":
      return { to: target.id, search: {} } as const;
  }
}
