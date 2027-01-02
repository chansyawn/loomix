import type { GameServer } from "@loomix/schema/game-servers";
import { accountSession, accountServers, assignments, uncovered } from "./account.ts";
import type {
  AccountChange,
  AccountProblem,
  AccountView,
  ChangeResult,
  Platform,
  PlatformView,
} from "./admin.ts";
import { CollectionError, failure, MarketClient } from "./client.ts";
import { decryptSession, encryptSession, type Session } from "./session.ts";
import type { MarketStorage } from "./storage.ts";
import { AccountTasks } from "./tasks.ts";

type Member = Omit<AccountView, "assigned" | "exclusive"> & { roles: string[] };
const day = 86_400_000;
const loginFailures = new Set(["session", "login"]);

function problem(error: unknown): AccountProblem {
  const { reason } = failure(error);
  if (loginFailures.has(reason)) return "login";
  if (reason === "no_role" || reason === "limited") return reason;
  return "unavailable";
}

export class AccountPool {
  readonly platform: Platform;
  private readonly key: CryptoKey;
  readonly demo: boolean;
  readonly servers: GameServer[];
  private readonly store: MarketStorage;
  private readonly queues = new Map<string, AccountTasks>();

  constructor(store: MarketStorage, platform: Platform, key: CryptoKey, demo = false) {
    this.store = store;
    this.platform = platform;
    this.key = key;
    this.demo = demo;
    this.servers = accountServers(platform);
  }

  private members(): Member[] {
    if (this.demo)
      return [
        {
          id: "demo",
          label: "演示账号",
          enabled: true,
          paused: false,
          servers: this.servers,
          verifiedAt: 0,
          roles: [],
        },
      ];
    return this.store.db.kv.get<Member[]>("accounts") ?? [];
  }
  private find(id: string) {
    return this.members().find((a) => a.id === id);
  }
  private persist(next: Member | undefined, id: string) {
    const accounts = this.members();
    const index = accounts.findIndex((a) => a.id === id);
    const previous = accounts[index];
    if (next) accounts[index < 0 ? accounts.length : index] = next;
    else if (previous) accounts.splice(index, 1);
    this.store.db.kv.put("accounts", accounts);
    // 暂停期间保留有效行情。最后一个授权来源被移除时才清理该服明细。
    if (previous?.enabled) {
      const lost = uncovered(previous.servers, accounts);
      for (const server of lost) this.store.clearServer(server);
      // 角色消失后，后续调度已无该服的授权记录。主动停用和删除无需告警。
      if (next?.enabled && lost.length)
        console.warn({ message: `market.coverage ${this.platform} lost`, servers: lost });
    }
  }
  private queue(id: string) {
    let tasks = this.queues.get(id);
    if (!tasks) {
      tasks = new AccountTasks();
      this.queues.set(id, tasks);
    }
    return tasks;
  }
  private secret(id: string) {
    return "credentials/" + this.platform + "/" + id;
  }
  private async credentials(id: string) {
    const name = this.secret(id);
    const data = this.store.db.kv.get<ArrayBuffer>(name);
    if (!data) throw new CollectionError("cancelled");
    try {
      return await decryptSession(this.key, name, data);
    } catch {
      // 密钥变更或凭据损坏时按会话失效暂停，保留原密文供恢复。
      throw new CollectionError("session");
    }
  }
  private async save(record: Member, session: Session) {
    const { id } = record;
    const name = this.secret(id);
    const data = await encryptSession(this.key, name, session);
    return this.store.db.transactionSync(() => {
      if (
        this.members().some(
          (a) => a.id !== id && a.roles.some((role) => record.roles.includes(role)),
        )
      )
        return false;
      this.persist(record, id);
      this.store.db.kv.put(name, data);
      return true;
    });
  }

