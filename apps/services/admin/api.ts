import type { AccountChange, AccountProblem, PlatformView } from "../src/market/admin.ts";

const endpoint = "/api/market/accounts";

const messages = {
  invalid: "请检查账号备注和 Cookie 格式。",
  login: "登录已失效，请重新登录官方市集后更换 Cookie。",
  no_role: "没有找到可用角色，请检查账号和所属平台。",
  duplicate: "这个账号已在列表中，请编辑已有账号。",
  not_found: "账号已被移除，请刷新列表。",
  limited: "平台限流中，请稍后再试。",
  unavailable: "暂时无法连接市集，请稍后再试。",
  demo: "演示模式下不能修改账号。",
  unauthorized: "登录已过期，请重新加载页面。",
  forbidden: "无法访问管理后台，请检查登录权限。",
  configuration: "后台尚未配置 Cloudflare Access。",
} satisfies Record<AccountProblem | "unauthorized" | "forbidden" | "configuration", string>;

export function message(error: unknown) {
  if (typeof error === "string" && Object.hasOwn(messages, error))
    return messages[error as keyof typeof messages];
  return messages.unavailable;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, redirect: "manual", cache: "no-store" });
  if (response.type === "opaqueredirect") throw "unauthorized";
  const result = await response.json();
  if (!response.ok) throw result?.error;
  return result;
}

export async function load(signal: AbortSignal) {
  const [user, platforms] = await Promise.all([
    request<{ email: string | null }>("/api/me", { signal }),
    request<PlatformView[]>(endpoint, { signal }),
  ]);
  return { ...user, platforms };
}

export function changeAccount(change: AccountChange) {
  const url = change.action === "add" ? endpoint : endpoint + "/" + change.id;
  if (change.action === "delete") return request(url, { method: "DELETE" });
  if (change.action === "verify") return request(url + "/verify", { method: "POST" });
  return request(url, {
    method: change.action === "add" ? "POST" : "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change.data),
  });
}
