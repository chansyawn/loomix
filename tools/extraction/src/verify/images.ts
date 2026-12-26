import assert from "node:assert/strict";
import { clientIconSlots } from "../extraction/client-icons/model.ts";
import { clientIconAtlas } from "../extraction/client-icons/resolve.ts";
import { crossAtlasSpriteName } from "../extraction/images/resolve.ts";
import { neighborImageSlots } from "../extraction/neighbor-images/model.ts";
import { groupBy } from "../workflow/group-by.ts";
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { digest } from "../workflow/hashing.ts";
import { readJson } from "../workflow/json.ts";
import { within } from "../paths.ts";
import type { ClientReadRecords } from "../extraction/model.ts";
import type {
  ImageBinding,
  OriginalImage,
  ImageObject,
  ImageNeed,
} from "../extraction/images/model.ts";
import type { IndexedAsset, SourceAudit, BinDataAsset } from "../extraction/types.ts";
import type { Tables } from "../extraction/source/decode/tables.ts";
import { uiSignature } from "../extraction/source/catalog/context.ts";
import { dyeingSourceFiles, readDyeingInputs } from "../extraction/source/hair-dyeing/inputs.ts";
import { resolveDyeingIcon } from "../extraction/source/hair-dyeing/icons.ts";
import { profile } from "../profile.ts";
import { starseaSourceFiles } from "../extraction/source/starsea/inputs.ts";
import { vignetteSourceFiles } from "../extraction/source/vignettes/inputs.ts";
import { vignetteTables } from "../extraction/source/vignettes/profile.ts";
import { fieldSource } from "../extraction/evidence/table.ts";
import { videoSourcePath } from "../extraction/videos/export.ts";

const normalize = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("\\", "/")
    .replace(/\.(png|jpe?g|tga|psd)$/, "");
const identity = (object: Pick<ImageObject, "packageSha256" | "assetType" | "pathId">) =>
  digest({
    packageSha256: object.packageSha256,
    assetType: object.assetType,
    pathId: object.pathId,
  });

