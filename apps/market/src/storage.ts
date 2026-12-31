import { serverIds, type GameServer } from "@loomix/schema/game-servers";
import {
  marketCategories,
  marketInterval,
  refreshCooldown,
  emptyRefreshCooldown,
  type MarketCategory,
  type ShopCategories,
} from "@loomix/schema/market";
import type { RefreshQuery } from "./request.ts";
import {
  aggregate,
  withoutContacts,
  type Snapshot,
  type Candidate,
  type Collection,
} from "./snapshot.ts";
import { decrypt, encrypt, type Session } from "./session.ts";

export type Run = { slot: number; until: number; id: string; fingerprint: string };
type StoredSession = { fingerprint: string; data: ArrayBuffer };
export type Dictionary = { until: number; batch: string; ids: number[] };
type CategoryCache = { until: number; categories: ShopCategories };
type Attempt = { key: string; time: number; automatic: boolean; empty?: boolean };
const keyFor = (server: GameServer, c: MarketCategory) => server + "/" + c;

export class MarketStorage {
  readonly db: DurableObjectStorage;
  constructor(db: DurableObjectStorage) {
    this.db = db;
    db.sql.exec(
      "CREATE TABLE IF NOT EXISTS snapshots (key TEXT PRIMARY KEY, summary TEXT NOT NULL, contacts BLOB, deadline INTEGER NOT NULL)",
    );
  }
  matches(fingerprint: string) {
    return this.db.kv.get<string>("fingerprint") === fingerprint;
  }
  available() {
    return (
      !this.db.kv.get<boolean>("paused") && (this.db.kv.get<number>("backoff") ?? 0) <= Date.now()
    );
  }
  reset(fingerprint?: string) {
    const state = this.db.kv;
    this.db.transactionSync(() => {
      // 清理旧版显式修订号和待补查列表，避免停用账号后仍保留旧状态。
      for (const key of [
        "session",
        "paused",
        "backoff",
        "run",
        "attempts",
        "fingerprint",
        "revision",
        "lookups",
      ])
        state.delete(key);
      for (const server of serverIds) {
        state.delete("missing/" + server);
        state.delete("categories/" + server);
        for (const category of marketCategories) {
          for (const prefix of ["dict/", "fail/", "last/"])
            state.delete(prefix + keyFor(server, category));
        }
      }
      if (fingerprint) state.put("fingerprint", fingerprint);
      this.db.sql.exec("DELETE FROM snapshots");
    });
  }
  start(slot: number, fingerprint: string, now: number) {
    const prev = this.db.kv.get<Run>("run");
    if (prev && slot < prev.slot) return;
    if (!this.matches(fingerprint)) this.reset(fingerprint);
    this.expire(now);
    if (
      (prev && prev.fingerprint === fingerprint && (slot <= prev.slot || prev.until > now)) ||
      !this.available()
    )
      return;
    const run = {
      slot,
      fingerprint,
      id: crypto.randomUUID(),
      until: now + marketInterval - 15_000,
    };
    this.db.kv.put("run", run);
    return run;
  }
  active(run: Run) {
    const current = this.db.kv.get<Run>("run");
    return current?.id === run.id && Date.now() < current.until;
  }
  finish(run: Run) {
    if (this.db.kv.get<Run>("run")?.id === run.id) this.db.kv.put("run", { ...run, until: 0 });
  }
  async session(key: CryptoKey, fingerprint: string) {
    const saved = this.db.kv.get<StoredSession>("session");
    if (saved?.fingerprint === fingerprint)
      return decrypt<Session>(key, "session/" + fingerprint, saved.data);
  }
  async saveSession(key: CryptoKey, fingerprint: string, session: Session, active: () => boolean) {
    const data = await encrypt(key, "session/" + fingerprint, session);
    if (active() && this.matches(fingerprint)) this.db.kv.put("session", { fingerprint, data });
  }
  snapshot(server: GameServer, c: MarketCategory) {
    const [row] = this.db.sql
      .exec<{ summary: string }>("SELECT summary FROM snapshots WHERE key=?", keyFor(server, c))
      .toArray();
    return row ? (JSON.parse(row.summary) as Snapshot) : undefined;
  }
  async candidates(server: GameServer, c: MarketCategory, version: string, key: CryptoKey) {
    const id = keyFor(server, c);
    if (this.snapshot(server, c)?.board.version !== version) return [];
    const [row] = this.db.sql
      .exec<{ contacts: ArrayBuffer | null }>(
        "SELECT contacts FROM snapshots WHERE key=? AND deadline>?",
        id,
        Date.now(),
      )
      .toArray();
    return row?.contacts ? decrypt<Candidate[]>(key, id + "/" + version, row.contacts) : [];
  }
  async save(run: Run, server: GameServer, { snapshot, candidates }: Collection, key: CryptoKey) {
    const { category, board } = snapshot;
    const id = keyFor(server, category);
    const deadline = Date.parse(board.contactUntil!);
    const encrypted = await encrypt(key, id + "/" + board.version, candidates);
    if (!this.active(run) || !(deadline > Date.now())) return false;
    const previous = this.snapshot(server, category)?.board;
    if (previous?.asOf && previous.asOf >= board.asOf!) return false;
    this.db.sql.exec(
      "INSERT OR REPLACE INTO snapshots VALUES(?,?,?,?)",
      id,
      JSON.stringify(snapshot),
      encrypted,
      deadline,
    );
    this.db.kv.delete("fail/" + id);
    return true;
  }

