import {
  hintField,
  textField,
  type DetailField,
} from "@/features/wiki-pages/detail-page/field-model";
import type { neighborEncounterIslets } from "@loomix/schema/website-views/starsea/view";
import type { neighborVignettes } from "@loomix/schema/website-views/vignettes/view";
import type { NeighborDetail } from "@loomix/schema/website-views/neighbors/view";

export function neighborProfileFields({ profile, stars }: NeighborDetail): DetailField[] {
  const galaxies = stars.flatMap(({ name, galaxy }) => {
    if (!galaxy) return [];
    return stars.length > 1 ? `${name} · ${galaxy}星系` : `${galaxy}星系`;
  });
  return [
    textField("昵称", profile.nickname),
    textField("英文名", profile.englishName),
    textField("生日", profile.birthday),
    textField("所属星球", stars.map((star) => star.name).join("、")),
    textField("所属星系", galaxies.join("\n")),
  ];
}

export function neighborPlaceFields(
  { islets: candidates, unconfirmedRegions }: ReturnType<typeof neighborEncounterIslets>,
  vignettes: ReturnType<typeof neighborVignettes>,
): DetailField[] {
  const isletLabel = "邂逅星屿";
  const vignetteLabel = "关联小栖地";
  const note = unconfirmedRegions.length
    ? `${unconfirmedRegions.join("、")}的候选星屿未确认`
    : undefined;
  return [
    candidates.length
      ? {
          kind: "entries",
          label: isletLabel,
          note,
          value: candidates.map(({ id, name, image, regions, anchor }) => ({
            key: id,
            name,
            image,
            note: regions.join("、"),
            destination: {
              to: "/starsea/islets/$id",
              params: { id: String(id) },
              hash: anchor,
            },
          })),
        }
      : hintField(isletLabel, note ?? null),
    {
      kind: "entries",
      label: vignetteLabel,
      value: vignettes.map(({ id, name, image }) => ({
        key: id,
        name,
        image,
        destination: {
          to: "/vignettes/$id",
          params: { id: String(id) },
          hash: "related-neighbors",
        },
      })),
    },
  ];
}
