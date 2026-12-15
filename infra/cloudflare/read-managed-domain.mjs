const [, , account, bucket] = process.argv;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !bucket || !token) {
  throw new Error("读取托管域名需要账户、桶名和 CLOUDFLARE_API_TOKEN");
}

const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/r2/buckets/${encodeURIComponent(bucket)}/domains/managed`,
  {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  },
);
if (!response.ok) {
  throw new Error(`读取托管域名失败，HTTP ${response.status}`);
}
const { success, result } = await response.json();
if (!success || typeof result?.enabled !== "boolean") {
  throw new Error("托管域名响应缺少有效的公开访问状态");
}
process.stdout.write(JSON.stringify({ enabled: String(result.enabled) }));
