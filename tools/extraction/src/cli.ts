import path from "node:path";
import { parseArgs, type ParseArgsOptionDescriptor } from "node:util";
import { errorDetails } from "./workflow/errors.ts";
import { assertIdentity, repoRoot } from "./paths.ts";
import { importClient } from "./client/snapshot.ts";
import { clientLayout } from "./client/versions.ts";
import { downloadClient } from "./client/download/download.ts";
import { checkClientRelease } from "./client/download/check.ts";
import { readClientRelease } from "./client/download/release.ts";
import { resolveClientRelease } from "./client/download/resolve.ts";
import { atomicJson, readManifest, resolveStage, type StageLocation } from "./workflow/manifest.ts";
import { defaultExportJobs, validateJobs } from "./workflow/concurrency.ts";

const usage = `客户端提取
  client check
  client resolve --output PATH
  client download [--lock PATH] [--jobs 1-32]
  client import --source PATH
  init [--snapshot ID]
  extract --environment ID|NAME [--jobs 1-32]
  messages --extraction ID|NAME [--write]
  datasets --extraction ID|NAME --output PATH
  package --extraction ID|NAME
  refresh [--snapshot ID] [--jobs 1-32] [--install]
  verify --resource-package ID|NAME [--jobs 1-32]
  install-resources --resource-package ID|NAME

ID 为完整 SHA-256，NAME 为准确的产物目录名。
LOOMIX_DATA_ROOT 必须指向共享数据目录。refresh --install 与 install-resources 将已验证的资源包安装到当前工作区的 resources/website/。`;

const commands = {
  client: null,
  "client check": null,
  "client resolve": null,
  "client download": "lock",
  "client import": "source",
  init: "snapshot",
  extract: "environment",
  messages: "extraction",
  datasets: "extraction",
  package: "extraction",
  refresh: "snapshot",
  verify: "resource-package",
  "install-resources": "resource-package",
} as const;

function isCommand(command: string): command is keyof typeof commands {
  return Object.hasOwn(commands, command);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let command = args[0]?.startsWith("-") ? undefined : args.shift();
  if (args[0] === "--") args.shift();
  if (command === "client" && args[0] && !args[0].startsWith("-"))
    command = `client ${args.shift()}`;
  if (command !== undefined && !isCommand(command))
    throw new Error(`Unknown command: ${command}; use --help`);
  const option = command === undefined ? null : commands[command];
  const options: Record<string, ParseArgsOptionDescriptor> = {
    help: { type: "boolean", short: "h" },
  };
  if (option) options[option] = { type: "string" };
  const exportsAssets = command === "extract" || command === "refresh" || command === "verify";
  if (exportsAssets || command === "client download") options.jobs = { type: "string" };
  if (command === "refresh") options.install = { type: "boolean" };
  if (command === "messages") options.write = { type: "boolean" };
  if (command === "datasets" || command === "client resolve") options.output = { type: "string" };
  const { values, tokens } = parseArgs({
    args,
    tokens: true,
    options,
  });
  const seen = new Set<string>();
  let argument: string | undefined;
  for (const token of tokens) {
    if (token.kind !== "option") throw new Error(`Unexpected argument: ${args[token.index]}`);
    if (seen.has(token.name)) throw new Error(`Repeated option: --${token.name}`);
    seen.add(token.name);
    if (token.name === option) argument = token.value;
  }
  if (values.help) {
    console.log(usage);
    return;
  }
  const pathOption = option === "source" || option === "lock";
  if (pathOption && argument === "") throw new Error(`Empty --${option} path`);
  if (option && option !== "snapshot" && option !== "lock" && argument === undefined)
    throw new Error(`Missing --${option} ${pathOption ? "path" : "ID"}; use --help`);
  if (argument !== undefined && option === "snapshot") assertIdentity(argument, option);
  const jobs = exportsAssets ? validateJobs(Number(values.jobs ?? defaultExportJobs)) : undefined;

  switch (command) {
    case "client check":
      console.log(JSON.stringify(checkClientRelease()));
      break;
    case "client resolve": {
      const output = outputPath(values.output);
      atomicJson(output, await resolveClientRelease());
      console.log(`client-release: ${output}`);
      break;
    }
    case "client download":
    case "client import": {
      const snapshot =
        command === "client download"
          ? await downloadClient(
              readClientRelease(argument && path.resolve(repoRoot, argument)),
              Number(values.jobs ?? 6),
            )
          : await importClient(path.resolve(repoRoot, requireArgument(argument)), clientLayout);
      console.log(
        `client-snapshot-id: ${snapshot.id}\nclient-snapshot-directory: ${snapshot.directory}`,
      );
      break;
    }
    case "init": {
      const { init } = await import("./environment/build.ts");
      printStage("environment", await init(argument));
      break;
    }
    case "extract": {
      const { extract } = await import("./extraction/build.ts");
      printStage("extraction", await extract(requireArgument(argument), jobs));
      break;
    }
    case "messages": {
      const { syncClientMessages } = await import("./resource-package/localization/messages.ts");
      const { directory, id } = resolveStage("extraction", requireArgument(argument));
      await readManifest(directory, "extraction", id);
      syncClientMessages(directory, Boolean(values.write));
      break;
    }
    case "datasets": {
      const output = outputPath(values.output);
      const { exportDatasets } = await import("./dataset-export.ts");
      await exportDatasets(requireArgument(argument), output);
      console.log(`dataset-directory: ${output}`);
      break;
    }
    case "package": {
      const { buildResourcePackage } = await import("./resource-package/build.ts");
      printStage("resource-package", await buildResourcePackage(requireArgument(argument)));
      break;
    }
    case "refresh": {
      const [{ init }, { extract }, { buildResourcePackage, buildAndInstallResourcePackage }] =
        await Promise.all([
          import("./environment/build.ts"),
          import("./extraction/build.ts"),
          import("./resource-package/build.ts"),
        ]);
      const environment = await init(argument);
      const extraction = await extract(environment, jobs);
      const resourcePackage = values.install
        ? await buildAndInstallResourcePackage(extraction)
        : await buildResourcePackage(extraction);
      printStage("environment", environment);
      printStage("extraction", extraction);
      printStage("resource-package", resourcePackage);
      if (values.install) printStage("installed-resource-package", resourcePackage);
      break;
    }
    case "verify": {
      const { verifyResourcePackage } = await import("./verify.ts");
      const resourcePackage = resolveStage("resource-package", requireArgument(argument));
      await verifyResourcePackage(resourcePackage, { reexportClientSources: true, jobs });
      printStage("verified-resource-package", resourcePackage);
      break;
    }
    case "install-resources": {
      const { installLocalResources } = await import("./resource-package/install.ts");
      printStage(
        "installed-resource-package",
        await installLocalResources(requireArgument(argument)),
      );
      break;
    }
    default:
      throw new Error("Missing command; use --help");
  }
}

function printStage(label: string, { id, directory }: StageLocation): void {
  console.log(`${label}-id: ${id}\n${label}-directory: ${directory}`);
}

function requireArgument(value: unknown): string {
  if (typeof value !== "string") throw new Error("Missing command argument; use --help");
  return value;
}

function outputPath(value: unknown): string {
  if (typeof value !== "string") throw new Error("Missing --output path; use --help");
  if (!value) throw new Error("Empty --output path");
  return path.resolve(repoRoot, value);
}

main().catch((error: Error) => {
  console.error(errorDetails(error));
  process.exitCode = 1;
});
