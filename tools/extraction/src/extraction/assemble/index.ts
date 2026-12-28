import type { ImageRef } from "@loomix/schema/assets";
import { conceptIconIndex } from "../client-icons/concepts.ts";
import { assembleClientIcons } from "../client-icons/model.ts";
import { assembleNeighborImages } from "../neighbor-images/model.ts";
import { conceptImages, imageKey } from "@loomix/schema/assets";
import { referencedImages } from "@loomix/schema/dataset/images";
import { parseDataset } from "@loomix/schema/dataset";
import type { FieldProvenance } from "../evidence/domain-schema.ts";
import { FieldProvenanceReportSchema } from "../evidence/domain-schema.ts";
import { bindImages } from "../images/bind.ts";
import type { OriginalImage } from "../images/model.ts";
import type { ClientReadRecords } from "../model.ts";
import { buildNeighbors } from "./neighbors.ts";
import { neighborReferencedItemIds } from "../source/neighbors/references.ts";
import { buildDomainEvidence } from "./evidence.ts";
import { validateDomainEvidence } from "./validate-evidence.ts";
import { assembleCatalog } from "./catalog.ts";
import { assembleStarseaSpawns } from "./starsea-spawns.ts";
import { plantingDomainEvidence } from "./planting-evidence.ts";
import { starseaItemIds } from "../source/starsea/read.ts";
import { assembleFlowerBreeding } from "../external/flower-breeding.ts";
import type { FrozenFlowerBreeding } from "../external/flower-breeding.ts";
import { fertilizerBlendItemIds } from "@loomix/schema/fertilizer-blend";
import { dyeMaterialIds } from "../source/hair-dyeing/read.ts";
import { acquisitionHintIndex } from "./acquisition-hints.ts";
import { guideVideoUse, type ExtractedVideo } from "../videos/model.ts";

