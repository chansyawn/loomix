import { admin, error, respond, type Env } from "./api.ts";

// 只在本地 Vite 开发服务器加载，不参与部署构建。
export default {
  fetch(request: Request, env: Env) {
    return respond(async () => {
      if (new URL(request.url).origin !== "http://localhost:3251") return error(403, "forbidden");
      return admin(request, env, null);
    }, "frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  },
};
