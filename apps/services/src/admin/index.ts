import { createRemoteJWKSet, jwtVerify } from "jose";
import { admin, error, respond, type Env } from "./api.ts";

type AccessEnv = Env & { ADMIN_ORIGIN?: string; ACCESS_TEAM_DOMAIN?: string; ACCESS_AUD?: string };
let certificates: { issuer: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;

async function authenticate(request: Request, env: AccessEnv) {
  const { ACCESS_TEAM_DOMAIN: team, ACCESS_AUD: audience } = env;
  if (
    !env.ADMIN_ORIGIN ||
    !team ||
    !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) ||
    !audience?.trim()
  )
    return error(503, "configuration");
  if (new URL(request.url).origin !== env.ADMIN_ORIGIN) return error(403, "forbidden");
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return error(401, "unauthorized");
  const issuer = "https://" + team;
  if (certificates?.issuer !== issuer)
    certificates = { issuer, keys: createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs")) };
  try {
    const { payload } = await jwtVerify(token, certificates.keys, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub", "email"],
    });
    if (typeof payload.email === "string" && payload.email.trim()) return payload.email;
  } catch {
    // 原始异常可能包含登录凭证，不转发给浏览器或日志。
  }
  return error(401, "unauthorized");
}

export function fetchAdmin(request: Request, env: AccessEnv) {
  return respond(async () => {
    const identity = await authenticate(request, env);
    if (identity instanceof Response) return identity;
    return admin(request, env, identity);
  });
}
