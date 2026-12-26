import { keepsakeTiers } from "@/features/neighbors/keepsake-tiers";
import { readWebsiteView } from "@/features/resources/views";
import type { SeasonsData } from "@/features/seasons/data";

export async function loadSeasonExample() {
  const { seasons } = await readWebsiteView<SeasonsData>("seasons/index");
  for (const season of seasons) {
    for (const neighbor of season.neighbors) {
      const group = keepsakeTiers(neighbor.keepsakes).find(({ hasPass }) => hasPass);
      if (!group) continue;
      const paired = group.tiers.filter(({ standard, pass }) => standard && pass).slice(0, 2);
      const passOnly = group.tiers.find(({ standard, pass }) => !standard && pass);
      if (paired.length < 2 || !passOnly) continue;
      const entries = [...paired, passOnly]
        .flatMap(({ standard, pass }) => [standard, pass])
        .filter((entry) => entry !== undefined);
      const rewards = neighbor.keepsakes.map((row) => row.reward);
      return {
        season,
        neighbor,
        entries,
        markedItem: rewards.find(({ item }) => item.themeSeasons?.some((mark) => mark.exchange))
          ?.item,
        display: rewards.find(({ item }) => item.browsable === false),
      };
    }
  }
}

export type SeasonExample = NonNullable<Awaited<ReturnType<typeof loadSeasonExample>>>;
