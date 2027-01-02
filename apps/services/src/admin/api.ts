import {
  addAccount,
  editAccount,
  type AccountChange,
  type AccountProblem,
} from "../market/admin.ts";
import { changeAccount, listAccounts, type MarketEnv } from "../market/service.ts";

export type Env = MarketEnv & {
  ASSETS: { fetch(request: Request): Promise<Response> };
};

export function error(status: number, code: string) {
  return Response.json({ error: code }, { status });
}

async function payload(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" ||
    !request.body
  )
    return;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0,
    body = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32 * 1024) {
      await reader.cancel();
      return;
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    return;
  }
}

async function command(request: Request, path: string): Promise<AccountChange | undefined> {
  const method = request.method;
  if (path === "/api/market/accounts" && method === "POST") {
    const data = addAccount.safeParse(await payload(request));
    if (data.success) return { action: "add", data: data.data };
    return;
  }
  const match = /^\/api\/market\/accounts\/((?:cn|global)-[0-9a-f-]{36})(\/verify)?$/.exec(path);
  if (!match) return;
  const [, id, verify] = match;
  if (verify) return method === "POST" ? { action: "verify", id } : undefined;
  if (method === "DELETE") return { action: "delete", id };
  if (method === "PATCH") {
    const data = editAccount.safeParse(await payload(request));
    if (data.success) return { action: "edit", id, data: data.data };
  }
}

const errorStatus: Record<AccountProblem, number> = {
  invalid: 400,
  login: 400,
  no_role: 400,
  demo: 403,
  not_found: 404,
  duplicate: 409,
  limited: 429,
  unavailable: 503,
};

export async function admin(request: Request, env: Env, email: string | null) {
  const { pathname, origin } = new URL(request.url);
  if (request.method === "GET") {
    if (pathname === "/api/me") return Response.json({ email });
    if (pathname === "/api/market/accounts") return Response.json(await listAccounts(env));
    if (pathname.startsWith("/api/")) return error(404, "not_found");
    if (pathname === "/" || pathname === "/market")
      return env.ASSETS.fetch(new Request(origin + "/index.html"));
    return env.ASSETS.fetch(request);
  }
  if (
    request.headers.get("Origin") !== origin ||
    request.headers.get("Sec-Fetch-Site") === "cross-site"
  )
    return error(403, "forbidden");
  const action = await command(request, pathname);
  if (!action) return error(400, "invalid");
  const result = await changeAccount(env, action);
  return Response.json(result, { status: result.ok ? 200 : errorStatus[result.error] });
}

export async function respond(
  handler: () => Promise<Response>,
  policy = "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
) {
  let response: Response;
  try {
    response = await handler();
  } catch {
    response = error(503, "unavailable");
  }
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Security-Policy", policy);
  return new Response(response.body, { status: response.status, headers });
}
