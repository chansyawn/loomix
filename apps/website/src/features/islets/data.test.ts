import { isNotFound } from "@tanstack/react-router";
import { emptyConceptIcons } from "@loomix/schema/assets";
import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "@/features/omnidex/data/fixture";
import { isletDetailRequest } from "./data";

const requestUrl = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();

test("非法详情 ID 不读取资源，未知详情 ID 直接进入 404", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  await expect(async () => isletDetailRequest("01", request)).rejects.toSatisfy(isNotFound);
  expect(request).not.toHaveBeenCalled();
  await expect(isletDetailRequest("1", request).request).rejects.toSatisfy(isNotFound);
  expect(request).toHaveBeenCalledTimes(1);
  expect(
    request.mock.calls.filter(([input]) => requestUrl(input).endsWith("/islets/details/1.json")),
  ).toHaveLength(1);
});

test("星屿详情只在实景图可用时为骨架预留 16:9", async () => {
  const illustration = { assetId: "islet", variant: "illustration" } as const;
  const missing = { ...illustration, assetId: "missing" };
  const sha256 = "a".repeat(64);
  const request = vi.fn(
    fixtureRequest({
      ...catalogFixture(),
      starsea: {
        mineralSpawns: [],
        flowerSpawns: [],
        regions: [
          {
            id: 1,
            name: "星海",
            galaxyName: "禾夏",
            unlockTip: null,
            map: null,
            stationImage: null,
            explorationIsletIds: [1, 2, 3],
            creatureSpawns: [],
            encounters: [],
          },
        ],
        iconStyles: [{ id: 1, name: "水域", icon: null }],
        islets: [illustration, missing, null].map((image, index) => ({
          id: index + 1,
          name: `星屿 ${index + 1}`,
          iconStyleId: 1,
          lockedHour: 12,
          requiredDistinctVisits: null,
          levelWeights: [100],
          illustration: image,
          displayedCreatureIds: null,
          displayedSpecialtyIds: null,
        })),
      },
      imageIndex: {
        conceptIcons: emptyConceptIcons(),
        images: [
          {
            ...illustration,
            sha256,
            file: `assets/${sha256}.webp`,
            bytes: 1,
            width: 16,
            height: 9,
          },
        ],
      },
    }),
  );
  await expect(isletDetailRequest("1", request).imageAspect).resolves.toBe("aspect-video");
  expect(request).toHaveBeenCalledTimes(1);
  await expect(isletDetailRequest("2", request).imageAspect).resolves.toBe("aspect-2/1");
  await expect(isletDetailRequest("3", request).imageAspect).resolves.toBe("aspect-2/1");
});

test("资源读取失败时报告加载错误", async () => {
  const request: typeof fetch = async () => new Response(null, { status: 503 });
  await expect(isletDetailRequest("1", request).request).rejects.toThrow("islets/details/1：503");
});