function configuredReferences(
  need: ImageNeed,
  observations: ClientReadRecords,
  tables: Tables,
  source: string,
  dyeingIcons: ReadonlyMap<string, string | null>,
): string[] {
  const { owner } = need;
  if (owner.kind === "rewardDisplay") {
    const row = tables.rows(profile.roots.ui).find((entry) => tables.id(entry) === owner.id);
    assert.ok(row && owner.field === "image");
    assert.deepEqual(need.sources, [fieldSource(row, [0, 4, 5])]);
    const reference = tables.string(row, 5) || tables.string(row, 4);
    return reference ? [reference] : [];
  }
  if (owner.kind === "themeSeason") {
    const season = tables.byId(693).get(owner.id);
    assert.ok(season && need.required);
    if (owner.field === "image" || owner.field === "markImage") {
      const field = owner.field === "image" ? 6 : 32;
      const reference = tables.string(season, field);
      assert.ok(reference);
      assert.deepEqual(need.sources, [fieldSource(season, [field])]);
      return [reference];
    }
    const indices = /^volumes\.(\d+)\.chapters\.(\d+)\.cover$/.exec(owner.field);
    assert.ok(indices);
    const volumeId = Number(tables.string(season, 21)?.split(",")[Number(indices[1])]);
    const chapterId = Number(
      tables.string(tables.byId(699).get(volumeId), 3)?.split(",")[Number(indices[2])],
    );
    const chapter = tables.byId(700).get(chapterId);
    assert.ok(chapter);
    assert.deepEqual(need.sources, [fieldSource(chapter, [6])]);
    return [tables.string(chapter, 6)!];
  }
  if (
    owner.kind === "item" &&
    observations.catalog.items.some((item) => item.id === owner.id && item.kind === "lucaFruit")
  ) {
    const row = tables.byId(369).get(owner.id);
    assert.ok(row && need.required && ["image", "preview"].includes(owner.field));
    const field = owner.field === "image" ? 4 : 6;
    const reference = tables.string(row, field);
    assert.ok(reference);
    assert.deepEqual(need.sources, [fieldSource(row, [field])]);
    if (owner.id !== 201000 || field !== 6) return [reference];
    assert.ok(reference.includes("/2201000_"), "星纹草地预览已变化，复核并移除原路径修正");
    return [reference, reference.replace("/2201000_", "/201000_")];
  }
  if (owner.kind === "roads" || owner.kind === "decalGroups" || owner.kind === "decals") {
    const { table, icon } = profile.construction[owner.kind];
    const row = tables.byId(table).get(owner.id);
    assert.ok(row && owner.field === "image");
    assert.deepEqual(need.sources, [fieldSource(row, [0, icon])]);
    const path = tables.string(row, icon);
    return path ? [path] : [];
  }
  if (owner.kind === "hairColorGroup" || owner.kind === "hairColorBlock") {
    const key = `${owner.kind}:${owner.id}`;
    assert.ok(
      dyeingIcons.has(key) && owner.field === "icon",
      `Independent dyeing image owner ${need.id}`,
    );
    const reference = dyeingIcons.get(key);
    return reference ? [reference] : [];
  }
  if (owner.kind === "guidePage" || owner.kind === "guideCategory") {
    const category = owner.kind === "guideCategory";
    const row = tables
      .rows(725)
      .find((entry) =>
        category ? tables.id(entry) === owner.id : tables.uint(entry, 1) === owner.id,
      );
    assert.ok(row, `生活指南图片来源缺失 ${need.id}`);
    if (category) {
      assert.equal(owner.field, "icon");
      assert.equal(need.required, true);
      return [tables.string(row, 3)!];
    }
    assert.match(owner.field, /^(?:keyboard|touch)\.image$/u);
    const variant =
      owner.field === "touch.image" &&
      tables
        .rows(725)
        .find(
          (entry) =>
            tables.uint(entry, 15) === 2 &&
            [0, 5, 10].every((field) => tables.uint(entry, field) === tables.uint(row, field)),
        );
    const illustration = variant && tables.string(variant, 13) ? variant : row;
    assert.deepEqual(need.sources, [fieldSource(illustration, [1, 13, 15])]);
    return [tables.string(illustration, 13)!];
  }
  if (owner.kind === "vignette") {
    const row = tables.byId(vignetteTables.display).get(owner.id);
    assert.ok(row && owner.field === "illustration", `Independent vignette image owner ${need.id}`);
    const reference = tables.string(row, 3);
    assert.ok(reference, `Missing vignette image reference ${need.id}`);
    return [reference];
  }
  if (owner.kind === "inspoBox") {
    const row = tables.byId(profile.roots.inspoBoxes).get(owner.id);
    assert.ok(row && owner.field === "image", `Independent card set image owner ${need.id}`);
    const value = tables.string(row, 11);
    return value ? [value] : [];
  }
  if (owner.kind.startsWith("starsea")) {
    if (owner.kind === "starseaRegion" && owner.field.startsWith("map.")) {
      assert.ok(need.required);
      if (owner.field === "map.stationIcon")
        return ["UISprite/Load/MaterialStar/Icon_MaterialStar_Station"];
      if (owner.field === "map.gateIcon")
        return ["UISprite/Load/MaterialStar/Icon_MaterialStar_StarDoor"];
      assert.equal(owner.field, "map.background");
      const row = tables.byId(profile.starsea.regions).get(owner.id);
      const sdf = tables.string(row, 12)?.replaceAll("\\", "/").trim();
      assert.ok(sdf && sdf.endsWith("_SDF.png"));
      return [
        sdf.replace("Img_MaterialStarExplore_", "Img_StarExplore_Map_").replace("_SDF.png", ".png"),
      ];
    }
    const [root, field] =
      owner.kind === "starseaRegion"
        ? [profile.starsea.regions, 13]
        : owner.kind === "starseaIslet"
          ? [profile.starsea.islets, profile.fields.starseaIslets.illustration]
          : [profile.starsea.iconStyles, 2];
    const row = tables.rows(root).find((entry) => tables.id(entry) === owner.id);
    assert.ok(row, `Independent starsea image owner ${need.id}`);
    const value = tables.string(row, field)?.trim().replaceAll("\\", "/");
    return value ? [value] : [];
  }
  if (owner.kind !== "neighbor") {
    const record = observations.diagnostics.collection.items.find((entry) => entry.id === owner.id);
    if (owner.kind === "collection" && record?.kind === "series") return [];
    const row = tables.rows(profile.roots.ui).find((row) => tables.id(row) === owner.id);
    return [5, 4].flatMap((field) => {
      const value = tables.string(row, field);
      return value ? [value] : [];
    });
  }
  const [field, key, , paragraph] = owner.field.split(".");
  if (field === "images") {
    const selections = readJson<{ npcId: number; category: string; resourceName: string }[]>(
      path.join(source, "additional-images.json"),
    );
    return selections
      .filter((entry) => entry.npcId === owner.id && entry.category === key)
      .map((entry) => entry.resourceName);
  }
  let value: string | null = null;
  if (field === "stars") {
    const row = tables
      .rows(profile.roots.neighborStars)
      .find(
        (row) =>
          `${tables.uint(row, 5)}:${tables.uint(row, 0)}:${tables.uint(row, 2)}:${tables.uint(row, 3)}` ===
          key,
      );
    assert.ok(row, `Independent star image owner ${need.id}`);
    value = tables.string(row, 15);
  } else if (field === "house") {
    const stageId = Number(owner.field.split(".")[2]);
    const row = tables
      .rows(profile.roots.neighborHouseStages)
      .find((row) => tables.id(row) === stageId);
    assert.ok(row, `Independent house image owner ${need.id}`);
    value = tables.string(row, profile.fields.neighborHouseImage);
  } else if (field === "stories") {
    const rows = tables
      .rows(profile.roots.neighborStories)
      .filter((row) => tables.uint(row, 0) === owner.id && tables.uint(row, 1) === Number(key))
      .sort((a, b) => tables.uint(a, 3, 0) - tables.uint(b, 3, 0));
    const row = rows[Number(paragraph)];
    assert.ok(row, `Independent story image owner ${need.id}`);
    value = tables.string(row, 5);
  } else throw new Error(`Unknown image owner ${need.id}`);
  return value ? [value.replaceAll("\\", "/")] : [];
}