  view(): PlatformView {
    const members = this.members();
    const plan = assignments(members, this.servers);
    return {
      platform: this.platform,
      demo: this.demo,
      backoffUntil: this.store.backoffUntil(),
      accounts: members.map(
        ({ id, label, enabled, paused, servers, verifiedAt, lastSuccessAt, error }) => ({
          id,
          label,
          enabled,
          paused,
          servers,
          verifiedAt,
          lastSuccessAt,
          error,
          assigned: servers.filter((s) => plan.get(s) === id),
          exclusive: enabled ? uncovered(servers, members, id) : [],
        }),
      ),
    };
  }
  supported(server: GameServer) {
    return this.members().some((a) => a.enabled && a.servers.includes(server));
  }
  plan() {
    return assignments(this.members(), this.servers);
  }
  coverage() {
    const members = this.members();
    const plan = assignments(members, this.servers);
    const supported = new Set(members.filter((a) => a.enabled).flatMap((a) => a.servers));
    return {
      supported: supported.size,
      assigned: plan.size,
      unassigned: [...supported].filter((s) => !plan.has(s)),
    };
  }
  available(server: GameServer) {
    return this.store.canRefresh() && this.plan().has(server);
  }
  configured() {
    return this.members().some((a) => a.enabled);
  }

  private markFailure(error: unknown, record?: Member, server?: GameServer) {
    const issue = problem(error);
    if (issue === "limited") this.store.backoff(failure(error).retryAt);
    // 新增或替换凭据失败时，已有授权和暂停状态均保持不变。
    if (record) {
      if (issue === "login") {
        if (!record.paused)
          console.error({ message: "market.account " + this.platform + " paused", id: record.id });
        record.paused = true;
      }
      if (issue === "no_role")
        record.servers = server ? record.servers.filter((s) => s !== server) : [];
      record.error = issue;
      this.persist(record, record.id);
    }
    return issue;
  }

  private logRequests(
    client: MarketClient,
    purpose: "roles" | "collection" | "refresh" | "retry",
    server?: GameServer,
  ) {
    if (client.requests)
      console.log({
        event: "market.requests",
        platform: this.platform,
        server,
        purpose,
        count: client.requests,
      });
  }

