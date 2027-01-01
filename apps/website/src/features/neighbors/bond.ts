import { m } from "@/paraglide/messages.js";
import type { Neighbor, Neighbors } from "@loomix/schema/neighbors";

type Upgrade = Neighbor["upgrades"][number];

function upgradeCondition({ memoTitle, routes }: Upgrade) {
  const [first] = routes;
  if (
    memoTitle &&
    routes.length === 1 &&
    first?.route === "default" &&
    first.kind === "completeMemo"
  )
    return { title: m.memo_complete_title({ title: memoTitle }), routes: [] };

  const locations = { default: "", homePlanet: m.main_planet(), islet: m.search_islet() };
  const actions = {
    secondEncounter: m.meet_again(),
    completeTask: "",
    completeMemo: m.memo_complete(),
  };
  return {
    title: memoTitle,
    routes: routes
      .map((entry) => [locations[entry.route], actions[entry.kind]].filter(Boolean).join(" · "))
      .filter(Boolean),
  };
}

export function bondLevelsOf(
  neighbor: Neighbor,
  { commonUnlocks, rewardEvents }: Pick<Neighbors, "commonUnlocks" | "rewardEvents">,
) {
  const rewards = neighbor.exclusiveRewards;
  const events = rewards
    ? rewardEvents.filter(({ kind }) => {
        switch (kind) {
          case "inspoCard":
            return rewards.inspoCardIds.length > 0;
          case "recipe":
            return rewards.recipeItemId !== null;
          case "clothing":
            return rewards.clothingItemIds.length > 0;
        }
      })
    : [];
  const unlocks = [
    ...commonUnlocks.map((unlock) => ({
      ...unlock,
      personal: false as const,
      additionalRequirement: null,
    })),
    ...neighbor.abilities.map((ability) => ({ ...ability, personal: true as const })),
  ];
  const levels = new Set([
    ...neighbor.upgrades.map((upgrade) => upgrade.targetLevel),
    ...events.map((event) => event.minBondLevel),
    ...unlocks.map((unlock) => unlock.unlockLevel),
  ]);
  return [...levels]
    .sort((first, second) => first - second)
    .map((level) => ({
      level,
      eventKinds: [
        ...new Set(
          events.filter((event) => event.minBondLevel === level).map((event) => event.kind),
        ),
      ],
      conditions: neighbor.upgrades
        .filter((entry) => entry.targetLevel === level)
        .map(upgradeCondition)
        .filter((condition) => condition.title || condition.routes.length),
      unlocks: unlocks.filter((entry) => entry.unlockLevel === level),
    }));
}
