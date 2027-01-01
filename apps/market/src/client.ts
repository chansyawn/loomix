import { z } from "zod";
import { gameServers, type GameServer } from "@loomix/schema/game-servers";
import { categoryNumber, type MarketCategory, type ShopCategories } from "@loomix/schema/market";
import type { Platform } from "./admin.ts";
import { platforms, sessionHeader, updateSession, type Session } from "./session.ts";
import { regions, upstreamList } from "./snapshot.ts";

const envelope = z.object({ retcode: z.int(), data: z.unknown() });
const role = z.object({ region: z.string(), game_uid: z.string().min(1), game_biz: z.string() });
const activityRole = role.extend({ game: z.string().optional() });
const roles = z.object({
  list: role
    .extend({ is_banned: z.boolean().optional(), is_chosen: z.boolean().optional() })
    .array(),
});
const options = z.object({
  items: z.object({ id: z.int().positive() }).array(),
  has_more: z.boolean(),
  offset: z.int(),
});
const category = z.object({ id: z.int().positive(), name: z.string().min(1) });
const categories = z.object({
  categories: category
    .extend({ id: z.union([z.literal(4), z.literal(5)]), children: category.array() })
    .array(),
});
export type Failure =
  | "session"
  | "login"
  | "no_role"
  | "wrong_role"
  | "limited"
  | "upstream"
  | "format"
  | "cancelled";

export class CollectionError extends Error {
  readonly reason: Failure;
  readonly retryAt: number;
  constructor(reason: Failure, retryAt = 0) {
    super(reason);
    this.reason = reason;
    this.retryAt = retryAt;
  }
}
export function failure(err: unknown) {
  return err instanceof CollectionError ? err : new CollectionError("format");
}
const prefix = "/event/hyg_wet_market/";
const accountPath = "/common/badge/v1/login/account";
const infoPath = "/common/badge/v1/login/info";
const rolesPath = "/binding/api/getUserGameRolesByCookieToken";

export class MarketClient {
  readonly platform: Platform;
  readonly session: Session;
  private readonly request: typeof fetch;
  private readonly active: () => boolean;
  private readonly deadline: number;
  private restored = false;
  private server?: GameServer;
  private selected?: z.output<typeof role>;
  constructor(
    platform: Platform,
    session: Session,
    active: () => boolean,
    options: { request?: typeof fetch; deadline?: number } = {},
  ) {
    this.platform = platform;
    this.session = session;
    this.request = options.request ?? ((url, init) => fetch(url, init));
    this.deadline = options.deadline ?? Infinity;
    this.active = active;
  }

  private async send(url: URL, init: RequestInit) {
    // 只重试幂等读取。换角提交、限流和登录失效均交给原有会话逻辑处理。
    for (let attempt = 0; ; attempt++) {
      if (!this.active()) throw new CollectionError("cancelled");
      const started = Date.now();
      const remaining = Math.min(8000, this.deadline - started);
      if (remaining <= 0) throw new CollectionError("upstream");
      const signal = AbortSignal.timeout(remaining);
      let response: Response | undefined;
      try {
        response = await this.request(url, { ...init, signal });
        if (response.ok) return { res: response, raw: (await response.json()) as unknown };
        if (![502, 503, 504].includes(response.status)) return { res: response };
      } catch (error) {
        if (error instanceof SyntaxError) throw new CollectionError("format");
        // 原始异常可能包含请求参数，只记录固定路径与错误类别。
      }
      const retry =
        attempt === 0 &&
        init.method === "GET" &&
        this.active() &&
        this.deadline - Date.now() >= 1000 &&
        !response?.headers.has("Retry-After");
      console.warn("市集请求异常", {
        server: this.server,
        path: url.pathname,
        durationMs: Date.now() - started,
        reason: signal.aborted
          ? "timeout"
          : response?.ok
            ? "body"
            : (response?.status ?? "network"),
        retry,
      });
      if (response && !response.ok && !retry) return { res: response };
      if (!response?.bodyUsed) await response?.body?.cancel();
      if (!retry) throw new CollectionError(this.active() ? "upstream" : "cancelled");
    }
  }