function verifyImageSources(
  directory: string,
  observations: ClientReadRecords,
  originals: OriginalImage[],
) {
  const source = path.join(directory, "source");
  const index = readJson<IndexedAsset[]>(path.join(source, "prepared/asset-index.json"));
  const sourceFiles = dyeingSourceFiles(source);
  const dyeingIcons = new Map<string, string | null>();
  if (sourceFiles.length) {
    const { groups, blocks } = readDyeingInputs(source, index);
    for (const { id, iconPath } of groups.value.colorGroups)
      dyeingIcons.set(`hairColorGroup:${id}`, iconPath);
    for (const { id, iconPath } of blocks.value.colorBlocks)
      dyeingIcons.set(`hairColorBlock:${id}`, iconPath);
  }
  const packages = new Map(
    readJson<{ source: string; sha256: string }[]>(path.join(source, "packages.json")).map(
      (entry) => [entry.source, entry.sha256],
    ),
  );
  const snapshotFiles = readJson<{ path: string; sha256: string }[]>(
    path.join(source, "client-files.json"),
  );
  const snapshot = new Map(snapshotFiles.map((file) => [file.path, file.sha256]));
  for (const [file, sha256] of packages)
    assert.equal(
      sha256,
      snapshot.get(file),
      "Package identity comes from frozen snapshot inventory",
    );
  const audit = readJson<SourceAudit>(path.join(directory, "source-audit.json"));
  assert.equal(audit.passed, true);
  const bindata = readJson<BinDataAsset[]>(path.join(source, "bindata-manifest.json"));
  const expectedPackages = [
    ...new Set([
      ...observations.imageObjects.map((object) => object.source),
      ...observations.lifeGuide.videos.map(({ reference }) => videoSourcePath(reference)),
      ...bindata.map((asset) => asset.Source),
      ...sourceFiles,
      ...vignetteSourceFiles(source),
      ...starseaSourceFiles(source),
    ]),
  ].sort();
  assert.deepEqual(
    audit.records.map((entry) => entry.source).sort(),
    expectedPackages,
    "Every participating candidate package is audited",
  );
  assert.ok([...audit.records, ...audit.configChecks].every((entry) => entry.matchesManifest));
  const exactLocators = new Map<string, Set<string>>();
  const byContainer = new Map<string, IndexedAsset[]>();
  const bySpriteFolderAndName = new Map<string, IndexedAsset[]>();
  for (const entry of index) {
    const locator = JSON.stringify([entry.Source, entry.Type, entry.Name, entry.Container]);
    const ids = exactLocators.get(locator) ?? new Set<string>();
    ids.add(entry.PathID);
    exactLocators.set(locator, ids);
    if (entry.Container) {
      const container = `${entry.Type}:${normalize(entry.Container)}`;
      const entries = byContainer.get(container) ?? [];
      entries.push(entry);
      byContainer.set(container, entries);
      if (entry.Type === "Sprite" && entry.Name) {
        const folder = normalize(entry.Container).split("/").slice(0, -1).join("/");
        const spriteKey = `${folder}/${normalize(entry.Name)}`;
        const siblings = bySpriteFolderAndName.get(spriteKey) ?? [];
        siblings.push(entry);
        bySpriteFolderAndName.set(spriteKey, siblings);
      }
    }
  }
  const objects = new Map<string, ImageObject>();
  for (const object of observations.imageObjects) {
    assert.match(object.pathId, /^(?:0|-?[1-9]\d*)$/);
    assert.ok(BigInt(object.pathId) >= -(2n ** 63n) && BigInt(object.pathId) < 2n ** 63n);
    assert.equal(object.packageSha256, packages.get(object.source));
    assert.equal(object.key, identity(object));
    const exact = exactLocators.get(
      JSON.stringify([object.source, object.assetType, object.resourceName, object.container]),
    );
    assert.deepEqual(exact ? [...exact] : [], [object.pathId], "Unambiguous exporter locator");
    const previous = objects.get(object.key);
    if (previous)
      for (const key of ["container", "resourceName", "assetType"] as const)
        assert.equal(object[key], previous[key], "Conflicting aliases");
    objects.set(object.key, object);
  }
  assert.deepEqual(
    originals.map((entry) => entry.object).sort(),
    [...objects.keys()].sort(),
    "All candidate originals retained",
  );
  const byObject = new Map(originals.map((entry) => [entry.object, entry]));
  for (const original of originals) {
    assert.equal(original.file, `originals/${original.sha256}.png`);
    const bytes = fs.readFileSync(within(directory, original.file));
    assert.equal(digest(bytes), original.sha256, "PNG content identity");
    const png = PNG.sync.read(bytes, { checkCRC: true });
    assert.equal(png.data.length, png.width * png.height * 4);
    assert.deepEqual(
      [png.width, png.height],
      [original.width, original.height],
      "Decoded original dimensions",
    );
  }
  return {
    source,
    index,
    dyeingIcons,
    packages,
    byContainer,
    bySpriteFolderAndName,
    objects,
    byObject,
  };
}

