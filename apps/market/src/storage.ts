import { serverIds, type GameServer } from "@loomix/schema/game-servers";
import {
  marketCategories,
  marketInterval,
  type MarketCategory,
  type ShopCategories,
} from "@loomix/schema/market";
import { addLookup, type Lookup } from "./serve.ts";
import type { LookupQuery } from "./request.ts";
import { withoutContacts, type Snapshot, type Candidate, type Collection } from "./snapshot.ts";
import { decrypt, encrypt, type Session } from "./session.ts";

type Run = { slot: number; until: number; id: string; revision: string };
type StoredSession = { revision: string; data: ArrayBuffer };
export type Dictionary = { batch: string; until: number; ids: number[] };
type CategoryCache = { until: number; categories: ShopCategories };
const keyFor = (server: GameServer, c: MarketCategory) => server + "/" + c;

export class MarketStorage {
  readonly db: DurableObjectStorage;
  constructor(db: DurableObjectStorage) {
    this.db = db;
    db.sql.exec(
      "CREATE TABLE IF NOT EXISTS snapshots (key TEXT PRIMARY KEY, summary TEXT NOT NULL, contacts BLOB, deadline INTEGER NOT NULL)",
    );
  }
  start(slot: number, revision: string, now: number) {
    const state = this.db.kv;
    const prev = state.get<Run>("run");
    if (prev && slot < prev.slot) return;
    if (state.get<string>("revision") !== revision) {
      this.db.transactionSync(() => {
        for (const key of ["session", "paused", "backoff", "run", "lookups"]) state.delete(key);
        for (const server of serverIds) {
          state.delete("missing/" + server);
          state.delete("categories/" + server);
          for (const category of marketCategories) {
            for (const prefix of ["dict/", "last/", "fail/"])
              state.delete(prefix + keyFor(server, category));
          }
        }
        state.put("revision", revision);
        this.db.sql.exec("DELETE FROM snapshots");
      });
    }
    this.expire(now);
    if (
      (prev && prev.revision === revision && (slot <= prev.slot || prev.until > now)) ||
      state.get<boolean>("paused") ||
      (state.get<number>("backoff") ?? 0) > now
    )
      return;
    const run = { slot, revision, id: crypto.randomUUID(), until: now + marketInterval - 15_000 };
    state.put("run", run);
    return run;
  }
  active(run: Run) {
    const current = this.db.kv.get<Run>("run");
    return (
      current?.id === run.id && current.revision === run.revision && Date.now() < current.until
    );
  }
  finish(run: Run) {
    if (this.db.kv.get<Run>("run")?.id === run.id) this.db.kv.put("run", { ...run, until: 0 });
  }
  async session(key: CryptoKey, revision: string) {
    const saved = this.db.kv.get<StoredSession>("session");
    if (saved?.revision === revision)
      return decrypt<Session>(key, "session/" + revision, saved.data);
  }
  async saveSession(run: Run, key: CryptoKey, revision: string, session: Session) {
    const data = await encrypt(key, "session/" + revision, session);
    if (this.active(run)) this.db.kv.put("session", { revision, data });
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
    const deadline = board.contactUntil ? Date.parse(board.contactUntil) : 0;
    const encrypted = deadline ? await encrypt(key, id + "/" + board.version, candidates) : null;
    if (!this.active(run) || !board.validUntil || Date.parse(board.validUntil) <= Date.now())
      return false;
    const previous = this.snapshot(server, category)?.board;
    if (previous?.asOf && previous.asOf >= board.asOf!) return false;
    this.db.sql.exec(
      "INSERT OR REPLACE INTO snapshots VALUES(?,?,?,?)",
      id,
      JSON.stringify(snapshot),
      encrypted,
      deadline,
    );
    if (previous?.batchId !== board.batchId) {
      this.db.kv.put(
        "lookups",
        this.pending().filter(
          (q) => q.server !== server || q.category !== category || q.batch === board.batchId,
        ),
      );
    }
    this.db.kv.put("last/" + id, Date.now());
    this.db.kv.delete("fail/" + id);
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
    this.db.kv.put("lookups", this.pending(now));
  }
  dictionary(server: GameServer, category: MarketCategory) {
    const cached = this.db.kv.get<Dictionary>("dict/" + keyFor(server, category));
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
  pending(now = Date.now()) {
    return (this.db.kv.get<Lookup[]>("lookups") ?? []).filter((q) =>
      q.done ? q.done + marketInterval > now : q.expires > now,
    );
  }
  enqueue(q: LookupQuery, batch: string, expires: number) {
    const queue = this.pending();
    const result = addLookup(queue, q, batch, expires);
    if (result.ok) this.db.kv.put("lookups", queue);
    return result;
  }
  complete(request: Lookup) {
    const queue = this.pending();
    const match = queue.find(
      (q) =>
        q.server === request.server &&
        q.category === request.category &&
        q.batch === request.batch &&
        q.itemId === request.itemId,
    );
    if (match) match.done = Date.now();
    this.db.kv.put("lookups", queue);
  }
}
