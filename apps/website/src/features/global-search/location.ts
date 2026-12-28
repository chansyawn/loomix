import { seasonLocation } from "@/features/seasons/search";
import { activityLocation } from "@/features/handbook/location";
import { guideLocation } from "@/features/handbook/life-guide/location";
import { listOrigin } from "@/features/entry-relations/list-origin";
import { flowerBreedingLocation } from "@/features/flowers/search";
import type { ParsedLocation } from "@tanstack/react-router";
import {
  houseLocation,
  omnidexCardLocation,
  omnidexEntryLocation,
} from "@/features/omnidex/entry-location";
import type { SearchTarget } from "./search";
import { constructionLocation } from "@/features/construction/location";

export function searchLocation(target: SearchTarget, origin: ParsedLocation) {
  const params = { id: String(target.id) };
  const state = { listOrigin: listOrigin(origin) };
  switch (target.kind) {
    case "road":
    case "decalGroup":
      return {
        ...constructionLocation({
          id: target.id,
          view: target.kind === "road" ? "roads" : "decalGroups",
          unlockItemId: null,
        }),
        state,
      };
    case "decal":
      return {
        ...constructionLocation(
          { id: target.groupId, view: "decalGroups", unlockItemId: target.unlockItemId },
          target.id,
        ),
        state,
      };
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
    case "themeSeason":
      return seasonLocation(target.id);
    case "seasonSection":
      return { to: "/seasons", search: target.search, hash: target.hash } as const;
    case "region":
      return { to: "/starsea", search: { region: target.id } } as const;
    case "flowerSeries":
      return flowerBreedingLocation(target.id);
    case "guidePage": {
      const { to, search } = guideLocation(target.id);
      return { to, search: { ...search, input: target.input } };
    }
    case "handbook":
      if (target.id === "guide" || target.id === "activities")
        return { to: "/handbook", search: { view: target.id } } as const;
      return activityLocation(target.id);
    case "starseaMap":
    case "shops":
    case "tool":
      return { to: target.id, search: {} } as const;
  }
}
