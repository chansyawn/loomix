import { expect, test } from "vite-plus/test";
import { verifyStarseaMaps } from "../../verify/starsea.ts";
import { mapBackground, parseStarseaMaps, regionPositions } from "./starsea-maps.ts";

const regions = [1, 2].map((id) => ({
  id,
  station: [0.4, 0.5],
  islets: [[12, 0.5, 0.1]],
  backgroundSha256: "a".repeat(64),
}));
const parse = (connections: number[][][]) =>
  parseStarseaMaps(Buffer.from(JSON.stringify({ regions, connections })));

test("底图内容和手测坐标均与封存来源核对", () => {
  const maps = parse([
    [
      [1, 0.2, 0.3],
      [2, 0.9, 0.8],
    ],
  ]);
  const icon = { assetId: "icon", variant: "icon" } as const;
  const data = {
    islets: [],
    iconStyles: [],
    mineralSpawns: [],
    flowerSpawns: [],
    regions: maps.regions.map(({ id }) => ({
      id,
      name: "区域",
      galaxyName: "星系",
      unlockTip: null,
      stationImage: null,
      encounters: [],
      explorationIsletIds: [12],
      creatureSpawns: [],
      map: {
        ...regionPositions(maps, id).positions,
        background: { assetId: "base", variant: "illustration" as const },
        stationIcon: icon,
        gateIcon: icon,
      },
    })),
  };
  const image = { object: "base", file: "base.png", width: 20, height: 20, sha256: "a".repeat(64) };
  verifyStarseaMaps(data, maps, [image]);
  expect(() => verifyStarseaMaps(data, maps, [{ ...image, sha256: "b".repeat(64) }])).toThrow(
    "底图变化",
  );
  data.regions[0].map.gates[0].x = 0.7;
  expect(() => verifyStarseaMaps(data, maps, [image])).toThrow();
});

test("地图从同目录的 SDF 名称推导，未知命名中止", () => {
  expect(mapBackground("UISprite/Load/StarExplore/Img_MaterialStarExplore_saiji01_SDF.png")).toBe(
    "UISprite/Load/StarExplore/Img_StarExplore_Map_saiji01.png",
  );
  expect(() => mapBackground("other/Img_MaterialStarExplore_saiji01_SDF.png")).toThrow();
  expect(() => mapBackground(null)).toThrow();
});

test("星门两端使用本区坐标和对侧区域，坐标及关联变化需复核", () => {
  const maps = parse([
    [
      [1, 0.2, 0.3],
      [2, 0.9, 0.8],
    ],
  ]);
  expect(regionPositions(maps, 1).positions.gates).toEqual([{ targetRegionId: 2, x: 0.2, y: 0.3 }]);
  expect(regionPositions(maps, 2).positions.gates).toEqual([{ targetRegionId: 1, x: 0.9, y: 0.8 }]);
  expect(() => regionPositions(maps, 3)).toThrow();
  expect(() =>
    parse([
      [
        [1, 0, 0],
        [3, 1, 1],
      ],
    ]),
  ).toThrow();
  expect(() =>
    parse([
      [
        [1, 0, 0],
        [1, 1, 1],
      ],
    ]),
  ).toThrow();
  expect(() =>
    parse([
      [
        [1, -0.1, 0],
        [2, 1, 1],
      ],
    ]),
  ).toThrow();
});