  // 冷却跨重启和同批次的常规采集。账号每分钟最多六次，留两次给手动刷新。
  reserve(q: RefreshQuery, batch: string, automatic: boolean, now: number) {
    const key = [q.server, q.category, q.itemId, batch].join("/");
    const recent = (this.db.kv.get<Attempt[]>("attempts") ?? []).filter(
      (a) => now - a.time < emptyRefreshCooldown,
    );
    const last = recent.findLast((a) => a.key === key);
    if (
      last &&
      now - last.time < (automatic && last.empty ? emptyRefreshCooldown : refreshCooldown)
    )
      return last.empty === undefined ? "limited" : "reuse";
    const minute = recent.filter((a) => now - a.time < 60_000);
    if (minute.length >= 6 || (automatic && minute.filter((a) => a.automatic).length >= 4))
      return "limited";
    const attempt = { key, time: now, automatic };
    this.db.kv.put("attempts", [...recent, attempt]);
    return attempt;
  }

  async replaceItem(q: RefreshQuery, rows: Candidate[], key: CryptoKey, attempt: Attempt) {
    const { server, category, version, itemId } = q;
    const snapshot = this.snapshot(server, category);
    if (!snapshot || snapshot.board.version !== version || !snapshot.board.contactUntil)
      return false;
    const { board } = snapshot;
    const id = keyFor(server, category);
    const previous = await this.candidates(server, category, version, key);
    const candidates = previous.filter((row) => row.itemId !== itemId).concat(rows);
    const encrypted = await encrypt(key, id + "/" + version, candidates);
    const latest = this.snapshot(server, category)?.board;
    if (
      latest?.version !== version ||
      !latest.contactUntil ||
      !(Date.parse(latest.contactUntil) > Date.now()) ||
      !this.available()
    )
      return false;
    // 单品补采不延长其他报价的时效，也不重置其他物品的分页。
    board.items = aggregate(category, candidates);
    board.checkedAt[itemId] = new Date(Date.now()).toISOString();
    this.db.transactionSync(() => {
      this.db.sql.exec(
        "UPDATE snapshots SET summary=?, contacts=? WHERE key=?",
        JSON.stringify(snapshot),
        encrypted,
        id,
      );
      const recent = this.db.kv.get<Attempt[]>("attempts") ?? [];
      const match = recent.find((a) => a.key === attempt.key && a.time === attempt.time);
      if (match) {
        match.empty = rows.length === 0;
        match.time = Date.now();
        this.db.kv.put("attempts", recent);
      }
    });
    return true;
  }
  delay(server: GameServer, c: MarketCategory) {
    const id = keyFor(server, c);
    const row = this.snapshot(server, c);
    if (row)
      this.db.sql.exec(
        "UPDATE snapshots SET summary=?,contacts=NULL,deadline=0 WHERE key=?",
        JSON.stringify(withoutContacts(row, true)),
        id,
      );
    const failures = (this.db.kv.get<number>("fail/" + id) ?? 0) + 1;
    this.db.kv.put("fail/" + id, failures);
    return failures;
  }
  expire(now: number) {
    this.db.sql.exec(
      "UPDATE snapshots SET contacts=NULL WHERE contacts IS NOT NULL AND deadline<=?",
      now,
    );
  }
  dictionary(server: GameServer, c: MarketCategory) {
    const cached = this.db.kv.get<Dictionary>("dict/" + keyFor(server, c));
    return cached && Date.now() < cached.until ? cached : undefined;
  }
  clearDictionary(server: GameServer, c: MarketCategory) {
    this.db.kv.delete("dict/" + keyFor(server, c));
  }
  setDictionary(server: GameServer, c: MarketCategory, dictionary: Dictionary) {
    this.db.kv.put("dict/" + keyFor(server, c), dictionary);
  }
  categories(server: GameServer) {
    const cached = this.db.kv.get<CategoryCache>("categories/" + server);
    return cached && Date.now() < cached.until ? cached.categories : null;
  }
  setCategories(server: GameServer, categories: ShopCategories) {
    this.db.kv.put("categories/" + server, { categories, until: Date.now() + 86_400_000 });
  }
}