  private async discover(session: Session, deadline: number) {
    const client = new MarketClient(this.platform, session, () => this.store.canRefresh(), {
      deadline,
    });
    try {
      const roles: string[] = [];
      const servers: GameServer[] = [];
      for (const server of this.servers) {
        try {
          const target = await client.target(server);
          // 只保存角色摘要用于查重，防止一个登录会话被分配到两条切服队列。
          const digest = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(server + "/" + target.game_uid),
          );
          roles.push(btoa(String.fromCharCode(...new Uint8Array(digest))));
          servers.push(server);
        } catch (error) {
          if (failure(error).reason !== "no_role") throw error;
        }
      }
      if (!servers.length) throw new CollectionError("no_role");
      return { roles, servers };
    } finally {
      this.logRequests(client, "roles");
    }
  }

  private async verify(
    settings: Pick<Member, "id" | "label" | "enabled">,
    deadline: number,
    cookie?: string,
    previous?: Member,
  ): Promise<ChangeResult> {
    if (!this.store.canRefresh()) return { ok: false, error: "limited" };
    let input: Session | undefined;
    if (cookie) {
      try {
        input = accountSession(this.platform, cookie);
      } catch {
        return { ok: false, error: "invalid" };
      }
    }
    try {
      const session = input ?? (await this.credentials(settings.id));
      const { roles, servers } = await this.discover(
        session,
        Math.min(deadline, Date.now() + 30_000),
      );
      const same = previous?.roles.some((role) => roles.includes(role));
      const saved = await this.save(
        {
          ...settings,
          roles,
          servers,
          paused: false,
          verifiedAt: Date.now(),
          lastSuccessAt: same ? previous?.lastSuccessAt : undefined,
        },
        session,
      );
      return saved ? { ok: true } : { ok: false, error: "duplicate" };
    } catch (error) {
      if (previous && !cookie) previous.verifiedAt = Date.now();
      return { ok: false, error: this.markFailure(error, cookie ? undefined : previous) };
    }
  }

  async change(change: AccountChange, deadline = Infinity): Promise<ChangeResult> {
    if (this.demo) return { ok: false, error: "demo" };
    if (change.action === "add") {
      const id = this.platform + "-" + crypto.randomUUID();
      return this.verify(
        { id, label: change.data.label, enabled: true },
        deadline,
        change.data.cookie,
      );
    }
    const { id } = change;
    // 同一账号的管理操作和采集都进这条队列，防止旧会话覆盖新凭据。
    try {
      return await this.queue(id).scheduled(async (): Promise<ChangeResult> => {
        const previous = this.find(id);
        if (!previous) return { ok: false, error: "not_found" };
        if (change.action === "delete") {
          this.store.db.transactionSync(() => {
            this.persist(undefined, id);
            this.store.db.kv.delete(this.secret(id));
          });
          return { ok: true };
        }
        const data = change.action === "edit" ? change.data : {};
        const { label = previous.label, enabled = previous.enabled, cookie } = data;
        if (change.action === "verify" || cookie || (enabled && !previous.enabled))
          return this.verify({ id, label, enabled }, deadline, cookie, previous);
        this.persist({ ...previous, label, enabled }, id);
        return { ok: true };
      });
    } finally {
      if (!this.find(id)) this.queues.delete(id);
    }
  }

  async recheckRoles(deadline: number) {
    // 正常采集优先，空余时间每轮最多复查一个最久未验证的账号。
    if (this.demo || !this.store.canRefresh() || deadline - Date.now() < 30_000) return;
    const due = this.members()
      .filter((a) => a.enabled && !a.paused && Date.now() - a.verifiedAt >= day)
      .sort((a, b) => a.verifiedAt - b.verifiedAt)[0];
    if (due) await this.change({ action: "verify", id: due.id }, deadline);
  }

  // 账号失效可能让多个区服同时重新分配。旧任务取消后，交给新负责人继续。
  async route<T>(
    server: GameServer,
    work: (id: string, tasks: AccountTasks) => Promise<T>,
  ): Promise<T> {
    const tried = new Set<string>();
    let id = this.plan().get(server);
    if (!id || !this.store.canRefresh()) throw new CollectionError("cancelled");
    while (true) {
      tried.add(id);
      try {
        return await work(id, this.queue(id));
      } catch (error) {
        const { reason } = failure(error);
        if (!loginFailures.has(reason) && reason !== "no_role" && reason !== "cancelled")
          throw error;
        const next = this.plan().get(server);
        if (!next || tried.has(next) || !this.store.canRefresh()) throw error;
        console.log({
          message: "market.failover",
          server,
          platform: this.platform,
          from: id,
          to: next,
        });
        id = next;
      }
    }
  }

  current(id: string, server: GameServer) {
    return this.plan().get(server) === id && this.store.canRefresh();
  }

  async withRole(
    id: string,
    server: GameServer,
    active: () => boolean,
    deadline: number,
    purpose: "collection" | "refresh" | "retry",
    collect: (client: MarketClient) => Promise<boolean>,
  ) {
    if (!active()) throw new CollectionError("cancelled");
    try {
      const session = await this.credentials(id);
      const client = new MarketClient(this.platform, session, active, { deadline });
      try {
        await client.start(server);
        if (!active()) throw new CollectionError("cancelled");
        const success = await collect(client);
        if (active()) {
          const record = this.find(id)!;
          if (success) {
            record.lastSuccessAt = Date.now();
            delete record.error;
          } else record.error = "unavailable";
          await this.save(record, session);
        }
        return success;
      } finally {
        this.logRequests(client, purpose, server);
      }
    } catch (error) {
      if (failure(error).reason !== "cancelled")
        this.markFailure(error, active() ? this.find(id) : undefined, server);
      throw error;
    }
  }
}
