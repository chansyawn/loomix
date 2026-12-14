import { execFileSync } from "node:child_process";
import { copyFile, lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { verifyBuiltResource } from "./built-resource.ts";
import { previewRequest } from "./preview-lifecycle.ts";
import { parseResourceAddressConfig } from "./resource-address-config.ts";
import { websiteRoot } from "./resource-config.ts";
import { retryPreview, verifyPreview } from "./verify-preview.ts";

const sha = z.string().regex(/^[0-9a-f]{40}$/);
const id = z.string().regex(/^[1-9]\d*$/);
const identity = z.object({
  pr: id,
  pr_head_sha: sha,
  build_sha: sha,
  run_id: id,
  run_attempt: id,
});

export function verifyPreviewIdentity(
  build: z.infer<typeof identity>,
  run: unknown,
  pull: unknown,
  repository: string,
) {
  const repo = z.object({ full_name: z.literal(repository) });
  const upstream = z
    .object({
      id: z.literal(Number(build.run_id)),
      run_attempt: z.literal(Number(build.run_attempt)),
      event: z.literal("pull_request"),
      path: z.literal(".github/workflows/preview-website.yml"),
      conclusion: z.literal("success"),
      repository: repo,
      head_repository: repo,
      head_sha: z.literal(build.pr_head_sha),
      head_branch: z.string().min(1),
    })
    .parse(run);
  z.object({
    number: z.literal(Number(build.pr)),
    state: z.literal("open"),
    base: z.object({ repo, ref: z.literal("master") }),
    head: z.object({
      repo,
      ref: z.literal(upstream.head_branch),
      sha: z.literal(build.pr_head_sha),
    }),
    merge_commit_sha: z.literal(build.build_sha),
  }).parse(pull);
}

function checkCurrentBuild(build: z.infer<typeof identity>) {
  const repository = z.string().min(1).parse(process.env.GITHUB_REPOSITORY);
  function api(endpoint: string): unknown {
    return JSON.parse(
      execFileSync("gh", ["api", `repos/${repository}/${endpoint}`], {
        encoding: "utf8",
      }),
    );
  }
  verifyPreviewIdentity(
    build,
    api(`actions/runs/${build.run_id}`),
    api(`pulls/${build.pr}`),
    repository,
  );
  const file = z
    .object({ type: z.literal("file"), encoding: z.literal("base64"), content: z.string() })
    .parse(api(`contents/apps/website/resource-address.json?ref=${build.build_sha}`));
  const binding = parseResourceAddressConfig(
    JSON.parse(Buffer.from(file.content, "base64").toString("utf8")),
  );
  if (new URL(binding.resourceBaseUrl).origin !== "https://assets.loomix.fun")
    throw new Error("预览资源必须来自本站资源域名");
  return binding;
}

export async function stagePreview(source: string, target: string) {
  await mkdir(target);
  for (const directory of ["client", "server", "source-maps"]) {
    const root = path.join(source, directory);
    if (!(await lstat(root)).isDirectory()) throw new Error("预览产物目录不能是符号链接");
    const entries = await readdir(root, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      const input = path.join(entry.parentPath, entry.name);
      const relative = path.relative(root, input);
      if (entry.isDirectory()) continue;
      if (!entry.isFile()) throw new Error("预览产物只能包含普通文件");
      if (directory === "server" && (relative === "wrangler.json" || relative.endsWith(".map")))
        continue;
      if (directory === "client" && relative === ".assetsignore") continue;
      if (
        relative.split(path.sep).some((part) => part.startsWith(".") || part === "node_modules") ||
        (directory === "client" && relative.endsWith(".map")) ||
        (directory === "server" && !/^(index\.js|assets\/[\w.-]+\.(js|css))$/.test(relative)) ||
        (directory === "source-maps" && !/^assets\/[\w.-]+\.(js|js\.map|css\.map)$/.test(relative))
      )
        throw new Error("预览产物包含不支持的文件");
      const output = path.join(target, directory, relative);
      await mkdir(path.dirname(output), { recursive: true });
      await copyFile(input, output);
    }
  }
  const config: unknown = JSON.parse(
    await readFile(path.join(websiteRoot, "wrangler.json"), "utf8"),
  );
  await writeFile(
    path.join(target, "server/wrangler.json"),
    JSON.stringify({
      ...z.looseObject({ name: z.literal("loomix-website") }).parse(config),
      main: "index.js",
      assets: { directory: "../client" },
      no_bundle: true,
      rules: [{ type: "ESModule", globs: ["**/*.js", "**/*.mjs"] }],
    }),
  );
}

if (import.meta.main) {
  const temp = z.string().min(1).parse(process.env.RUNNER_TEMP);
  const source = path.join(temp, "candidate");
  const target = path.join(temp, "verified");
  const build = identity.parse(
    JSON.parse(await readFile(path.join(source, "preview-build.json"), "utf8")),
  );
  if (
    build.run_id !== process.env.UPSTREAM_ID ||
    build.run_attempt !== process.env.UPSTREAM_ATTEMPT ||
    build.pr_head_sha !== process.env.UPSTREAM_HEAD
  )
    throw new Error("预览产物与触发事件不符");
  const expected = checkCurrentBuild(build);
  const mode = z.enum(["prepare", "publish"]).parse(process.argv[2]);
  if (mode === "prepare") await stagePreview(source, target);
  const binding = await verifyBuiltResource(
    fetch,
    pathToFileURL(path.join(target, "client/resource-binding.json")),
    expected,
    true,
  );
  const name = `check-${build.run_id}-${build.run_attempt}`;
  const config = path.join(target, "server/wrangler.json");
  const wrangler = path.join(websiteRoot, "node_modules/wrangler/bin/wrangler.js");
  if (mode === "prepare") {
    execFileSync(process.execPath, [wrangler, "deploy", "--dry-run", "--config", config], {
      stdio: "inherit",
    });
    await writeFile(z.string().parse(process.env.GITHUB_OUTPUT), `release=${build.build_sha}\n`, {
      flag: "a",
    });
  } else {
    try {
      execFileSync(
        process.execPath,
        [wrangler, "preview", "--config", config, "--name", name, "--ignore-base-config"],
        { stdio: "inherit" },
      );
      const url = `https://${name}.preview.loomix.fun`;
      const preview = z
        .object({ urls: z.array(z.string()) })
        .parse(await previewRequest(name, "GET"));
      if (!preview.urls.some((value) => value === url || value === `${url}/`))
        throw new Error("临时预览地址不符");
      await retryPreview(() => verifyPreview(url, binding));
      checkCurrentBuild(build);
    } finally {
      await previewRequest(name, "DELETE");
    }
  }
}