  private async call(path: string, query: Record<string, string> = {}) {
    const platform = platforms[this.platform];
    const host = path === rolesPath ? platform.roles : platform.api;
    const url = new URL("https://" + host + path);
    const args = { game_biz: platform.biz, ...(path !== rolesPath && { lang: "zh-cn" }), ...query };
    const login = path === accountPath;
    if (!login) url.search = new URLSearchParams(args).toString();
    const headers = new Headers({
      Accept: "application/json",
      Cookie: sessionHeader(this.session, url, Date.now()),
    });
    if (login) headers.set("Content-Type", "application/json");
    const { res, raw } = await this.send(url, {
      method: login ? "POST" : "GET",
      headers,
      body: login ? JSON.stringify(args) : undefined,
      redirect: "manual",
    });
    if (!this.active()) {
      if (!res.bodyUsed) await res.body?.cancel();
      throw new CollectionError("cancelled");
    }
    updateSession(this.platform, this.session, url, res.headers, Date.now());
    if (!res.ok) {
      await res.body?.cancel();
      if (res.status === 429) {
        const value = res.headers.get("Retry-After") ?? "";
        const at = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
        throw new CollectionError(
          "limited",
          Math.max(Date.now() + 600_000, Number.isFinite(at) ? at : 0),
        );
      }
      throw new CollectionError([401, 403].includes(res.status) ? "login" : "upstream");
    }
    const result = envelope.parse(raw);
    if (result.retcode === -100)
      throw new CollectionError(login || path === rolesPath ? "login" : "session");
    if (result.retcode !== 0)
      throw new CollectionError(login || path === rolesPath ? "login" : "upstream");
    return result.data;
  }

  async target(server: GameServer) {
    if (gameServers[server].region !== this.platform) throw new CollectionError("wrong_role");
    this.server = server;
    const region = regions[server];
    const available = roles
      .parse(await this.call(rolesPath, { region }))
      .list.filter(
        (r) => r.region === region && r.game_biz === platforms[this.platform].biz && !r.is_banned,
      );
    const target = available.find((r) => r.is_chosen) ?? available[0];
    if (!target) throw new CollectionError("no_role");
    return target;
  }

  private async matches(target: z.output<typeof role>) {
    const current = activityRole.parse(await this.call(infoPath));
    // 两端的 login/info 都可能返回空 game_biz。仅在游戏标识、区服和 UID 均匹配时接受。
    if (current.game !== undefined && current.game !== "hyg") return false;
    return (
      current.region === target.region &&
      current.game_uid === target.game_uid &&
      (current.game_biz === target.game_biz || (current.game_biz === "" && current.game === "hyg"))
    );
  }

  private async select(target: z.output<typeof role>) {
    await this.call(accountPath, { region: target.region, uid: target.game_uid });
    if (!(await this.matches(target))) throw new CollectionError("wrong_role");
    this.selected = target;
  }

  async start(server: GameServer) {
    const target = await this.target(server);
    this.restored = false;
    const previous = this.selected;
    this.selected = undefined;
    if (!previous || previous.region === target.region) {
      try {
        if (await this.matches(target)) {
          this.selected = target;
          return;
        }
      } catch (err) {
        if (failure(err).reason !== "session") throw err;
        this.restored = true;
      }
    }
    await this.select(target);
  }

  private async read(server: GameServer, path: string, params?: Record<string, string>) {
    const selected = this.selected;
    if (!selected || selected.region !== regions[server]) throw new CollectionError("wrong_role");
    try {
      return await this.call(prefix + path, params);
    } catch (err) {
      if (failure(err).reason !== "session" || this.restored) throw err;
      this.restored = true;
      await this.select(selected);
      return this.call(prefix + path, params);
    }
  }

  async list(server: GameServer, kind: MarketCategory, id = 0) {
    const filter_item_id = String(id);
    const data =
      kind === "crops"
        ? await this.read(server, "market/list", { type: "Crop", filter_item_id })
        : await this.read(server, "goods/list", {
            category_l1: String(categoryNumber[kind]),
            category_l2: "0",
            filter_item_id,
          });
    const list = upstreamList.parse(data);
    if (id && list.entries.some((e) => !e.stale_period && e.item.item_id !== id))
      throw new CollectionError("format");
    return list;
  }
  async options(server: GameServer, kind: MarketCategory, value = "") {
    const parsed = options.parse(
      await this.read(server, "market/filter_options", {
        dict_type: kind === "crops" ? "crop" : kind,
        value,
        offset: "0",
        limit: "100",
      }),
    );
    // 截断的作物字典不能代表当期完整集合。商店只需要确认命中的商品 ID。
    if (parsed.has_more && kind === "crops") return null;
    return [...new Set(parsed.items.map((row) => row.id))];
  }
  async categories(server: GameServer): Promise<ShopCategories> {
    return categories.parse(await this.read(server, "goods/categories")).categories;
  }
}
