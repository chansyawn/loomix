import { randomBytes } from "node:crypto";
import { readEnvironment } from "@loomix/resources/environment";
import { rename, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { accountSettings, type AccountEnv } from "../src/account.ts";

export const credentialsPath = fileURLToPath(new URL("../.dev.vars", import.meta.url));
export const secretNames = ["MARKET_KEY", "MARKET_CN", "MARKET_GLOBAL"] as const;
export type SecretName = (typeof secretNames)[number];
type Credentials = Partial<Pick<AccountEnv, SecretName>>;

export function readCredentials(file = credentialsPath): Credentials {
  const values = readEnvironment(file);
  if (Object.keys(values).some((name) => !secretNames.some((allowed) => allowed === name)))
    throw new Error("市集 .dev.vars 仅用于 MARKET_KEY、MARKET_CN 和 MARKET_GLOBAL");
  return values;
}

export function generateKey() {
  return randomBytes(32).toString("base64");
}

export async function saveCredentials(values: Credentials, file = credentialsPath) {
  const lines = secretNames.flatMap((name) => {
    const value = values[name];
    if (!value) return [];
    if (/['\r\n]/.test(value)) throw new Error("市集凭据不支持换行或单引号");
    return [name + "='" + value + "'"];
  });
  const tmp = file + "." + randomBytes(8).toString("hex");
  try {
    await writeFile(tmp, lines.join("\n") + "\n", { flag: "wx", mode: 0o600 });
    await rename(tmp, file);
  } finally {
    await rm(tmp, { force: true });
  }
}

export async function developmentMarket(mode: string | undefined, file = credentialsPath) {
  if (mode !== "live" && mode !== "demo")
    throw new Error("请在根目录 .env 中设置 LOOMIX_DEV_MARKET=demo 或 live");
  const credentials = readCredentials(file);
  if (mode === "demo") return { mode, secrets: [], accounts: ["cn", "global"] };
  const env = { ...credentials, MARKET_MODE: mode };
  const accounts = (
    await Promise.all([accountSettings(env, "cn"), accountSettings(env, "global")])
  ).flatMap((cfg) => (cfg ? [cfg.account] : []));
  if (!accounts.length) throw new Error("live 需要至少一个市集账号，请运行 vp run market:account");
  return { mode, secrets: secretNames.filter((name) => !!credentials[name]), accounts };
}
