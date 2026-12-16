import { readEnvironment } from "./environment.ts";
import type { ReportProgress } from "./transfer.ts";

export const defaultBucket = "loomix-assets";

export async function configuredStore(bucket = defaultBucket, report?: ReportProgress) {
  const env = readEnvironment();
  function requiredEnv(name: string): string {
    const value = env[name];
    if (!value) throw new Error(`请在仓库根目录 .env 中填写 ${name}`);
    return value;
  }
  const accountId = requiredEnv("CLOUDFLARE_ACCOUNT_ID");
  if (!/^[a-f0-9]{32}$/.test(accountId)) throw new Error("Invalid CLOUDFLARE_ACCOUNT_ID");
  const accessKeyId = requiredEnv("R2_ASSETS_ACCESS_KEY_ID");
  const secretAccessKey = requiredEnv("R2_ASSETS_SECRET_ACCESS_KEY");
  const { createR2Store } = await import("./store.ts");
  return createR2Store(accountId, bucket, accessKeyId, secretAccessKey, report);
}
