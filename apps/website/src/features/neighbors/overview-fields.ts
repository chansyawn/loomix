import { m } from "@/paraglide/messages.js";
import {
  hintField,
  textField,
  type DetailField,
} from "@/features/wiki-pages/detail-page/field-model";
import type { ResourceState } from "@/features/resources/use-resource";
import type { neighborEncounterIslets } from "@/features/starsea/view";
import type { neighborVignettes } from "@/features/vignettes/view";
import type { NeighborDetail } from "./view";

export function neighborProfileFields({ profile, stars }: NeighborDetail): DetailField[] {
  const galaxies = stars.flatMap(({ name, galaxy }) => {
    if (!galaxy) return [];
    return stars.length > 1
      ? `${name} · ${m.galaxy_name({ name: galaxy })}`
      : m.galaxy_name({ name: galaxy });
  });
  return [
    textField(m.name_nickname(), profile.nickname),
    textField(m.name_english(), profile.englishName),
    { ...textField(m.birthday(), profile.birthday), width: "compact" },
    textField(m.home_galaxy(), galaxies.join("\n")),
    {
      ...textField(m.home_planet(), stars.map((star) => star.name).join(m.list_separator())),
      width: "wide",
    },
  ];
}

function placeField<Value>(
  label: string,
  state: ResourceState<Value> | undefined,
  describe: (value: Value) => DetailField,
): DetailField {
  if (state?.status === "ready") return describe(state.value);
  if (state?.status === "error")
    return { kind: "hint", label, value: m.load_failed(), retry: state.retry };
  return { kind: "hint", label, value: m.loading_short(), live: true };
}

export function neighborPlaceFields(
  islets: ResourceState<ReturnType<typeof neighborEncounterIslets>> | undefined,
  vignettes: ResourceState<ReturnType<typeof neighborVignettes>> | undefined,
): DetailField[] {
  const isletLabel = m.candidate_islets();
  const vignetteLabel = m.related_vignettes();
  return [
    placeField(isletLabel, islets, ({ islets: candidates, unconfirmedRegions }) => {
      const note = unconfirmedRegions.length
        ? m.unknown_islets({ regions: unconfirmedRegions.join(m.list_separator()) })
        : undefined;
      if (!candidates.length) return hintField(isletLabel, note ?? null);
      return {
        kind: "entries",
        label: isletLabel,
        note,
        value: candidates.map(({ id, name, image, regions, anchor }) => ({
          key: id,
          name,
          image,
          thumbnailSize: "wide",
          note: regions.join(m.list_separator()),
          destination: {
            to: "/islets/$id",
            params: { id: String(id) },
            hash: anchor,
          },
        })),
      };
    }),
    placeField(vignetteLabel, vignettes, (templates) => ({
      kind: "entries",
      label: vignetteLabel,
      value: templates.map(({ id, name, image }) => ({
        key: id,
        name,
        image,
        thumbnailSize: "wide",
        destination: {
          to: "/vignettes/$id",
          params: { id: String(id) },
          hash: "related-neighbors",
        },
      })),
    })),
  ];
}
