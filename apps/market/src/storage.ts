import { serverIds, type GameServer } from "@loomix/schema/game-servers";
import {
  marketCategories,
  marketInterval,
  refreshCooldown,
  emptyRefreshCooldown,
  type MarketCategory,
} from "@loomix/schema/market";
import type { RefreshLimit, RefreshQuery } from "./request.ts";
import { BatchStorage } from "./batch-storage.ts";
import type { Collection, OfferChanges } from "./snapshot.ts";

export type Run = { slot: number; until: number; id: string };
export type Dictionary = { until: number; batch: string; ids: number[] };
type Attempt = {
  key: string;
  time: number;
  automatic: boolean;
  completedAt?: number;
  empty?: boolean;
};
const refreshWindow = 60_000;
const platformLimit = 6;
const automaticLimit = 4;
type CropRetry = { batch: string; until: number; attempt: number; at: number | null };
const cropRetryDelays = [30_000, 60_000, 120_000];
const keyFor = (server: GameServer, c: MarketCategory) => server + "/" + c;

export class MarketStorage {
  readonly db: DurableObjectStorage;
  private readonly batches: BatchStorage;
  constructor(db: DurableObjectStorage) {
    this.db = db;
    this.batches = new BatchStorage(db);
  }
  backoffUntil() {
    const until = this.db.kv.get<number>("backoff");
    return until && until > Date.now() ? until : undefined;
  }
  backoff(until: number) {
    this.db.kv.put("backoff", Math.max(this.backoffUntil() ?? 0, until));
  }
  canRefresh() {
    return !this.backoffUntil();
  }
  clearServer(server: GameServer) {
    this.cancelCropRetry(server);
    for (const category of marketCategories) {
      const id = keyFor(server, category);
      this.db.kv.delete("dict/" + id);
      this.db.kv.delete("fail/" + id);
      this.db.sql.exec("DELETE FROM batches WHERE key=?", id);
    }
  }
  start(slot: number, now: number) {
    const prev = this.db.kv.get<Run>("run");
    this.expire(now);
    if (prev && (slot <= prev.slot || prev.until > now)) return;
    const run = { slot, id: crypto.randomUUID(), until: now + marketInterval - 15_000 };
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
  snapshot(server: GameServer, c: MarketCategory) {
    return this.batches.snapshot(keyFor(server, c));
  }
  async candidates(
    server: GameServer,
    c: MarketCategory,
    version: string,
    key: CryptoKey,
    itemId: number,
  ) {
    const id = keyFor(server, c);
    const snapshot = this.batches.snapshot(id);
    if (snapshot?.board.version !== version) return [];
    return this.batches.read(id, snapshot.batchId, key, itemId);
  }
  async save(active: () => boolean, server: GameServer, collection: Collection, key: CryptoKey) {
    const { snapshot } = collection;
    const { category, board } = snapshot;
    const id = keyFor(server, category);
    const deadline = Date.parse(board.endsAt);
    if (!active() || !(deadline > Date.now())) return false;
    const previous = this.batches.snapshot(id);
    if (previous && previous.board.updatedAt >= board.updatedAt) return false;
    const write = await this.batches.prepare(id, previous, snapshot, collection, key);
    if (!active() || !(deadline > Date.now())) return false;
    this.db.transactionSync(write);
    this.db.kv.delete("fail/" + id);
    if (category === "crops") {
      const retryKey = "cropRetry/" + server;
      const current = this.snapshot(server, category);
      if (!current || current.filterItemIds?.length || current.board.items.length) {
        this.db.kv.delete(retryKey);
      } else if (this.db.kv.get<CropRetry>(retryKey)?.batch !== snapshot.batchId) {
        // 同批后续的空样本不重置次数。国际服还要采集其他区服，先安排本服闹钟。
        this.db.kv.put(retryKey, {
          batch: snapshot.batchId,
          until: deadline,
          attempt: 0,
          at: Date.now() + cropRetryDelays[0],
        } satisfies CropRetry);
        await this.scheduleAlarm();
      }
    }
    return true;
  }

  cancelCropRetry(server: GameServer) {
    this.db.kv.delete("cropRetry/" + server);
  }
  dueCrops(now: number) {
    return serverIds.filter(
      (server) => (this.db.kv.get<CropRetry>("cropRetry/" + server)?.at ?? Infinity) <= now,
    );
  }

  // 在账号队列中领取一次，避免闹钟重投或常规采集已拿到作物时重复请求。
  takeCropRetry(server: GameServer, now: number) {
    const key = "cropRetry/" + server;
    const retry = this.db.kv.get<CropRetry>(key);
    if (!retry || retry.at === null || retry.at > now) return;
    if (!this.canRefresh() || this.snapshot(server, "crops")?.batchId !== retry.batch) {
      this.db.kv.delete(key);
      return;
    }
    retry.attempt++;
    const delay = cropRetryDelays[retry.attempt];
    retry.at = delay ? now + delay : null;
    this.db.kv.put(key, retry);
    return retry;
  }

  // 冷却跨重启和同批次的常规采集。同一平台每分钟最多六次，留两次给手动刷新。
  reserve(
    q: RefreshQuery,
    batch: string,
    automatic: boolean,
    now: number,
  ): Attempt | "reuse" | "automatic_limit" | RefreshLimit {
    const key = [q.server, q.category, q.itemId, batch].join("/");
    const recent = (this.db.kv.get<Attempt[]>("attempts") ?? []).filter(
      (a) => now - (a.completedAt ?? a.time) < emptyRefreshCooldown,
    );
    const last = recent.findLast((a) => a.key === key);
    if (last) {
      const cooldown = automatic && last.empty ? emptyRefreshCooldown : refreshCooldown;
      const retryAt = (last.completedAt ?? last.time) + cooldown;
      if (now < retryAt)
        return last.completedAt === undefined ? { reason: "item", retryAt } : "reuse";
    }
    // 平台按开始时间计数，单品按完成时间冷却。慢请求不能推迟其他物品释放额度。
    const minute = recent.filter((a) => now - a.time < refreshWindow);
    if (automatic && minute.filter((a) => a.automatic).length >= automaticLimit)
      return "automatic_limit";
    if (minute.length >= platformLimit)
      return { reason: "platform", retryAt: minute[0].time + refreshWindow };
    const attempt = { key, time: now, automatic };
    this.db.kv.put("attempts", [...recent, attempt]);
    return attempt;
  }

  async mergeItem(
    q: RefreshQuery,
    changes: OfferChanges,
    key: CryptoKey,
    attempt: Attempt,
    active: () => boolean,
  ) {
    const { server, category, version, itemId } = q;
    const snapshot = this.snapshot(server, category);
    if (snapshot?.board.version !== version) return false;
    const { board } = snapshot;
    const id = keyFor(server, category);
    board.checkedAt[itemId] = new Date(Date.now()).toISOString();
    const write = await this.batches.prepare(id, snapshot, snapshot, changes, key);
    const latest = this.snapshot(server, category)?.board;
    if (latest?.version !== version || !(Date.parse(latest.endsAt) > Date.now()) || !active())
      return false;
    this.db.transactionSync(() => {
      write();
      const recent = this.db.kv.get<Attempt[]>("attempts") ?? [];
      const match = recent.find((a) => a.key === attempt.key && a.time === attempt.time);
      if (match) {
        match.empty = changes.candidates.length === 0;
        match.completedAt = Date.now();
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
        "UPDATE batches SET summary=? WHERE key=?",
        JSON.stringify({ ...row, board: { ...row.board, status: "delayed" } }),
        id,
      );
    const failures = (this.db.kv.get<number>("fail/" + id) ?? 0) + 1;
    this.db.kv.put("fail/" + id, failures);
    return failures;
  }
  expire(now: number) {
    this.db.sql.exec("DELETE FROM batches WHERE deadline<=?", now);
    for (const server of serverIds) {
      const key = "cropRetry/" + server;
      const retry = this.db.kv.get<CropRetry>(key);
      if (retry && retry.until <= now) this.db.kv.delete(key);
    }
  }
  nextDeadline() {
    const deadline = this.db.sql
      .exec<{ due: number | null }>("SELECT min(deadline) AS due FROM batches")
      .toArray()[0].due;
    const next = Math.min(
      deadline ?? Infinity,
      ...serverIds.map(
        (server) => this.db.kv.get<CropRetry>("cropRetry/" + server)?.at ?? Infinity,
      ),
    );
    return Number.isFinite(next) ? next : null;
  }
  async scheduleAlarm() {
    const deadline = this.nextDeadline();
    if (deadline !== null) await this.db.setAlarm(deadline);
  }
  dictionary(server: GameServer, c: MarketCategory) {
    const cached = this.db.kv.get<Dictionary>("dict/" + keyFor(server, c));
    return cached && Date.now() < cached.until ? cached : undefined;
  }
  discardBatch(server: GameServer, c: MarketCategory, batch: string) {
    const id = keyFor(server, c);
    this.db.transactionSync(() => {
      if (this.dictionary(server, c)?.batch === batch) this.db.kv.delete("dict/" + id);
      if (this.snapshot(server, c)?.batchId === batch)
        this.db.sql.exec("DELETE FROM batches WHERE key=?", id);
    });
  }
  setDictionary(server: GameServer, c: MarketCategory, dictionary: Dictionary) {
    this.db.kv.put("dict/" + keyFor(server, c), dictionary);
  }
}
