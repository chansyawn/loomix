import { afterEach, expect, test, vi } from "vite-plus/test";
import { loadOmnidexIndexes } from "./load";
import { loadFurniture } from "../furniture/data";
import { loadDressUp } from "../dress-up/data";
import { catalogFixture, fixtureRequest, imageIndexFixture } from "./fixture";

afterEach(() => vi.unstubAllGlobals());
test("loads manifest-selected documents and keeps confirmed empty collections empty", async () => {
  vi.stubGlobal("fetch", vi.fn(fixtureRequest(catalogFixture())));
  await expect(loadFurniture()).resolves.toMatchObject({ items: [], sets: [] });
});

test("缺失卡底时仍可读取外观卡资料和目标图标", async () => {
  const fixture = catalogFixture({}, [
    { id: 1, kind: "furniture", name: "木椅" },
    {
      id: 2,
      kind: "appearanceUnlockCard",
      name: "外观卡",
      front: { background: { assetId: "卡片底纹", variant: "card-background" } },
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
  await expect(loadDressUp()).resolves.toMatchObject({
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
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("missing", { status: 404 })));
  await expect(loadOmnidexIndexes()).rejects.toThrow("Unable to load website resource manifest");
});
