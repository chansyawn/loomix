import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { IdSchema, SourceSchema } from "@loomix/schema/common";
import { catalogSource, profile } from "../../../profile.ts";
import { digest } from "../../../workflow/hashing.ts";
import { vignetteHintsFile } from "./profile.ts";

const manifest = z.strictObject({
  source: SourceSchema,
  taskPlacementHints: z.tuple([IdSchema, IdSchema]).array(),
});

export function parseVignetteHints(bytes: Buffer) {
  const data = manifest.parse(JSON.parse(bytes.toString("utf8")));
  assert.deepEqual(
    data.source,
    { ...catalogSource, manifestId: profile.manifestId },
    "Vignette hint source",
  );
  return { taskPlacementHints: data.taskPlacementHints, sha256: digest(bytes) };
}

export const readVignetteHints = (source: string) =>
  parseVignetteHints(fs.readFileSync(path.join(source, vignetteHintsFile)));
