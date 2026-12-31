import { z } from "zod";
import { gameServers, type GameServer } from "@loomix/schema/game-servers";
import { categoryNumber, type MarketCategory, type ShopCategories } from "@loomix/schema/market";
import { platforms, sessionHeader, updateSession, type Account, type Session } from "./session.ts";
import { regions, upstreamList } from "./snapshot.ts";

const envelope = z.object({ retcode: z.int(), data: z.unknown() });
const role = z.object({ region: z.string(), game_uid: z.string().min(1), game_biz: z.string() });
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
  constructor(
    readonly reason: Failure,
    readonly retryAt = 0,
  ) {
    super(reason);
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
  readonly account: Account;
  readonly session: Session;
  private readonly request: typeof fetch;
  private readonly active: () => boolean;
  private restored = false;
  private selected?: z.output<typeof role>;
  constructor(
    account: Account,
    session: Session,
    active: () => boolean,
    request: typeof fetch = (url, init) => fetch(url, init),
  ) {
    this.account = account;
    this.session = session;
    this.request = request;
    this.active = active;
  }

  private async call(path: string, query: Record<string, string> = {}) {
    if (!this.active()) throw new CollectionError("cancelled");
    const platform = platforms[this.account];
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
    let res: Response;
    try {
      res = await this.request(url, {
        method: login ? "POST" : "GET",
        headers,
        body: login ? JSON.stringify(args) : undefined,
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw new CollectionError("upstream");
    }
    if (!this.active()) {
      await res.body?.cancel();
      throw new CollectionError("cancelled");
    }
    updateSession(this.account, this.session, url, res.headers, Date.now());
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
    let raw: unknown;
    try {
      raw = await res.json();
    } catch {
      throw new CollectionError("format");
    }
    const result = envelope.parse(raw);
    if (result.retcode === -100)
      throw new CollectionError(login || path === rolesPath ? "login" : "session");
    if (result.retcode !== 0)
      throw new CollectionError(login || path === rolesPath ? "login" : "upstream");
    return result.data;
  }

  private async target(server: GameServer) {
    if (gameServers[server].region !== this.account) throw new CollectionError("wrong_role");
    const region = regions[server];
    const available = roles
      .parse(await this.call(rolesPath, { region }))
      .list.filter(
        (r) => r.region === region && r.game_biz === platforms[this.account].biz && !r.is_banned,
      );
    const target = available.find((r) => r.is_chosen) ?? available[0];
    if (!target) throw new CollectionError("no_role");
    return target;
  }

  private async matches(target: z.output<typeof role>) {
    const current = role.parse(await this.call(infoPath));
    return (
      current.region === target.region &&
      current.game_uid === target.game_uid &&
      current.game_biz === target.game_biz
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
