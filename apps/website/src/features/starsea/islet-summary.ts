import { formatCount } from "@/features/wiki-pages/list-page/filter-count";
import { m } from "@/paraglide/messages.js";
import type { IsletResult } from "./query";

export function isletSummary(islet: IsletResult, showRegion = false) {
  const { matched, specialties, creatures, neighbors } = islet;
  if (islet.encounterEnded)
    return [m.islet_encounter(), m.season_ended(), matched?.name].filter(Boolean).join(" · ");
  if (showRegion) {
    const label = islet.regions.map(({ name }) => name).join(m.list_separator());
    return matched ? m.with_detail({ label, detail: matched.name }) : label;
  }
  if (matched) {
    if (matched.kind === "neighbors") return m.encounter_candidate({ name: matched.name });
    return m.with_detail({
      label: matched.kind === "specialties" ? m.islet_specialty_heading() : m.nav_creatures(),
      detail: matched.name,
    });
  }
  if (!islet.exploration && neighbors.length) {
    return m.encounter_candidate({
      name: neighbors.map(({ name }) => name).join(m.list_separator()),
    });
  }
  const counts = [
    specialties.length && `${m.islet_specialty_heading()} ${formatCount(specialties.length)}`,
    creatures.length && `${m.nav_creatures()} ${formatCount(creatures.length)}`,
  ];
  return (
    counts.filter(Boolean).join(" · ") ||
    (islet.exploration ? m.islet_exploration() : m.islet_encounter())
  );
}
