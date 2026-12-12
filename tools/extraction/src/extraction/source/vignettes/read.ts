import assert from "node:assert/strict";
import type { Vignette, Vignettes } from "@loomix/schema/vignettes";
import { vignetteObjectIds } from "@loomix/schema/vignettes";
import type { GameplayTagIndex } from "@loomix/schema/gameplay-tags";
import type { FieldEvidence, EvidenceSource } from "../../evidence/domain-schema.ts";
import type { TableRow } from "../../types.ts";
import type { Tables } from "../decode/tables.ts";
import type { imageCollector } from "../images.ts";
import { admitted, readVignetteAdmissionRows } from "./admissions.ts";
import type { readVignetteHints } from "./hints.ts";
import type { DiscoveryEvidence } from "./inputs.ts";
import {
  readEcologyCreature,
  readPlacementRules,
  readRequirements,
  targetReader,
} from "./conditions.ts";
import { vignetteHintsFile, vignetteFields, vignetteTables } from "./profile.ts";
import { profile } from "../../../profile.ts";

const { gameplay, display } = vignetteFields;
const file = "prepared/ed.obb";
const table = (row: TableRow, ...fields: number[]): EvidenceSource => ({
  kind: "table",
  file,
  table: row.root,
  rowOffset: row.rowOffset,
  fields,
});

function localized(tables: Tables, hash: number | null) {
  const entry = hash === null ? undefined : tables.textmap[hash];
  const zh = entry?.nameZh?.trim();
  const en = entry?.nameEn?.trim();
  assert.ok(entry && zh && en, `Missing vignette text ${hash}`);
  return {
    text: zh,
    en,
    source: {
      kind: "table",
      file,
      table: 1,
      rowOffset: entry.rowOffset,
      fields: [0, 1],
    } satisfies EvidenceSource,
  };
}

export function cleanVignetteHint(text: string) {
  return text.replace(/<\/?style(?:=[^>]+)?>|\{[^{}]+\}/g, "").trim();
}

function proof(
  collection: string,
  id: number,
  fieldPath: string,
  sources: EvidenceSource[],
  absent = false,
): FieldEvidence {
  return {
    entity: { collection, id },
    fieldPath,
    sources,
    status: absent ? "absent" : "confirmed",
    ruleId: "client.vignettes.configuration",
    reasonCode: absent ? "not_configured" : null,
  };
}

