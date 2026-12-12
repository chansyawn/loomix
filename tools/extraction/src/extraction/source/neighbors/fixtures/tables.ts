import { createGameplayTagIndex } from "@loomix/schema/gameplay-tags";
import { neighborAllowlist } from "../allowlist.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Catalog } from "../../../schema.ts";
import { emptyCatalog } from "../../../schema.ts";
import { profile } from "../../../../profile.ts";
import { decodeBytes } from "../../decode/obb.ts";
import { Tables } from "../../decode/tables.ts";
import type { TableIndex, TextMap } from "../../../types.ts";
import type { NeighborExtractionInput } from "../types.ts";

type Cell =
  | number
  | string
  | null
  | { text: string }
  | { float: number }
  | { byte: number }
  | { vector: number[] };
export type FixtureRows = Record<number, Cell[][]>;
const text = (value: string): Cell => ({ text: value });

export function fixtureRows(): FixtureRows {
  const npc = (id: number, name: string, type: string, scale: number): Cell[] => [
    id,
    text(name),
    null,
    `Avatar/NPC2/NPC_${id}`,
    { float: scale },
    type,
  ];
  const star = (id: number): Cell[] => [
    1,
    text("禾夏"),
    1,
    id,
    null,
    id,
    text(`星球${id}`),
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    `UISprite/Star${id}`,
  ];
  return {
    428: neighborAllowlist.map(({ id, name }) => {
      const row: Cell[] = Array(21).fill(null);
      row[0] = id;
      row[1] = text(name);
      row[16] = 9;
      row[17] = 19;
      row[20] = "female";
      return row;
    }),
    484: [[1010, 1, text("闷果儿")]],
    125: [],
    226: [],
    474: [],
    442: [],
    319: neighborAllowlist.map(({ id }) => [id, null, id]),
    324: neighborAllowlist.map(({ id, name }) => {
      const row: Cell[] = Array(28).fill(null);
      row[0] = id * 100 + 1;
      row[1] = id;
      row[2] = 1;
      row[3] = text(`${name}的小屋`);
      return row;
    }),
    390: [],
    327: [[50000], [30050], [1128]],
    334: [],
    429: [],
    487: [],
    672: [],
    44: [
      npc(1011, "多杰朗", "NpcBig", 117),
      npc(1009, "伊佐奇", "NpcSmall", 65),
      npc(1010, "云果", "NpcMedium", 95),
      npc(1005, "幻雪", "NpcMedium", 95),
      ...neighborAllowlist
        .filter((n) => ![1005, 1009, 1010, 1011].includes(n.id))
        .map((n) => npc(n.id, n.name, "NpcMedium", 95)),
      npc(1014, "图塔", "NpcMedium", 95),
      npc(1012, "巴彦", "NpcMedium", 95),
      npc(1016, "卡逻", "NpcMedium", 95),
      npc(90001, "测试NPC", "NpcMedium", 95),
    ],
    643: [star(1011), star(1009), star(1010), star(1005), star(1020), star(90001)],
    681: [
      [1010, 1, 0, 2, text("<i>原始正文\n第二段</i>"), null],
      [1010, 1, text("种子旅行"), 1, 0, "UISprite/Story.png", null, null, 200002, 100, 2],
      [1010, 2, text("下一章"), 1, text("尾声"), null, null, null, 200002, 200, 4],
    ],
    346: [
      [1, "UISprite/Like.png", text("喜爱"), 0, 0, 0],
      [2, "UISprite/Favor.png", text("好感"), 0, 0, 0],
      [4, "UISprite/Dislike.png", text("反感"), 0, 0, 0],
    ],
    439: [
      [11, 1, "喜爱", "50000;", null],
      [11, 2, "好感", "30050", "50000;"],
      [11, 4, "反感", null, "50000"],
      [1020, 1, "喜爱", "1128", null],
    ],
  };
}

