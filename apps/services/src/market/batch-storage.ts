import {
  aggregate,
  mergeItemOffers,
  type Candidate,
  type OfferChanges,
  type Snapshot,
} from "./snapshot.ts";

// 同一物品可累计数百次采集的报价，按块保存以限制单行大小。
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

export class BatchStorage {
  private readonly sql: SqlStorage;

  constructor(db: DurableObjectStorage) {
    this.sql = db.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS batches (key TEXT PRIMARY KEY, summary TEXT NOT NULL, deadline INTEGER NOT NULL)",
    );
    this.sql.exec(
      `CREATE TABLE IF NOT EXISTS offers (
        key TEXT NOT NULL REFERENCES batches(key) ON DELETE CASCADE,
        item INTEGER NOT NULL, part INTEGER NOT NULL, data TEXT NOT NULL,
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

  read(id: string, itemId: number) {
    return this.sql
      .exec<{ data: string }>(
        `SELECT data FROM offers JOIN batches USING (key)
         WHERE key=? AND item=? AND deadline>? ORDER BY part`,
        id,
        itemId,
        Date.now(),
      )
      .toArray()
      .flatMap(({ data }) => JSON.parse(data) as Candidate[]);
  }

  // 调用方在同一同步事务内写入汇总、变动的明细和补采结果。
  write(id: string, previous: Snapshot | undefined, next: Snapshot, changes: OfferChanges) {
    const sameBatch = previous?.batchId === next.batchId;
    // 旧快照只有最近一次采集时间，同批合并时保留能确认的最早时间。
    const firstCollectedAt = sameBatch
      ? Math.min(
          previous.firstCollectedAt ?? Date.parse(previous.board.updatedAt),
          next.firstCollectedAt ?? Date.parse(next.board.updatedAt),
        )
      : next.firstCollectedAt;
    const items = new Map(sameBatch ? previous.board.items.map((item) => [item.itemId, item]) : []);
    const writes = new Map<number, Candidate[]>();
    for (const [itemId, update] of byItem(changes)) {
      const old = items.has(itemId) ? this.read(id, itemId) : [];
      const rows = mergeItemOffers(old, update);
      writes.set(itemId, rows);
      const [item] = aggregate(next.category, rows);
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
    if (!sameBatch) this.sql.exec("DELETE FROM batches WHERE key=?", id);
    this.sql.exec(
      `INSERT INTO batches VALUES(?,?,?)
       ON CONFLICT(key) DO UPDATE SET summary=excluded.summary, deadline=excluded.deadline`,
      id,
      JSON.stringify({ ...next, firstCollectedAt, board }),
      Date.parse(board.endsAt),
    );
    for (const [itemId, rows] of writes) {
      this.sql.exec("DELETE FROM offers WHERE key=? AND item=?", id, itemId);
      for (let i = 0; i < rows.length; i += rowsPerPart) {
        const data = JSON.stringify(rows.slice(i, i + rowsPerPart));
        this.sql.exec("INSERT INTO offers VALUES(?,?,?,?)", id, itemId, i / rowsPerPart, data);
      }
    }
    return board;
  }
}