function verifyCardBackgrounds(tables: Tables, observations: ClientReadRecords) {
  const inspoCardUses = new Map<
    string,
    { reference: string; source: string; pathId: string; sources: ImageNeed["sources"] }
  >();
  const cardDisplayRows = tables.byId(
    profile.roots.ui,
    uiSignature(tables),
    new Set(
      observations.catalog.items.filter(({ kind }) => kind === "inspoCard").map(({ id }) => id),
    ),
  );
  for (const item of observations.catalog.items) {
    if (item.kind !== "inspoCard") continue;
    const use = `item:${item.id}:front.background`;
    const row = cardDisplayRows.get(item.id);
    const rarity = row ? tables.uint(row, 15, 0) : null;
    assert.equal(item.rarity, rarity, `Creation card rarity ${item.id}`);
    const sprite = profile.inspoCardBackgrounds.find((entry) => entry.rarity === rarity);
    assert.deepEqual(
      item.front.background,
      sprite ? { use } : null,
      `Creation card image owner ${item.id}`,
    );
    if (row && sprite) {
      const source = profile.inspoCardBackgroundSource;
      inspoCardUses.set(use, {
        ...sprite,
        source,
        sources: [fieldSource(row, [15]), { kind: "asset", file: source, pathId: sprite.pathId }],
      });
    }
  }
  return inspoCardUses;
}

