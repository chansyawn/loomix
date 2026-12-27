import type { Starsea } from "@loomix/schema/starsea";
import { z } from "zod";
import { profile } from "../../../profile.ts";
import type { FieldProvenance, EvidenceSource } from "../../evidence/domain-schema.ts";
import type { WithImageUses } from "../../model.ts";
import type { TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import type { imageCollector } from "../images.ts";
import { mapBackground, regionPositions, type StarseaMaps } from "../../external/starsea-maps.ts";
import type { StarseaSceneTimes } from "./inputs.ts";

const roots = profile.starsea;
type Region = Omit<Starsea["regions"][number], "creatureSpawns">;
const weightFields = [3, 6, 9, 12];
const visitCondition = z.strictObject({
  childList: z.strictObject({
    nodeList: z.tuple([
      z.strictObject({
        leaf: z.strictObject({
          thresh: z.number().int().positive(),
          stellarSeaVisitDifferentStarCount: z.strictObject({}),
        }),
      }),
    ]),
  }),
});

function readVisitCondition(raw: string | null) {
  if (!raw) return null;
  const condition: unknown = JSON.parse(raw);
  if (z.strictObject({}).safeParse(condition).success) return null;
  return visitCondition.parse(condition).childList.nodeList[0].leaf.thresh;
}

export function readStarsea(
  tables: Tables,
  neighborIds: ReadonlySet<number>,
  images: Pick<ReturnType<typeof imageCollector>, "configured">,
  maps: StarseaMaps | null,
  sceneTimes: StarseaSceneTimes,
) {
  const rows = (root: number) =>
    [...tables.byId(root).values()].sort((first, second) => tables.id(first) - tables.id(second));
  const localized = (row: TableRow, field: number) => {
    const value = tables.text(row, field);
    if (!value?.trim())
      throw new Error(`Missing starsea text ${row.root}:${tables.id(row)}.${field}`);
    return value;
  };
  const tableSource = (row: TableRow, ...fields: number[]): EvidenceSource => ({
    kind: "table",
    file: "prepared/ed.obb",
    table: row.root,
    rowOffset: row.rowOffset,
    fields,
  });
  const scan = (table: number): EvidenceSource => ({
    kind: "tableScan",
    file: "prepared/ed.obb",
    table,
  });
  const asset = (row: TableRow, field: number) =>
    tables.string(row, field)?.trim().replaceAll("\\", "/") || null;
  const itemIds = (row: TableRow, field: number) => {
    const value = tables.string(row, field);
    if (!value?.trim()) return null;
    const ids = value.split(",").map((token) => {
      const id = Number(token.trim());
      if (!/^\d+$/.test(token.trim()) || !Number.isSafeInteger(id) || id <= 0)
        throw new Error(`Invalid starsea item ID ${tables.id(row)}.${field}: ${token}`);
      return id;
    });
    return [...new Set(ids)];
  };

  const proofs: FieldProvenance[] = [];
  const recordProof = (
    collection: string,
    id: number,
    fieldPath: string,
    sources: EvidenceSource[],
    missing?: string,
  ) => {
    proofs.push({
      entity: { collection, id },
      fieldPath,
      sources,
      status: missing ? "absent" : "confirmed",
      ruleId: "client.starsea.configuration",
      reasonCode: missing ?? null,
    });
  };
  const regionRows = rows(roots.regions);
  const regionIds = new Set(regionRows.map((row) => tables.id(row)));
  if (maps && maps.regions.length !== regionIds.size) throw new Error("星海地图与区域数量不符");
  const isletRows = rows(roots.islets);
  const allIslets = new Set(isletRows.map((row) => tables.id(row)));
  const excluded = new Set<number>(roots.testIsletIds);
  const assertKnownIslet = (id: number) => {
    if (!allIslets.has(id) || excluded.has(id))
      throw new Error(`Invalid linked starsea islet ${id}`);
  };
  const galaxyRows = tables.byId(roots.galaxies);
  const explorationRows = rows(roots.explorationLists);
  const encounters = tables.rows(roots.encounters).map((row) => {
    const regions = tables.vector(row, 4);
    const islets = tables.vector(row, 3);
    if (!regions?.length || regions.some((id) => !regionIds.has(id)))
      throw new Error(`Invalid starsea encounter regions at ${row.rowOffset}`);
    islets?.forEach(assertKnownIslet);
    return {
      row,
      neighborId: tables.id(row),
      regions,
      islets,
      field1: tables.uint(row, 1),
      field5: tables.vector(row, 5),
    };
  });

  const activeIslets = new Set<number>();
  const display = profile.fields.starseaIslets;
  const regions: WithImageUses<Region[]> = regionRows.map((row) => {
    const id = tables.id(row);
    const galaxyId = tables.uint(row, 1);
    const layer = tables.uint(row, 3);
    const galaxy = galaxyRows.get(galaxyId);
    if (!galaxy || layer === null) throw new Error(`Invalid starsea region ${id}`);
    const matching = explorationRows.filter(
      (entry) => tables.uint(entry, 1) === galaxyId && tables.uint(entry, 2) === layer,
    );
    const explorationIsletIds = tables.vector(row, 6);
    const listed = matching.flatMap((entry) => tables.vector(entry, 3) ?? []);
    if (!explorationIsletIds || JSON.stringify(explorationIsletIds) !== JSON.stringify(listed))
      throw new Error(`Conflicting exploration lists for starsea region ${id}`);
    for (const islet of explorationIsletIds) {
      assertKnownIslet(islet);
      activeIslets.add(islet);
    }
    const pool = encounters.filter(
      (entry) => entry.regions.includes(id) && neighborIds.has(entry.neighborId),
    );
    const byNeighbor = new Map<number, typeof pool>();
    for (const entry of pool) {
      const entries = byNeighbor.get(entry.neighborId) ?? [];
      entries.push(entry);
      byNeighbor.set(entry.neighborId, entries);
    }
    const regionEncounters = [...byNeighbor]
      .sort(([first], [second]) => first - second)
      .map(([neighborId, entries]) => {
        const candidateIsletIds = entries.every(
          (entry) => entry.regions.length === 1 && entry.islets !== null,
        )
          ? [...new Set(entries.flatMap((entry) => entry.islets ?? []))]
          : null;
        candidateIsletIds?.forEach((islet) => activeIslets.add(islet));
        return { neighborId, candidateIsletIds };
      });
    const unlockKey = tables.string(row, 9);
    const unlockTip = tables.key(unlockKey);
    if (unlockKey && !unlockTip) throw new Error(`Unresolved starsea unlock tip ${id}`);
    const collection = "starsea.regions";
    recordProof(collection, id, "name", [tableSource(row, 4)]);
    recordProof(collection, id, "galaxyName", [tableSource(row, 1), tableSource(galaxy, 0, 1)]);
    recordProof(
      collection,
      id,
      "unlockTip",
      [tableSource(row, 9)],
      unlockTip ? undefined : "unlock_tip_not_configured",
    );
    recordProof(collection, id, "explorationIsletIds", [
      tableSource(row, 1, 3, 6),
      ...matching.map((entry) => tableSource(entry, 1, 2, 3)),
    ]);
    recordProof(collection, id, "encounters", [
      scan(roots.encounters),
      ...pool.map((entry) => tableSource(entry.row, 0, 3, 4)),
    ]);
    const stationImage = images.configured(
      { kind: "starseaRegion", id, field: "stationImage" },
      asset(row, 13),
      "illustration",
      [tableSource(row, 13)],
    );
    const readMap = (input: StarseaMaps) => {
      const { positions, sources } = regionPositions(input, id);
      proofs.push({
        entity: { collection, id },
        fieldPath: "map",
        sources,
        status: "confirmed",
        ruleId: "external.starsea.measured_positions",
        reasonCode: null,
      });
      const sprite = (field: string, reference: string, background = false) => ({
        use: images.configured(
          { kind: "starseaRegion", id, field: `map.${field}` },
          reference,
          background ? "illustration" : "icon",
          background ? [tableSource(row, 12)] : [],
          true,
          !background,
        ),
      });
      return {
        ...positions,
        background: sprite("background", mapBackground(asset(row, 12)), true),
        stationIcon: sprite("stationIcon", "UISprite/Load/MaterialStar/Icon_MaterialStar_Station"),
        gateIcon: sprite("gateIcon", "UISprite/Load/MaterialStar/Icon_MaterialStar_StarDoor"),
      };
    };
    return {
      id,
      name: localized(row, 4),
      galaxyName: localized(galaxy, 1),
      unlockTip,
      map: maps ? readMap(maps) : null,
      stationImage: { use: stationImage },
      explorationIsletIds,
      encounters: regionEncounters,
    };
  });

  const rawIslets = isletRows.map((row) => ({
    id: tables.id(row),
    name: localized(row, 1),
    sceneId: tables.uint(row, 16),
    iconStyleId: tables.uint(row, 17, 0),
    state: tables.string(row, 18),
    condition: tables.string(row, 20),
    internalLabel: tables.string(row, 21),
    field22: tables.uint(row, 22),
    displayedCreatureIds: itemIds(row, display.creatures),
    displayedSpecialtyIds: itemIds(row, display.specialties),
    illustrationPath: asset(row, display.illustration),
    disposition: activeIslets.has(tables.id(row))
      ? "linked"
      : excluded.has(tables.id(row))
        ? "test"
        : "unplaced",
    source: tableSource(
      row,
      0,
      1,
      16,
      17,
      18,
      20,
      21,
      22,
      display.creatures,
      display.specialties,
      display.illustration,
    ),
  }));
  const islets: WithImageUses<Starsea["islets"]> = rawIslets.flatMap((islet, index) => {
    const { id, name, iconStyleId, displayedCreatureIds, displayedSpecialtyIds } = islet;
    if (!activeIslets.has(id)) return [];
    const row = isletRows[index];
    const collection = "starsea.islets";
    recordProof(collection, id, "name", [tableSource(row, 1)]);
    recordProof(collection, id, "iconStyleId", [tableSource(row, 17)]);
    const scene = sceneTimes.get(islet.sceneId ?? 0);
    if (!scene) throw new Error(`星屿 ${id} 缺少场景 ${islet.sceneId} 的锁时配置`);
    recordProof(collection, id, "lockedHour", [tableSource(row, 16), ...scene.sources]);
    const requiredDistinctVisits = readVisitCondition(islet.condition);
    const levelWeights = weightFields.map((field) => tables.uint(row, field, 0));
    while (levelWeights.at(-1) === 0) levelWeights.pop();
    if (!levelWeights.length) throw new Error(`Missing starsea level weights ${id}`);
    recordProof(collection, id, "levelWeights", [tableSource(row, ...weightFields)]);
    recordProof(
      collection,
      id,
      "requiredDistinctVisits",
      [tableSource(row, 20)],
      requiredDistinctVisits === null ? "no_visit_condition" : undefined,
    );
    recordProof(
      collection,
      id,
      "displayedCreatureIds",
      [tableSource(row, display.creatures)],
      displayedCreatureIds ? undefined : "display_list_not_configured",
    );
    recordProof(
      collection,
      id,
      "displayedSpecialtyIds",
      [tableSource(row, display.specialties)],
      displayedSpecialtyIds ? undefined : "display_list_not_configured",
    );
    const use = images.configured(
      { kind: "starseaIslet", id, field: "illustration" },
      islet.illustrationPath,
      "illustration",
      [tableSource(row, display.illustration)],
    );
    return [
      {
        id,
        name,
        iconStyleId,
        lockedHour: scene.lockedHour,
        requiredDistinctVisits,
        levelWeights,
        displayedCreatureIds,
        displayedSpecialtyIds,
        illustration: { use },
      },
    ];
  });

  const styleRows = rows(roots.iconStyles);
  const iconStyles: WithImageUses<Starsea["iconStyles"]> = styleRows.map((row) => {
    const id = tables.id(row);
    recordProof("starsea.iconStyles", id, "name", [tableSource(row, 1)]);
    const use = images.configured(
      { kind: "starseaIconStyle", id, field: "icon" },
      asset(row, 2),
      "icon",
      [tableSource(row, 2)],
    );
    return { id, name: localized(row, 1), icon: { use } };
  });
  return {
    data: { regions, islets, iconStyles },
    proofs,
    diagnostics: {
      islets: rawIslets,
      regions: regionRows.map((row) => {
        const sdfPath = asset(row, 12);
        return {
          id: tables.id(row),
          sceneId: tables.uint(row, 5),
          sdfPath,
          mapPreviewCandidate: sdfPath ? mapBackground(sdfPath) : null,
          source: tableSource(row, 0, 5, 12, 13),
        };
      }),
      encounters: encounters.map(({ row, ...entry }) => ({
        ...entry,
        disposition: !neighborIds.has(entry.neighborId)
          ? "unlisted_neighbor"
          : entry.regions.length > 1 || entry.islets === null
            ? "region_only"
            : "linked",
        source: tableSource(row, 0, 1, 3, 4, 5),
      })),
      iconStyles: styleRows.map((row) => ({
        id: tables.id(row),
        prefabPath: asset(row, 3),
        variantPath: asset(row, 4),
        source: tableSource(row, 0, 2, 3, 4),
      })),
    },
  };
}

export function starseaItemIds(
  islets: Pick<Starsea["islets"][number], "displayedCreatureIds" | "displayedSpecialtyIds">[],
) {
  return islets.flatMap((islet) => [
    ...(islet.displayedCreatureIds ?? []),
    ...(islet.displayedSpecialtyIds ?? []),
  ]);
}
