import { createR2Store } from "@loomix/resources/store";
import { z } from "zod";
import { previewWebBuild } from "./web-build.ts";
import { uploadWebAssets } from "./web-assets.ts";

const build = previewWebBuild({
  sha: process.env.BUILD_SHA ?? "",
  run: process.env.BUILD_RUN ?? "",
  attempt: process.env.BUILD_ATTEMPT ?? "",
  pr: process.env.PR_NUMBER ?? "",
});
const account = z
  .string()
  .regex(/^[a-f0-9]{32}$/)
  .parse(process.env.CLOUDFLARE_ACCOUNT_ID);
const bucket = "loomix-assets";
const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${account}/r2/temp-access-credentials`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${z.string().min(1).parse(process.env.R2_PARENT_API_TOKEN)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      bucket,
      parentAccessKeyId: z.string().min(1).parse(process.env.R2_PARENT_ACCESS_KEY_ID),
      permission: "object-read-write",
      prefixes: [build.prefix],
      ttlSeconds: 1800,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  },
);
if (!response.ok) throw new Error(`R2 temporary credentials API returned ${response.status}`);
const { result } = z
  .object({
    success: z.literal(true),
    result: z.object({
      accessKeyId: z.string().min(1),
      secretAccessKey: z.string().min(1),
      sessionToken: z.string().min(1),
    }),
  })
  .parse(await response.json());
const store = createR2Store(
  account,
  bucket,
  result.accessKeyId,
  result.secretAccessKey,
  result.sessionToken,
);
await uploadWebAssets(
  "dist/client/assets",
  build,
  store,
  `https://pr-${process.env.PR_NUMBER}.preview.loomix.fun`,
);
