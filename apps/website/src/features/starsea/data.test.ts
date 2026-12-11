import { isNotFound } from "@tanstack/react-router";
import { emptyConceptIcons } from "@loomix/schema/assets";
import { expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest } from "../omnidex/data/fixture";
import { loadStarseaList, starseaDetailRequest } from "./data";

const requestUrl = (input: Parameters<typeof fetch>[0]) =>
  input instanceof Request ? input.url : input.toString();

test("星海列表只读取星海派生文档", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  await expect(loadStarseaList(request)).resolves.toEqual({ regions: [], islets: [] });
  const paths = request.mock.calls.map(([input]) => requestUrl(input).split("/").at(-1));
  expect(new Set(paths)).toEqual(new Set(["starsea.json"]));
  expect(request).toHaveBeenCalledTimes(1);
});

test("非法详情 ID 不读取资源，未知详情 ID 直接进入 404", async () => {
  const request = vi.fn(fixtureRequest(catalogFixture()));
  await expect(async () => starseaDetailRequest("01", request)).rejects.toSatisfy(isNotFound);
  expect(request).not.toHaveBeenCalled();
  await expect(starseaDetailRequest("1", request).load()).rejects.toSatisfy(isNotFound);
  expect(request).toHaveBeenCalledTimes(1);
  expect(
    request.mock.calls.filter(([input]) =>
      requestUrl(input).endsWith("/details/starsea-islets/1.json"),
    ),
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
        regions: [
          {
            id: 1,
            name: "星海",
            galaxyName: "禾夏",
            unlockTip: null,
            mapImage: null,
            stationImage: null,
            explorationIsletIds: [1, 2, 3],
            encounters: [],
          },
        ],
        iconStyles: [{ id: 1, name: "水域", icon: null }],
        islets: [illustration, missing, null].map((image, index) => ({
          id: index + 1,
          name: `星屿 ${index + 1}`,
          iconStyleId: 1,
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
  await expect(starseaDetailRequest("1", request).imageAspect).resolves.toBe("aspect-video");
  expect(request).toHaveBeenCalledTimes(1);
  await expect(starseaDetailRequest("2", request).imageAspect).resolves.toBe("aspect-2/1");
  await expect(starseaDetailRequest("3", request).imageAspect).resolves.toBe("aspect-2/1");
});

test("资源读取失败时报告加载错误", async () => {
  const request: typeof fetch = async () => new Response(null, { status: 503 });
  await expect(starseaDetailRequest("1", request).load()).rejects.toThrow(
    "details/starsea-islets/1：503",
  );
});