function verifyItemIcons(observations: ClientReadRecords) {
  const blueprints = groupBy(
    observations.neighborImages.flatMap(({ blueprints }) => blueprints),
    ({ itemId }) => `item:${itemId}:image`,
  );
  const relatedIconUses = new Set<string>();
  for (const item of observations.catalog.items) {
    const use = `item:${item.id}:image`;
    if (item.kind === "neighborHouseBlueprint") {
      assert.ok(blueprints.has(use));
      assert.deepEqual(item.image, { use }, `Blueprint image owner ${item.id}`);
      continue;
    }
    if (
      item.kind === "utilityItem" ||
      item.kind === "roadUnlock" ||
      item.kind === "decalGroupUnlock"
    ) {
      assert.deepEqual(item.image, { use }, `Related item icon owner ${item.id}`);
      relatedIconUses.add(use);
    } else if (item.kind === "reference") {
      assert.equal(item.image, null, `Reference image scope ${item.id}`);
    }
  }
  return { blueprints, relatedIconUses };
}

export function verifyImages(
  directory: string,
  tables: Tables,
  observations: ClientReadRecords,
  originals: OriginalImage[],
  bindings: ImageBinding[],
): void {
  const {
    source,
    index,
    dyeingIcons,
    packages,
    byContainer,
    bySpriteFolderAndName,
    objects,
    byObject,
  } = verifyImageSources(directory, observations, originals);
  const resolved = (
    reference: string,
    allowAtlasName: boolean,
    preferSprite: boolean,
  ): IndexedAsset | undefined => {
    const key = normalize(`assets/moleres/rel/sres/${reference}`);
    const preferred = (entries: IndexedAsset[]) => {
      const overlays = entries.filter((entry) => /(?:^|\/)Persistent\//i.test(entry.Source));
      const active = overlays.length ? overlays : entries;
      assert.ok(
        new Set(active.map((entry) => `${entry.Source}:${entry.PathID}`)).size <= 1,
        `Ambiguous exact configuration ${reference}`,
      );
      return active[0];
    };
    const sprite = () =>
      preferred(
        (byContainer.get(`Sprite:${key}`) ?? []).filter(
          (entry) =>
            entry.Name && normalize(entry.Name) === normalize(reference.split("/").at(-1)!),
        ),
      );
    if (preferSprite) {
      const exact = sprite();
      if (exact) return exact;
    }
    const texture = preferred(byContainer.get(`Texture2D:${key}`) ?? []);
    if (texture && !texture.Name?.startsWith("sactx-")) return texture;
    const configured =
      (!preferSprite ? sprite() : undefined) ??
      (allowAtlasName ? preferred(bySpriteFolderAndName.get(key) ?? []) : undefined);
    if (configured || !allowAtlasName) return configured;
    const name = crossAtlasSpriteName(reference);
    if (!name) return undefined;
    return preferred(
      index.filter((entry) => entry.Type === "Sprite" && entry.Container && entry.Name === name),
    );
  };
  const expectedBindings: ImageBinding[] = [];
  const candidateKeys = new Set(
    neighborImageSlots(observations.neighborImages).map((slot) => slot.object),
  );
  for (const { image } of clientIconSlots(observations.clientIcons)) {
    if (!image) continue;
    const key = normalize(`assets/moleres/rel/sres/${image.reference}`);
    const name = key.split("/").at(-1);
    const exact = (byContainer.get(`Sprite:${key}`) ?? []).filter(
      (asset) => asset.Name?.toLowerCase() === name,
    );
    const siblings = bySpriteFolderAndName.get(key) ?? [];
    const atlas = clientIconAtlas(image.reference);
    const members = atlas
      ? (byContainer.get(`Sprite:${normalize(atlas)}`) ?? []).filter(
          (asset) => asset.Name?.toLowerCase() === name,
        )
      : [];
    const matches = exact.length ? exact : siblings.length ? siblings : members;
    assert.equal(
      image.method,
      exact.length
        ? "exact_config_path"
        : siblings.length
          ? "unique_sprite_name"
          : "configured_atlas_member",
    );
    const overlay = matches.filter((entry) => entry.Source.includes("/Persistent/"));
    const active = overlay.length ? overlay : matches;
    const entry = active[0];
    assert.ok(
      entry && new Set(active.map((asset) => `${asset.Source}:${asset.PathID}`)).size === 1,
      `Unique client sprite ${image.reference}`,
    );
    const packageSha256 = packages.get(entry.Source);
    assert.ok(packageSha256);
    assert.equal(
      image.object,
      identity({ packageSha256, assetType: "Sprite", pathId: entry.PathID }),
      image.reference,
    );
    candidateKeys.add(image.object);
  }
  const craftingIconIds = new Set(
    observations.catalog.items.flatMap((item) =>
      item.kind === "inspoCard"
        ? [item.id, item.craftingRecipe.productItemId]
        : item.kind === "cookingRecipeItem"
          ? [item.id]
          : [],
    ),
  );
  const inspoCardUses = verifyCardBackgrounds(tables, observations);
  const { blueprints, relatedIconUses } = verifyItemIcons(observations);
  for (const need of observations.imageNeeds) {
    const blueprintUsages = blueprints.get(need.id);
    const blueprint = blueprintUsages?.[0]?.large;
    const record = observations.diagnostics.collection.items.find(
      (entry) => entry.id === need.owner.id,
    );
    const variant =
      need.owner.field === "front.background"
        ? "card-background"
        : blueprint ||
            need.owner.field === "preview" ||
            (need.owner.kind === "themeSeason" && need.owner.field.endsWith(".cover")) ||
            need.owner.kind === "decalGroups" ||
            need.owner.kind === "neighbor" ||
            need.owner.kind === "inspoBox" ||
            (need.owner.kind === "starseaRegion" && !need.owner.field.endsWith("Icon")) ||
            need.owner.kind === "vignette" ||
            need.owner.kind === "guidePage" ||
            need.owner.kind === "starseaIslet"
          ? "illustration"
          : need.owner.kind === "collection" &&
              record?.category === "furniture" &&
              record.kind === "set"
            ? "banner"
            : "icon";
    assert.equal(need.variant, variant, `Independent image variant ${need.id}`);
    const unlockCard =
      need.owner.kind === "item" &&
      need.owner.field === "front.background" &&
      observations.catalog.items.some(
        (item) => item.id === need.owner.id && item.kind === "appearanceUnlockCard",
      );
    const inspoCard = inspoCardUses.get(need.id);
    if (inspoCard) inspoCardUses.delete(need.id);
    const cardBackground =
      inspoCard ??
      (variant === "card-background" && !unlockCard ? profile.cookingRecipeItems.background : null);
    let references: string[];
    if (unlockCard) {
      const row = tables
        .rows(profile.appearance.tables.cards)
        .find((entry) => tables.id(entry) === need.owner.id);
      const name = tables.string(row, 5);
      assert.ok(row && name, `Missing appearance unlock card background ${need.id}`);
      assert.deepEqual(need.sources, [fieldSource(row, [0, 5])]);
      references = [name];
    } else if (cardBackground) {
      assert.equal(need.owner.kind, "item");
      assert.equal(
        need.id,
        `item:${need.owner.id}:front.background`,
        `Card background identity ${need.id}`,
      );
      assert.equal(
        tables.uint(tables.byId(profile.roots.items).get(need.owner.id), 2),
        inspoCard ? 19 : profile.cookingRecipeItems.type,
        `Card background owner type ${need.id}`,
      );
      assert.deepEqual(
        need.sources,
        inspoCard?.sources ?? [
          { kind: "asset", file: cardBackground.source, pathId: cardBackground.pathId },
        ],
      );
      references = [cardBackground.reference];
    } else {
      references = configuredReferences(need, observations, tables, source, dyeingIcons);
    }
    if (blueprint && blueprintUsages) {
      const config = blueprint.configuration[0]!;
      references = [config.reference];
      assert.equal(need.required, true, `Required blueprint illustration ${need.id}`);
      assert.deepEqual(
        need.sources,
        blueprintUsages.flatMap(({ large }) => {
          assert.equal(large.object, blueprint.object);
          return large.configuration.map((entry) =>
            fieldSource({ root: profile.roots.ui, rowOffset: entry.rowOffset }, [0, 5]),
          );
        }),
      );
      blueprints.delete(need.id);
    }
    const relatedIcon = relatedIconUses.delete(need.id);
    if (relatedIcon) {
      assert.deepEqual(need.owner, { kind: "item", id: need.owner.id, field: "image" });
      const rows = tables.rows(profile.roots.ui).filter((row) => tables.id(row) === need.owner.id);
      const paths = (row: (typeof rows)[number] | undefined) => [
        ...new Set([5, 4].flatMap((field) => tables.string(row, field) || [])),
      ];
      references = paths(rows[0]);
      for (const row of rows)
        assert.deepEqual(paths(row), references, "Consistent related item icons");
      assert.deepEqual(
        need.sources,
        rows.length
          ? rows.map((row) => ({
              kind: "table",
              file: "prepared/ed.obb",
              table: profile.roots.ui,
              rowOffset: row.rowOffset,
              fields: [0, 4, 5],
            }))
          : [{ kind: "tableScan", file: "prepared/ed.obb", table: profile.roots.ui }],
        `Related item icon provenance ${need.id}`,
      );
    }
    const dyeing = need.owner.kind === "hairColorGroup" || need.owner.kind === "hairColorBlock";
    if (dyeing)
      assert.equal(need.required, references.length > 0, `Required dyeing icon ${need.id}`);
    if (
      need.owner.kind === "item" &&
      need.owner.field === "image" &&
      craftingIconIds.has(need.owner.id)
    )
      references = references.filter(
        (reference) => normalize(reference.trim()) !== "uisprite/load/item/cloud",
      );
    if (variant === "card-background")
      assert.equal(need.required, true, `Required card background ${need.id}`);
    if (need.owner.kind === "vignette")
      assert.equal(need.required, true, `Required vignette illustration ${need.id}`);
    let placeholderOnly = false;
    if (
      record?.category === "dishes" &&
      record.kind === "item" &&
      need.owner.field === "image" &&
      references.length &&
      references.every((reference) => normalize(reference.trim()) === "uisprite/load/item/cloud")
    ) {
      placeholderOnly = true;
      assert.equal(need.required, false);
      assert.equal(need.reason, "dish_placeholder_icon");
    }
    if (need.owner.kind === "neighborOutfit") {
      references = references.filter((reference) => reference.trim());
      assert.ok(references.length, `Missing neighbor outfit icon configuration ${need.id}`);
      const selected = references.find(
        (reference) => normalize(reference.trim()) !== "uisprite/load/item/cloud",
      );
      placeholderOnly = selected === undefined;
      if (selected !== undefined) references = [selected];
      assert.equal(
        need.required,
        !placeholderOnly,
        `Independent outfit image requirement ${need.id}`,
      );
      assert.equal(
        need.reason,
        placeholderOnly ? "neighbor_outfit_placeholder_icon" : "configured_resource_missing",
        `Independent outfit image reason ${need.id}`,
      );
    }
    assert.deepEqual(need.references, references, `Independent image configuration ${need.id}`);
    const additional = need.owner.kind === "neighbor" && need.owner.field.startsWith("images.");
    const candidates = references.flatMap((reference, rank) => {
      if (placeholderOnly) return [];
      if (blueprint) return [{ reference, rank, object: blueprint.object }];
      if (inspoCard) {
        const { source, pathId } = inspoCard;
        const packageSha256 = packages.get(source);
        assert.ok(packageSha256, `Frozen creation card sprite ${need.id}`);
        const object = identity({ packageSha256, assetType: "Sprite", pathId });
        assert.equal(
          objects.get(object)?.resourceName,
          reference,
          `Creation card sprite ${need.id}`,
        );
        return [{ reference, rank, object }];
      }
      if (unlockCard) {
        const members = (
          byContainer.get(`Sprite:${normalize(profile.appearance.spriteAtlas)}`) ?? []
        ).filter((entry) => entry.Name === reference);
        const overlays = members.filter((entry) => entry.Source.includes("/Persistent/"));
        const active = overlays.length ? overlays : members;
        const sprite = active[0];
        assert.ok(
          sprite && new Set(active.map((entry) => `${entry.Source}:${entry.PathID}`)).size === 1,
          `Unique appearance unlock card sprite ${need.id}`,
        );
        const packageSha256 = packages.get(sprite.Source);
        assert.ok(packageSha256);
        return [
          {
            reference,
            rank,
            object: identity({ packageSha256, assetType: "Sprite", pathId: sprite.PathID }),
          },
        ];
      }
      if (dyeing) {
        const asset = resolveDyeingIcon(index, reference);
        return [
          {
            reference,
            rank,
            object: identity({
              ...asset,
              assetType: "Sprite",
              packageSha256: packages.get(asset.source)!,
            }),
          },
        ];
      }
      if (additional) {
        const selections = readJson<
          {
            npcId: number;
            category: string;
            source: string;
            assetType: "Sprite" | "Texture2D";
            pathId: string;
          }[]
        >(path.join(source, "additional-images.json"));
        const selection = selections.find(
          (entry) =>
            entry.npcId === need.owner.id && `images.${entry.category}` === need.owner.field,
        )!;
        const packageSha256 = packages.get(selection.source)!;
        return [{ reference, rank, object: identity({ ...selection, packageSha256 }) }];
      }
      if (!reference.startsWith("UISprite/")) return [];
      const asset = resolved(
        reference,
        relatedIcon ||
          need.owner.kind === "themeSeason" ||
          need.owner.kind === "rewardDisplay" ||
          need.owner.kind === "guideCategory" ||
          need.sources.some((source) => source.kind === "table" && source.table === 369) ||
          (need.owner.kind.startsWith("starsea") && need.owner.field !== "map.background") ||
          variant === "card-background",
        relatedIcon || (need.owner.kind === "starseaRegion" && need.owner.field.startsWith("map.")),
      );
      if (cardBackground) {
        assert.equal(asset?.Type, "Sprite");
        assert.equal(asset.Name, reference.split("/").at(-1));
        assert.equal(asset.Source, cardBackground.source);
        assert.equal(asset.PathID, cardBackground.pathId);
      }
      return asset
        ? [
            {
              reference,
              rank,
              object: identity({
                packageSha256: packages.get(asset.Source)!,
                assetType: asset.Type as ImageObject["assetType"],
                pathId: asset.PathID,
              }),
            },
          ]
        : [];
    });
    assert.deepEqual(need.candidates, candidates, `Complete authoritative candidates ${need.id}`);
    for (const candidate of candidates) candidateKeys.add(candidate.object);
    const ordered = [...candidates].sort((a, b) => {
      const left = byObject.get(a.object)!;
      const right = byObject.get(b.object)!;
      return (
        right.width * right.height - left.width * left.height ||
        a.rank - b.rank ||
        (a.object < b.object ? -1 : a.object > b.object ? 1 : 0)
      );
    });
    assert.ok(ordered.length || !need.required, `Required image ${need.id}`);
    expectedBindings.push({
      use: need.id,
      object: ordered[0]?.object ?? null,
      reason: ordered.length ? null : need.reason,
    });
  }
  assert.equal(inspoCardUses.size, 0, "Every creation card has a background lookup");
  assert.equal(relatedIconUses.size, 0, "Every related item icon has an image lookup");
  assert.equal(blueprints.size, 0, "Every house blueprint has its large illustration");
  assert.deepEqual(
    [...objects.keys()].sort(),
    [...candidateKeys].sort(),
    "Exact participating source objects",
  );
  assert.deepEqual(
    bindings,
    expectedBindings.sort((a, b) => a.use.localeCompare(b.use)),
    "Independent resolution/area/rank selection",
  );
}