export function assemble(
  observations: ClientReadRecords,
  originals: readonly OriginalImage[],
  flowerBreeding: FrozenFlowerBreeding,
  videos: readonly ExtractedVideo[] = [],
) {
  const videoIds = new Map(videos.map(({ reference, sha256 }) => [reference, sha256]));
  const videoUses = new Map<string, string>();
  for (const { use, reference } of observations.lifeGuide.videos) {
    const id = videoIds.get(reference);
    if (!id || videoUses.has(use)) throw new Error(`生活指南视频来源缺失或用途重复：${use}`);
    videoUses.set(use, id);
  }
  const bound = bindImages(observations.imageNeeds, originals);
  const needs = new Map(observations.imageNeeds.map((need) => [need.id, need]));
  const objects = new Map(observations.imageObjects.map((object) => [object.key, object]));
  const imageProofs: FieldProvenance[] = [];
  const image = (
    use: string | null,
    collection: string,
    id: number,
    fieldPath: string,
  ): ImageRef | null => {
    if (use === null)
      throw new Error(`Image use must be explicit ${collection}:${id}:${fieldPath}`);
    const result = bound.image(use);
    const need = needs.get(use)!;
    let ownerKind: typeof need.owner.kind;
    if (collection === "catalog.collections") ownerKind = "collection";
    else if (collection === "catalog.inspoBoxes") ownerKind = "inspoBox";
    else if (collection === "neighbors.neighbors") ownerKind = "neighbor";
    else if (collection === "themeSeasons") ownerKind = "themeSeason";
    else if (collection === "catalog.rewardDisplays") ownerKind = "rewardDisplay";
    else if (collection === "starsea.regions") ownerKind = "starseaRegion";
    else if (collection === "starsea.islets") ownerKind = "starseaIslet";
    else if (collection === "starsea.iconStyles") ownerKind = "starseaIconStyle";
    else if (collection === "lifeGuide.categories") ownerKind = "guideCategory";
    else if (collection === "lifeGuide.pages") ownerKind = "guidePage";
    else if (collection === "vignettes.templates") ownerKind = "vignette";
    else if (collection === "construction.roads") ownerKind = "roads";
    else if (collection === "construction.decalGroups") ownerKind = "decalGroups";
    else if (collection === "construction.decals") ownerKind = "decals";
    else if (collection === "hairDyeing.colorGroups") ownerKind = "hairColorGroup";
    else if (collection === "hairDyeing.colorBlocks") ownerKind = "hairColorBlock";
    else {
      const item = observations.catalog.items.find((item) => item.id === id);
      if (!item) throw new Error(`Missing image owner ${id}`);
      ownerKind =
        item.kind === "seed" ? "seed" : item.kind === "neighborOutfit" ? "neighborOutfit" : "item";
    }
    if (need.owner.id !== id || need.owner.kind !== ownerKind)
      throw new Error(`Image use belongs to a different owner ${use} → ${collection}:${id}`);
    const object = result ? objects.get(result.assetId) : null;
    if (result && !object) throw new Error(`Missing image object ${result.assetId}`);
    imageProofs.push({
      entity: { collection, id },
      fieldPath,
      status: result ? "confirmed" : "unresolved",
      sources: [
        ...need.sources,
        ...(object ? [{ kind: "asset" as const, file: object.source, pathId: object.pathId }] : []),
      ],
      ruleId:
        collection === "starsea.regions" && fieldPath === "map.background"
          ? "client.starsea.background_from_sdf_name"
          : "client.images.exact_reference_then_area_rank_object",
      reasonCode: result ? null : need.reason,
    });
    return result;
  };
  const readAcquisitionHint = acquisitionHintIndex(
    observations.diagnostics.investigation.acquisitionHints,
  );
  const acquisitionProofs: FieldProvenance[] = [];
  const clientCatalog = assembleCatalog(
    observations.catalog,
    observations.rewards,
    image,
    observations.ingredientItemIds,
    [
      ...neighborReferencedItemIds(observations.neighbors),
      ...starseaItemIds(observations.starsea.data.islets),
      ...dyeMaterialIds(observations.hairDyeing.data),
      ...fertilizerBlendItemIds(observations.fertilizerBlend.data),
    ],
    (collection, id) => {
      const { value, proof } = readAcquisitionHint({ collection, id });
      acquisitionProofs.push(proof);
      return value;
    },
  );
  const { catalog, fields: flowerProofs } = assembleFlowerBreeding(clientCatalog, flowerBreeding);
  const spawns = assembleStarseaSpawns(
    observations.randomPools,
    catalog,
    observations.gameplayTags,
  );
  const neighbors = buildNeighbors(
    observations.neighbors,
    observations.rewards.neighbors,
    (use, id, fieldPath) => image(use, "neighbors.neighbors", id, fieldPath),
    observations.additionalImages.map((entry) => {
      const result = image(
        entry.use,
        "neighbors.neighbors",
        entry.neighborId,
        `images.${entry.category}`,
      );
      if (!result) throw new Error(`Missing additional neighbor image ${entry.use}`);
      return { category: entry.category, neighborId: entry.neighborId, image: result };
    }),
  );
  const catalogIds = new Set(catalog.items.map(({ id }) => id));
  const vignettes = {
    templates: observations.vignettes.templates.map((template) => ({
      ...template,
      illustration: image(
        template.illustration.use,
        "vignettes.templates",
        template.id,
        "illustration",
      ),
    })),
    fallbackItems: observations.vignettes.candidates.filter(({ id }) => !catalogIds.has(id)),
  };
  const clientIcons = assembleClientIcons(
    observations.context.datasetId,
    observations.clientIcons,
    originals,
  );
  const conceptIcons = conceptIconIndex(clientIcons);
  const construction = observations.construction.data;
  function patterns<Entry extends { id: number; image: { use: string } | null }>(
    key: keyof typeof construction,
    entries: Entry[],
  ) {
    return entries.map((entry) => ({
      ...entry,
      image: image(entry.image?.use ?? null, `construction.${key}`, entry.id, "image"),
    }));
  }
  const dataset = parseDataset({
    construction: {
      roads: patterns("roads", construction.roads),
      decalGroups: patterns("decalGroups", construction.decalGroups),
      decals: patterns("decals", construction.decals),
    },
    context: observations.context,
    source: observations.source,
    gameplayTags: observations.gameplayTags,
    conceptIcons,
    themeSeasons: observations.rewards.data.map((season) => ({
      ...season,
      image: image(season.image?.use ?? null, "themeSeasons", season.id, "image"),
      markImage: image(season.markImage?.use ?? null, "themeSeasons", season.id, "markImage"),
      volumes: season.volumes.map((volume, i) => ({
        ...volume,
        chapters: volume.chapters.map((chapter, j) => ({
          ...chapter,
          cover: image(
            chapter.cover?.use ?? null,
            "themeSeasons",
            season.id,
            `volumes.${i}.chapters.${j}.cover`,
          ),
        })),
      })),
    })),
    catalog,
    neighbors,
    starsea: {
      flowerSpawns: spawns.flowers,
      regions: observations.starsea.data.regions.map((region) => ({
        ...region,
        creatureSpawns: spawns.creatures.get(region.id) ?? [],
        stationImage: image(
          region.stationImage?.use ?? null,
          "starsea.regions",
          region.id,
          "stationImage",
        ),
        map: region.map
          ? {
              ...region.map,
              background: image(
                region.map.background.use,
                "starsea.regions",
                region.id,
                "map.background",
              ),
              stationIcon: image(
                region.map.stationIcon.use,
                "starsea.regions",
                region.id,
                "map.stationIcon",
              ),
              gateIcon: image(
                region.map.gateIcon.use,
                "starsea.regions",
                region.id,
                "map.gateIcon",
              ),
            }
          : null,
      })),
      islets: observations.starsea.data.islets.map((islet) => ({
        ...islet,
        illustration: image(
          islet.illustration?.use ?? null,
          "starsea.islets",
          islet.id,
          "illustration",
        ),
      })),
      iconStyles: observations.starsea.data.iconStyles.map((style) => ({
        ...style,
        icon: image(style.icon?.use ?? null, "starsea.iconStyles", style.id, "icon"),
      })),
    },
    vignettes,
    introductions: observations.introductions.data,
    lifeGuide: {
      categories: observations.lifeGuide.data.categories.map((entry) => ({
        ...entry,
        icon: image(entry.icon.use, "lifeGuide.categories", entry.id, "icon"),
      })),
      pages: observations.lifeGuide.data.pages.map((entry) => {
        function content(input: "keyboard" | "touch") {
          const value = entry[input];
          if (!value) return null;
          const use = guideVideoUse(entry.id, input);
          const video = videoUses.get(use);
          if (value.video !== (video ? use : null))
            throw new Error(`生活指南视频绑定不完整：${use}`);
          return {
            ...value,
            video: video ?? null,
            image: value.image
              ? image(value.image.use, "lifeGuide.pages", entry.id, input + ".image")
              : null,
          };
        }
        return { ...entry, keyboard: content("keyboard"), touch: content("touch") };
      }),
    },
    fertilizerBlend: observations.fertilizerBlend.data,
    hairDyeing: {
      ...observations.hairDyeing.data,
      colorGroups: observations.hairDyeing.data.colorGroups.map((entry) => ({
        ...entry,
        icon: image(entry.icon?.use ?? null, "hairDyeing.colorGroups", entry.id, "icon"),
      })),
      colorBlocks: observations.hairDyeing.data.colorBlocks.map((entry) => ({
        ...entry,
        icon: image(entry.icon?.use ?? null, "hairDyeing.colorBlocks", entry.id, "icon"),
      })),
    },
  });
  const fields = [
    ...acquisitionProofs,
    ...observations.purchaseProofs,
    ...observations.sellProofs,
    ...observations.activityProofs,
    ...flowerProofs,
    ...buildDomainEvidence(
      dataset,
      observations.recordProofs,
      observations.detailProofs,
      observations.neighborProofs,
    ),
    ...plantingDomainEvidence(observations.plantProofs, dataset),
    ...observations.rewards.proofs,
    ...observations.starsea.proofs,
    ...spawns.proofs,
    ...observations.lifeGuide.proofs,
    ...observations.introductions.proofs,
    ...observations.construction.proofs,
    ...observations.hairDyeing.proofs,
    ...observations.fertilizerBlend.proofs,
    ...observations.vignettes.proofs.filter(
      (proof) =>
        proof.entity.collection !== "vignettes.fallbackItems" ||
        !catalogIds.has(Number(proof.entity.id)),
    ),
    ...observations.proofs.map(({ owner, id, field, ...proof }) => {
      const collection =
        owner === "tag"
          ? "gameplayTags.tags"
          : owner === "collection"
            ? "catalog.collections"
            : owner === "inspoBox"
              ? "catalog.inspoBoxes"
              : "catalog.items";
      return { ...proof, entity: { collection, id }, fieldPath: field };
    }),
    ...imageProofs,
  ];
  const fieldProvenance = FieldProvenanceReportSchema.parse({
    ...dataset.context,
    kind: "field-provenance",
    fields: validateDomainEvidence(dataset, fields).map((proof) => ({
      ...proof,
      sources: proof.sources.map((source) =>
        source.kind === "asset" ? source : { ...source, file: `source/${source.file}` },
      ),
    })),
  });
  const used = new Set(referencedImages(dataset).map(imageKey));
  const originalByObject = new Map(originals.map((original) => [original.object, original]));
  const iconJobs = [
    ...new Map(
      conceptImages(conceptIcons).map((reference) => [imageKey(reference), reference]),
    ).values(),
  ].map((reference) => ({ ...reference, original: originalByObject.get(reference.assetId)! }));
  const jobs = [...bound.jobs.filter((job) => used.has(imageKey(job))), ...iconJobs];
  if (jobs.length !== used.size)
    throw new Error("Image jobs do not cover the dataset reference graph");
  return {
    dataset,
    fieldProvenance,
    imageBindings: bound.bindings,
    imageJobs: jobs,
    neighborImages: assembleNeighborImages(
      dataset.context.datasetId,
      observations.neighborImages,
      originals,
    ),
    clientIcons,
  };
}
export type Assembly = ReturnType<typeof assemble>;