function encodedTables(rows: FixtureRows): {
  bytes: Buffer;
  indexes: TableIndex[];
  textmap: TextMap;
} {
  const bytes = Buffer.alloc(100_000);
  let cursor = 4;
  let hash = 1000;
  const byHash: TextMap["byHash"] = {};
  const structural = (position: number, value: number) =>
    bytes.writeUInt32BE((value ^ profile.wordMask) >>> 0, position);
  const short = (position: number, value: number) =>
    bytes.writeUInt16BE(value ^ profile.shortMask, position);
  const scalar = (position: number, value: number, kind: "uint" | "float" | "byte") => {
    const plain = Buffer.alloc(kind === "byte" ? 1 : 4);
    if (kind === "float") plain.writeFloatLE(value);
    else if (kind === "byte") plain.writeUInt8(value);
    else plain.writeUInt32LE(value);
    decodeBytes(plain).copy(bytes, position);
  };
  const indexes: TableIndex[] = [];
  for (const [root, records] of Object.entries(rows)) {
    const vector = cursor;
    structural(cursor, records.length);
    cursor += 4 + 4 * records.length;
    indexes.push({ field: Number(root), vector, count: records.length });
    for (const [index, record] of records.entries()) {
      const vtable = cursor;
      const length = 4 + 2 * record.length;
      cursor += length;
      const row = cursor;
      cursor += 4;
      structural(vector + 4 + index * 4, row - (vector + 4 + index * 4));
      structural(row, row - vtable);
      const positions: (number | null)[] = [];
      for (const [field, cell] of record.entries()) {
        if (cell === null) {
          short(vtable + 4 + field * 2, 0);
          positions.push(null);
          continue;
        }
        short(vtable + 4 + field * 2, cursor - row);
        positions.push(cursor);
        cursor += typeof cell === "object" && "byte" in cell ? 1 : 4;
      }
      short(vtable, length);
      short(vtable + 2, cursor - row);
      for (const [field, cell] of record.entries()) {
        const position = positions[field];
        if (cell === null || position == null) continue;
        if (typeof cell === "number") scalar(position, cell, "uint");
        else if (typeof cell === "string") {
          const plain = Buffer.from(cell);
          structural(position, cursor - position);
          structural(cursor, plain.length);
          cursor += 4;
          decodeBytes(plain).copy(bytes, cursor);
          cursor += plain.length;
        } else if ("vector" in cell) {
          structural(position, cursor - position);
          structural(cursor, cell.vector.length);
          cursor += 4;
          for (const value of cell.vector) {
            structural(cursor, value);
            cursor += 4;
          }
        } else if ("float" in cell) scalar(position, cell.float, "float");
        else if ("byte" in cell) scalar(position, cell.byte, "byte");
        else {
          byHash[hash] = { nameZh: cell.text, nameEn: null, rowOffset: row, index: hash };
          scalar(position, hash++, "uint");
        }
      }
    }
  }
  return { bytes: bytes.subarray(0, cursor), indexes, textmap: { byHash } };
}

export function createFixture(rows = fixtureRows()): {
  directory: string;
  input: NeighborExtractionInput & { content: Catalog };
  cleanup: () => void;
} {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-neighbors-"));
  const { bytes, indexes, textmap } = encodedTables(rows);
  fs.writeFileSync(path.join(directory, "ed.obb"), bytes);
  fs.writeFileSync(path.join(directory, "obb-table-index.json"), JSON.stringify(indexes));
  fs.writeFileSync(path.join(directory, "textmap-zh-en.json"), JSON.stringify(textmap));
  fs.writeFileSync(
    path.join(directory, "active-config-source.json"),
    JSON.stringify({
      dataRevision: profile.dataRevision,
      files: [{ file: "ed.obb", matchesManifest: true }],
    }),
  );
  const source = { gameVersion: "fixture", dataRevision: 1, resourceRevision: 1, manifestId: "1" };
  const content = emptyCatalog(source);
  content.items.push({
    id: 1128,
    name: "小方凳",
    image: null,
    description: null,
    rarity: 0,
    encyclopediaEntry: null,
    category: "furniture",
    kind: "item",
    subcategory: null,
    attributes: { type: null, size: null, colors: null, materialTags: null },
  });
  const tables = new Tables(directory);
  return {
    directory,
    input: {
      memoEntries: [],
      tables,
      content,
      source,
      outfitAdmission: { wardrobeItemIds: new Set(), playerClothingIds: new Set() },
      tagIndex: createGameplayTagIndex([
        { id: 50000, internalName: "食物", displayName: "食物", enumName: null, parentId: null },
      ]),
    },
    cleanup: () => fs.rmSync(directory, { recursive: true, force: true }),
  };
}
