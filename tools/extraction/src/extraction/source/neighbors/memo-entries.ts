import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { IdSchema } from "@loomix/schema/common";
import { profile } from "../../../profile.ts";
import { digest } from "../../../workflow/hashing.ts";
import { readJson } from "../../../workflow/json.ts";
import type { EvidenceSource } from "../../evidence/domain-schema.ts";
import type { BinDataAsset } from "../../types.ts";

export interface MemoEntry {
  npcId: number;
  targetLevel: number;
  sources: EvidenceSource[];
}
const chapterSchema = z.object({ id: IdSchema, alltaskid: IdSchema.array() });
const taskSchema = z.object({
  id: IdSchema,
  name_l10n: z.object({ textId: z.string() }),
  gettaskconditiontree: z.object({
    childList: z.object({
      isNot: z.literal(false),
      nodeList: z.array(
        z.object({
          leaf: z.object({
            isNot: z.literal(false),
            npcFavorAtLevelUp: z
              .object({ npcConfigId: IdSchema, targetLevel: IdSchema })
              .optional(),
            npcFavorLevelUnlock: z
              .object({ npcConfigId: IdSchema, targetLevel: IdSchema })
              .optional(),
          }),
        }),
      ),
    }),
  }),
});

export function readMemoEntries(source: string): MemoEntry[] {
  const manifest = readJson<BinDataAsset[]>(path.join(source, "bindata-manifest.json"));
  const load = (name: string) => {
    const matches = manifest.filter((entry) => entry.Name === name);
    assert.equal(matches.length, 1, `Expected one frozen ${name}`);
    const asset = matches[0]!;
    const bytes = fs.readFileSync(path.join(source, asset.file));
    const sha256 = digest(bytes);
    return {
      json: JSON.parse(bytes.toString()) as unknown,
      proof: (pointer: string): EvidenceSource => ({
        kind: "assetJson",
        source: asset.Source,
        pathId: asset.PathID,
        file: asset.file,
        sha256,
        pointer,
      }),
    };
  };
  const gateKey = profile.gameVersion === "1.0.0" ? "npcFavorLevelUnlock" : "npcFavorAtLevelUp";
  return profile.friendshipChapters.flatMap(({ id, npcId, asset, entries }) => {
    const chapter = load(asset);
    const members = chapterSchema.parse(chapter.json);
    assert.equal(members.id, id, `Friendship chapter ${id}`);
    return entries.map((name, index) => {
      const targetLevel = index + 4;
      const task = load(name);
      const input = taskSchema.parse(task.json);
      const position = members.alltaskid.indexOf(input.id);
      assert.ok(
        position >= 0 && members.alltaskid.lastIndexOf(input.id) === position,
        `Chapter ${id} member ${input.id}`,
      );
      assert.equal(input.name_l10n.textId, `quest_chapter_${id}_task_${input.id}_0_name`);
      const nodes = input.gettaskconditiontree.childList.nodeList;
      const gates = nodes.flatMap(({ leaf }, index) => (leaf[gateKey] ? [index] : []));
      assert.equal(gates.length, 1, `Expected one friendship gate ${npcId}:${targetLevel}`);
      const gate = gates[0]!;
      assert.deepEqual(
        nodes[gate]!.leaf[gateKey],
        { npcConfigId: npcId, targetLevel },
        `Friendship entry ${npcId} level ${targetLevel}`,
      );
      return {
        npcId,
        targetLevel,
        sources: [
          chapter.proof(`/alltaskid/${position}`),
          task.proof(`/gettaskconditiontree/childList/nodeList/${gate}/leaf/${gateKey}`),
        ],
      };
    });
  });
}