export function readVignettes(
  tables: Tables,
  tags: GameplayTagIndex,
  discovery: DiscoveryEvidence,
  vignetteHints: ReturnType<typeof readVignetteHints>,
  images: Pick<ReturnType<typeof imageCollector>, "configured">,
) {
  const admissionRows = readVignetteAdmissionRows(tables, discovery);
  const rules = tables.byId(vignetteTables.rules);
  const items = tables.byId(profile.roots.items);
  const creatures = new Set(tables.rows(profile.roots.creatures).map((row) => tables.id(row)));
  const neighbors = new Set(tables.rows(profile.roots.neighborsNpc).map((row) => tables.id(row)));
  const tagId = (name: string) => tags.findByName(name)?.id;
  const target = targetReader(tagId);
  const templates: (Omit<Vignette, "illustration"> & { illustration: { use: string } })[] = [];
  const candidates = new Map<number, Vignettes["fallbackItems"][number]>();
  const proofs: FieldEvidence[] = [];
  const knownIds = new Set(admissionRows.map(({ id }) => id));
  const { taskPlacementHints: hintEntries, sha256: hintHash } = vignetteHints;
  for (const [id] of hintEntries) assert.ok(knownIds.has(id), `Unknown vignette hint ${id}`);
  const observe = admissionRows.map(
    ({ id, play, shown, order, discoveryKey, decision, sources: discoverySources }) => {
      const playName = localized(tables, tables.uint(play, gameplay.name));
      const shownName = localized(tables, tables.uint(shown, display.name));
      const neighborId = tables.uint(play, gameplay.neighbor);
      const ecology = tables.string(play, gameplay.creature);
      const preview = tables.string(play, gameplay.preview);
      const reference = tables.string(shown, display.image);
      assert.ok(preview && reference, `Missing vignette preview or image ${id}`);
      const observation = {
        id,
        order,
        discoveryKey,
        decision,
        discoverySources,
        gameplayName: playName.text,
        displayName: shownName.text,
        ecology,
        preview,
        image: reference,
      };
      if (!admitted(decision)) return observation;

      const admissionSources: EvidenceSource[] = [
        table(play, gameplay.name, ...(discoveryKey === null ? [] : [gameplay.discoveryKey])),
        ...discoverySources,
      ];

      const footprint = tables.vector(play, gameplay.footprint);
      assert.ok(
        footprint?.length === 2 && footprint.every((value) => value > 0),
        `Invalid vignette footprint ${id}`,
      );
      const [width, height] = footprint;
      const stars = tables.uint(play, gameplay.stars);
      assert.ok(stars && stars <= 3, `Invalid vignette stars ${id}`);
      const siteCode = tables.uint(play, gameplay.site);
      assert.ok(siteCode === 1 || siteCode === 2 || siteCode === 4, `Unknown vignette site ${id}`);
      const site = siteCode === 1 ? "land" : siteCode === 2 ? "water-edge" : "beach";
      const ground = siteCode === 1 ? "Grass" : siteCode === 2 ? "WaterNGrass" : "Sand";
      assert.ok(
        tables.string(shown, display.ground)?.endsWith(`_${ground}_${width}x${height}.prefab`),
        `Vignette ground ${id}`,
      );
      const configured = tables.string(play, gameplay.requirements);
      const displayed = tables.string(shown, display.requirements);
      assert.ok(configured && displayed, `Missing vignette requirements ${id}`);
      const labels = localized(tables, tables.uint(shown, display.labels));
      const requirements = readRequirements(
        id,
        configured,
        displayed,
        labels.text,
        target,
        tagId("座椅"),
      );
      const ruleIds = tables.vector(shown, display.rules);
      assert.ok(ruleIds, `Missing vignette rules ${id}`);
      const ruleSources: EvidenceSource[] = [];
      const placementRules = readPlacementRules(
        ruleIds,
        tables.string(play, gameplay.objectRule),
        target,
        (ruleId) => {
          const rule = rules.get(ruleId);
          assert.ok(rule, `Missing vignette rule ${ruleId}`);
          const hash = tables.uint(rule, vignetteFields.rule.text, 0);
          ruleSources.push(table(rule, 0, vignetteFields.rule.text));
          if (!hash) return null;
          const label = localized(tables, hash);
          ruleSources.push(label.source);
          return label.text;
        },
      );
      const creatureItemId = readEcologyCreature(id, ecology);
      if (creatureItemId !== null)
        assert.ok(
          creatures.has(creatureItemId) && items.has(creatureItemId),
          `Unknown vignette creature 288.12 (${id}): ${creatureItemId}`,
        );
      if (neighborId !== null)
        assert.ok(
          neighbors.has(neighborId),
          `Unknown vignette neighbor 288.14 (${id}): ${neighborId}`,
        );
      const taskPlacementHints: Vignette["taskPlacementHints"] = [];
      const hintSources: EvidenceSource[] = [
        {
          kind: "manual",
          file: vignetteHintsFile,
          pointer: "/taskPlacementHints",
          sha256: hintHash,
        },
      ];
      for (const [hintIndex, [templateId, hash]] of hintEntries.entries()) {
        if (templateId !== id) continue;
        const entry = localized(tables, hash);
        taskPlacementHints.push(cleanVignetteHint(entry.text));
        hintSources.push(entry.source, {
          kind: "manual",
          file: vignetteHintsFile,
          pointer: `/taskPlacementHints/${hintIndex}`,
          sha256: hintHash,
        });
      }
      for (const itemId of vignetteObjectIds({ requirements, placementRules })) {
        if (candidates.has(itemId)) continue;
        const row = items.get(itemId);
        assert.ok(row, `Unknown vignette item ${itemId}`);
        const name = localized(tables, tables.uint(row, 1));
        candidates.set(itemId, { id: itemId, name: name.text });
        proofs.push(
          proof("vignettes.fallbackItems", itemId, "name", [table(row, 0, 1), name.source]),
        );
      }
      const imageSources = [table(shown, display.image)];
      const use = images.configured(
        { kind: "vignette", id, field: "illustration" },
        reference,
        "illustration",
        imageSources,
        true,
      );
      templates.push({
        id,
        name: shownName.text,
        aliases: shownName.en === shownName.text ? [] : [shownName.en],
        illustration: { use },
        stars,
        footprint: { width, height },
        site,
        requirements,
        placementRules,
        creatureItemId,
        neighborId,
        taskPlacementHints,
      });
      const sourcesByField = {
        aliases: [table(shown, display.name), shownName.source],
        name: [table(shown, display.name), shownName.source, ...admissionSources],
        stars: [table(play, gameplay.stars)],
        footprint: [table(play, gameplay.footprint), table(shown, display.ground)],
        site: [table(play, gameplay.site), table(shown, display.ground, display.rules)],
        requirements: [
          table(play, gameplay.requirements),
          table(shown, display.labels, display.requirements),
          labels.source,
        ],
        placementRules: [
          table(play, gameplay.objectRule),
          table(shown, display.rules),
          ...ruleSources,
        ],
        taskPlacementHints: hintSources,
      };
      proofs.push(
        proof(
          "vignettes.templates",
          id,
          "creatureItemId",
          [table(play, gameplay.creature)],
          creatureItemId === null,
        ),
        proof(
          "vignettes.templates",
          id,
          "neighborId",
          [table(play, gameplay.neighbor)],
          neighborId === null,
        ),
      );
      for (const [field, sources] of Object.entries(sourcesByField))
        proofs.push(proof("vignettes.templates", id, field, sources));
      return observation;
    },
  );

  return {
    templates: templates.sort((left, right) => left.id - right.id),
    candidates: [...candidates.values()].sort((left, right) => left.id - right.id),
    proofs,
    rows: observe,
  };
}
