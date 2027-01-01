import { decrypt, encrypt } from "./session.ts";
import {
  aggregate,
  mergeItemOffers,
  type Candidate,
  type OfferChanges,
  type Snapshot,
} from "./snapshot.ts";

// 同批次可累计数百次查询。按物品分块，单品补采无需重写整个品类的密文。
const rowsPerPart = 512;

function byItem(changes: OfferChanges) {
  const groups = new Map<number, OfferChanges>();
  function group(itemId: number) {
    let value = groups.get(itemId);
    if (!value) {
      value = { candidates: [], invalidated: [] };
      groups.set(itemId, value);
    }
    return value;
  }
  for (const row of changes.candidates) group(row.itemId).candidates.push(row);
  for (const row of changes.invalidated) group(row.itemId).invalidated.push(row);
  return groups;
}

function partName(id: string, batch: string, item: number, part: number) {
  return [id, batch, item, part].join("/");
}

export class BatchStorage {
  private readonly sql: SqlStorage;

  constructor(db: DurableObjectStorage) {
    this.sql = db.sql;
    // 旧的五分钟快照没有发布编号，不能安全地延长其有效期。账号与会话另存。
    this.sql.exec("DROP TABLE IF EXISTS snapshots");
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS batches (key TEXT PRIMARY KEY, summary TEXT NOT NULL, deadline INTEGER NOT NULL)",
    );
    this.sql.exec(
      `CREATE TABLE IF NOT EXISTS offers (
        key TEXT NOT NULL REFERENCES batches(key) ON DELETE CASCADE,
        item INTEGER NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL,
        PRIMARY KEY (key, item, part)
      ) WITHOUT ROWID`,
    );
  }

  snapshot(id: string) {
    const [row] = this.sql
      .exec<{ summary: string }>(
        "SELECT summary FROM batches WHERE key=? AND deadline>?",
        id,
        Date.now(),
      )
      .toArray();
    return row ? (JSON.parse(row.summary) as Snapshot) : undefined;
  }

  async read(id: string, batch: string, key: CryptoKey, itemId?: number) {
    const parts = this.sql
      .exec<{ item: number; part: number; data: ArrayBuffer }>(
        "SELECT item,part,data FROM offers WHERE key=?" +
          (itemId === undefined ? "" : " AND item=?") +
          " ORDER BY item,part",
        id,
        ...(itemId === undefined ? [] : [itemId]),
      )
      .toArray();
    const rows = await Promise.all(
      parts.map(({ item, part, data }) =>
        decrypt<Candidate[]>(key, partName(id, batch, item, part), data),
      ),
    );
    return rows.flat();
  }

  // 先完成异步加解密，再由调用方核对任务、版本和截止时间，在同一事务中提交。
  async prepare(
    id: string,
    previous: Snapshot | undefined,
    next: Snapshot,
    changes: OfferChanges,
    key: CryptoKey,
  ) {
    const batch = next.board.batchId!;
    const sameBatch = previous?.board.batchId === batch;
    const items = new Map(sameBatch ? previous.board.items.map((item) => [item.itemId, item]) : []);
    const writes = await Promise.all(
      [...byItem(changes)].map(async ([itemId, update]) => {
        const old = items.has(itemId) ? await this.read(id, batch, key, itemId) : [];
        const rows = mergeItemOffers(old, update);
        const parts: Promise<ArrayBuffer>[] = [];
        for (let i = 0; i < rows.length; i += rowsPerPart) {
          const name = partName(id, batch, itemId, parts.length);
          parts.push(encrypt(key, name, rows.slice(i, i + rowsPerPart)));
        }
        const [item] = aggregate(next.category, rows);
        return { itemId, item, parts: await Promise.all(parts) };
      }),
    );
    for (const { itemId, item } of writes) {
      if (item) items.set(itemId, item);
      else items.delete(itemId);
    }
    const board = {
      ...next.board,
      checkedAt: sameBatch
        ? { ...previous.board.checkedAt, ...next.board.checkedAt }
        : next.board.checkedAt,
      items: [...items.values()].sort((a, b) => a.itemId - b.itemId),
    };
    const summary = JSON.stringify({ ...next, board });
    return () => {
      if (!sameBatch) this.sql.exec("DELETE FROM batches WHERE key=?", id);
      this.sql.exec(
        `INSERT INTO batches VALUES(?,?,?)
         ON CONFLICT(key) DO UPDATE SET summary=excluded.summary, deadline=excluded.deadline`,
        id,
        summary,
        Date.parse(board.refreshEndAt!),
      );
      for (const { itemId, parts } of writes) {
        this.sql.exec("DELETE FROM offers WHERE key=? AND item=?", id, itemId);
        for (const [part, data] of parts.entries())
          this.sql.exec("INSERT INTO offers VALUES(?,?,?,?)", id, itemId, part, data);
      }
    };
  }
}
