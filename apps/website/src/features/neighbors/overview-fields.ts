import { m } from "@/paraglide/messages.js";
import {
  hintField,
  textField,
  type DetailField,
} from "@/features/wiki-pages/detail-page/field-model";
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

export function neighborPlaceFields(
  { islets: candidates, unconfirmedRegions }: ReturnType<typeof neighborEncounterIslets>,
  templates: ReturnType<typeof neighborVignettes>,
): DetailField[] {
  const isletLabel = m.candidate_islets();
  const vignetteLabel = m.related_vignettes();
  const note = unconfirmedRegions.length
    ? m.unknown_islets({ regions: unconfirmedRegions.join(m.list_separator()) })
    : undefined;
  return [
    !candidates.length
      ? hintField(isletLabel, note ?? null)
      : {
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
        },
    {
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
    },
  ];
}
