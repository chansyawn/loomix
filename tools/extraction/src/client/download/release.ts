import path from "node:path";
import { z } from "zod";
import { repoRoot } from "../../paths.ts";
import { digest } from "../../workflow/hashing.ts";
import { readJson } from "../../workflow/json.ts";
import { clientVersionPattern, type ClientVersion } from "../versions.ts";

export const defaultClientReleaseFile = path.join(repoRoot, "tools/extraction/client-release.json");

const publicDownloadUrl = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value);
  return !url.username && !url.password && !url.search && !url.hash;
}, "Expected a public HTTPS download URL");

const sha256 = z.hash("sha256");
export const basePackSchema = z.strictObject({
  manifest: z.strictObject({
    url: publicDownloadUrl,
    compression: z.boolean(),
    bytes: z.number().int().positive(),
    compressedBytes: z.number().int().positive(),
    sha256,
  }),
  chunks: z.strictObject({
    urlPrefix: publicDownloadUrl,
    urlSuffix: z
      .string()
      .regex(/^[\w.-]+$/)
      .optional(),
    compression: z.boolean(),
  }),
});

const channelSchema = z.strictObject({
  revision: z.number().int().positive(),
  directory: publicDownloadUrl.refine((value) => value.endsWith("/")),
  revisionSha256: sha256,
  versionsSha256: sha256,
});

export const clientReleaseSchema = z.strictObject({
  schemaVersion: z.literal(2),
  gameVersion: z.string().regex(new RegExp(`^${clientVersionPattern}$`)),
  buildId: z.string().min(1),
  manifestId: z.string().regex(/^\d{1,16}$/),
  base: z.strictObject({ game: basePackSchema, "zh-cn": basePackSchema }),
  hotUpdate: z.strictObject({
    res: channelSchema.extend({ catalogSha256: sha256 }),
    data: channelSchema.extend({ branch: z.string().regex(/^[\w.-]+$/) }),
    silence_data: channelSchema.optional(),
  }),
});

export type ClientRelease = z.infer<typeof clientReleaseSchema>;
export type BasePack = z.infer<typeof basePackSchema>;

export function readClientRelease(file = defaultClientReleaseFile): ClientRelease {
  return clientReleaseSchema.parse(readJson(file));
}

export function clientReleaseVersion(release: ClientRelease): ClientVersion {
  return {
    gameVersion: release.gameVersion,
    branch: release.hotUpdate.data.branch,
    dataRevision: release.hotUpdate.data.revision,
    resourceRevision: release.hotUpdate.res.revision,
    manifestId: release.manifestId,
  };
}

export function assertManifestHash(bytes: Buffer, sha256: string, label: string): void {
  if (digest(bytes) !== sha256) throw new Error(`SHA-256 mismatch: ${label}`);
}
