import { z } from "zod";

const positive = z.string().regex(/^[1-9]\d*$/);
const identity = z.object({
  sha: z.string().regex(/^[a-f0-9]{40}$/),
  run: positive,
  attempt: positive,
  pr: positive,
});

export function previewWebBuild(input: z.input<typeof identity>) {
  const build = identity.parse(input);
  const prefix = `web/preview/pr-${build.pr}/${build.sha}-${build.run}-${build.attempt}/`;
  return { prefix, base: `https://assets.loomix.fun/${prefix}` };
}

export function previewAssetBase(env: NodeJS.ProcessEnv) {
  if (env.R2_WEB_PREVIEW !== "true") return "/";
  return previewWebBuild({
    sha: env.GITHUB_SHA ?? "",
    pr: env.PR_NUMBER ?? "",
    run: env.GITHUB_RUN_ID ?? "",
    attempt: env.GITHUB_RUN_ATTEMPT ?? "",
  }).base;
}
