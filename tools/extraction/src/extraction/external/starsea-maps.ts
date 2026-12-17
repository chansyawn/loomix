import fs from "node:fs";
import path from "node:path";
import { HashSchema, IdSchema } from "@loomix/schema/common";
import { z } from "zod";
import { digest } from "../../workflow/hashing.ts";
import type { EvidenceSource } from "../evidence/domain-schema.ts";

export const starseaMapsFile = "external/starsea-maps.json";
const coordinate = z.number().min(0).max(1);
const marker = z.tuple([IdSchema, coordinate, coordinate]);
const input = z.strictObject({
  regions: z
    .strictObject({
      id: IdSchema,
      backgroundSha256: HashSchema,
      station: z.tuple([coordinate, coordinate]),
      islets: marker.array(),
    })
    .array(),
  connections: z.tuple([marker, marker]).array(),
});

export function parseStarseaMaps(bytes: Uint8Array) {
  const data = input.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  const ids = new Set(data.regions.map(({ id }) => id));
  if (ids.size !== data.regions.length) throw new Error("重复的星海区域");
  for (const [[first], [second]] of data.connections) {
    if (first === second || !ids.has(first) || !ids.has(second))
      throw new Error(`无效星门连接 ${first} / ${second}`);
  }
  return { ...data, sha256: digest(bytes) };
}

export type StarseaMaps = ReturnType<typeof parseStarseaMaps>;

export function readStarseaMaps(source: string) {
  return parseStarseaMaps(fs.readFileSync(path.join(source, starseaMapsFile)));
}

export function regionPositions(maps: StarseaMaps, regionId: number) {
  const index = maps.regions.findIndex(({ id }) => id === regionId);
  const region = maps.regions[index];
  if (!region) throw new Error(`缺少星海区域 ${regionId} 的点位`);
  const manual = (pointer: string): EvidenceSource => ({
    kind: "manual",
    file: starseaMapsFile,
    pointer,
    sha256: maps.sha256,
  });
  const sources = [manual(`/regions/${index}`)];
  const gates = maps.connections.flatMap(([first, second], connectionIndex) => {
    if (first[0] !== regionId && second[0] !== regionId) return [];
    sources.push(manual(`/connections/${connectionIndex}`));
    const [[, x, y], [targetRegionId]] = first[0] === regionId ? [first, second] : [second, first];
    return [{ targetRegionId, x, y }];
  });
  const [x, y] = region.station;
  const islets = region.islets.map(([id, x, y]) => ({ id, x, y }));
  return { sources, positions: { station: { x, y }, islets, gates } };
}

export function mapBackground(sdf: string | null) {
  const match = /^UISprite\/Load\/StarExplore\/Img_MaterialStarExplore_(\w+)_SDF\.png$/.exec(
    sdf ?? "",
  );
  if (!match) throw new Error(`无法从星海轮廓推导地图 ${sdf}`);
  return `UISprite/Load/StarExplore/Img_StarExplore_Map_${match[1]}.png`;
}
