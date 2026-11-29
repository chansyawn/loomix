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
    return { title: `完成备忘《${memoTitle}》`, routes: [] };

  const locations = { default: "", homePlanet: "主星", islet: "星屿" };
  const actions = { secondEncounter: "与友邻再会", completeTask: "", completeMemo: "完成备忘" };
  return {
    title: memoTitle ? `《${memoTitle}》` : null,
    routes: routes
      .map((entry) => [locations[entry.route], actions[entry.kind]].filter(Boolean).join(" · "))
      .filter(Boolean),
  };
}

export function friendshipLevelsOf(neighbor: Neighbor, commonUnlocks: Neighbors["commonUnlocks"]) {
  const unlocks = [
    ...commonUnlocks.map((unlock) => ({ ...unlock, personal: false, additionalRequirement: null })),
    ...neighbor.abilities.map((ability) => ({ ...ability, personal: true })),
  ];
  const levels = new Set([
    ...neighbor.upgrades.map((upgrade) => upgrade.targetLevel),
    ...unlocks.map((unlock) => unlock.unlockLevel),
  ]);
  return [...levels]
    .sort((first, second) => first - second)
    .map((level) => ({
      level,
      conditions: neighbor.upgrades
        .filter((entry) => entry.targetLevel === level)
        .map(upgradeCondition)
        .filter((condition) => condition.title || condition.routes.length),
      unlocks: unlocks.filter((entry) => entry.unlockLevel === level),
    }));
}
