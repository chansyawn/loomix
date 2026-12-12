import { beforeEach, afterEach, expect, test, vi } from "vite-plus/test";
import { catalogFixture, fixtureRequest, imageIndexFixture } from "./fixture";

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());
test("loads derived documents and keeps confirmed empty collections empty", async () => {
  const { loadFurniture } = await import("@/features/furniture/data");
  vi.stubGlobal("fetch", vi.fn(fixtureRequest(catalogFixture())));
  await expect(loadFurniture()).resolves.toMatchObject({ items: [], sets: [] });
});

test("未配置卡底时仍可读取外观卡资料和目标图标", async () => {
  const { loadFurniture } = await import("@/features/furniture/data");
  const { loadClothing } = await import("@/features/clothing/data");
  const fixture = catalogFixture({}, [
    { id: 1, kind: "furniture", name: "木椅" },
    {
      id: 2,
      kind: "appearanceUnlockCard",
      name: "外观卡",
      front: null,
      unlocksAppearanceId: 3,
    },
    { id: 3, kind: "appearance", name: "短发", image: { assetId: "短发图标", variant: "icon" } },
  ]);
  const fixtureImages = imageIndexFixture(fixture.catalog);
  const imageIndex = {
    ...fixtureImages,
    images: fixtureImages.images
      .filter((image) => image.variant !== "card-background")
      .map((image) => ({ ...image, file: `assets/${image.sha256}.webp` })),
  };
  vi.stubGlobal("fetch", vi.fn(fixtureRequest({ ...fixture, imageIndex })));

  await expect(loadFurniture()).resolves.toMatchObject({ items: [{ id: 1, name: "木椅" }] });
  await expect(loadClothing("appearances")).resolves.toMatchObject({
    appearances: [
      {
        id: 3,
        unlockCards: [
          { id: 2, name: "外观卡", face: { background: null, foreground: expect.any(String) } },
        ],
      },
    ],
  });
});
test("rejects failed resource requests", async () => {
  const { loadFurniture } = await import("@/features/furniture/data");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("missing", { status: 404 })));
  await expect(loadFurniture()).rejects.toThrow("furniture/index：404");
});
