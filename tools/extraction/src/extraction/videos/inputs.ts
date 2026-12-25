import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { HashSchema } from "@loomix/schema/common";
import { dataRoot, within } from "../../paths.ts";
import type { ClientSnapshot } from "../../client/snapshot.ts";
import { digest } from "../../workflow/hashing.ts";
import { readJson } from "../../workflow/json.ts";
import { Tables } from "../source/decode/tables.ts";
import { guideRows, guideVideoReferences } from "../source/life-guide/rows.ts";
import { decodable, videoInfo, videoTools } from "./transcode.ts";

const externalSource = z.strictObject({
  videoId: HashSchema,
  file: z.string().min(1).endsWith(".mp4"),
  sha256: HashSchema,
  source: z.string().trim().min(1),
});
export const inputsFile = "source/life-guide/videos.json";
const externalFile = (id: string) => `source/life-guide/${id}.mp4`;

export function prepareVideoInputs(snapshot: ClientSnapshot, decoded: string) {
  const externalRoot = path.join(dataRoot(), "external/life-guide");
  const list = within(externalRoot, "sources.json");
  const sources = fs.existsSync(list) ? externalSource.array().parse(readJson(list)) : [];
  const external = new Map(sources.map((source) => [source.videoId, source]));
  assert.equal(external.size, sources.length, "生活指南外部视频 ID 重复");
  const { pages } = guideRows(new Tables(path.join(decoded, "prepared")));
  const references = guideVideoReferences(pages, snapshot.files);
  const files = new Map(references.map((ref) => [ref.id, ref.path]));
  const clips = [...files.keys()].sort().map((id) => {
    const client = snapshot.resolvePath(files.get(id)!);
    const original = external.get(id);
    external.delete(id);
    const info = videoInfo(client);
    if (original) {
      const file = within(externalRoot, original.file);
      assert.equal(digest(fs.readFileSync(file)), original.sha256, `外部原片摘要不符 ${file}`);
      assert.deepEqual(videoInfo(file), info, `外部原片与客户端规格不符 ${file}`);
    }
    return { id, ...info, original: original ?? null, available: !!original || decodable(client) };
  });
  assert.equal(external.size, 0, "存在与当前版本无关的外部视频，请复核来源映射");
  const tools = videoTools();
  const bytes = Buffer.from(JSON.stringify({ tools, references, clips }, null, 2) + "\n");
  const inputs = [
    { path: inputsFile, sha256: digest(bytes) },
    ...clips.flatMap(({ id, original }) =>
      original ? [{ path: externalFile(id), sha256: original.sha256 }] : [],
    ),
  ];
  const missing = clips.filter((clip) => !clip.available);
  if (missing.length)
    console.warn(
      `生活指南有 ${missing.length}/${clips.length} 个视频无法解码，仅供本地验收。来源目录 ${externalRoot}`,
    );
  function freeze(directory: string) {
    fs.mkdirSync(path.dirname(path.join(directory, inputsFile)), { recursive: true });
    fs.writeFileSync(path.join(directory, inputsFile), bytes);
    for (const { id, original } of clips) {
      if (!original) continue;
      const output = path.join(directory, externalFile(id));
      fs.copyFileSync(within(externalRoot, original.file), output);
      assert.equal(digest(fs.readFileSync(output)), original.sha256, "外部原片在提取中变化");
    }
  }
  return {
    inputs,
    freeze,
    tools,
    clips,
    references,
    resolve(directory: string, id: string) {
      return sources.some((source) => source.videoId === id)
        ? path.join(directory, externalFile(id))
        : snapshot.resolvePath(files.get(id)!);
    },
  };
}
