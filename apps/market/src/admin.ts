import type { GameServer } from "@loomix/schema/game-servers";
import { z } from "zod";

export const platformIds = ["cn", "global"] as const;
export type Platform = (typeof platformIds)[number];

export type AccountView = {
  id: string;
  label: string;
  enabled: boolean;
  paused: boolean;
  servers: GameServer[];
  assigned: GameServer[];
  exclusive: GameServer[];
  verifiedAt: number;
  lastSuccessAt?: number;
  error?: AccountProblem;
};

export type PlatformView = {
  platform: Platform;
  accounts: AccountView[];
  backoffUntil?: number;
  demo: boolean;
};

const label = z.string().trim().min(1).max(48);
const cookie = z.string().min(1).max(16384);
export const addAccount = z.strictObject({ platform: z.enum(platformIds), label, cookie });
export const editAccount = z
  .strictObject({
    label: label.optional(),
    cookie: cookie.optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export type AccountChange =
  | { action: "add"; data: z.infer<typeof addAccount> }
  | { action: "edit"; id: string; data: z.infer<typeof editAccount> }
  | { action: "verify"; id: string }
  | { action: "delete"; id: string };

export type AccountProblem =
  | "invalid"
  | "duplicate"
  | "not_found"
  | "no_role"
  | "login"
  | "limited"
  | "unavailable"
  | "demo";
export type ChangeResult = { ok: true } | { ok: false; error: AccountProblem };

// 仅由管理 Worker 绑定，公开网站只持有市集查询的 fetch 入口。
export interface MarketManagement {
  list(): Promise<PlatformView[]>;
  change(change: AccountChange): Promise<ChangeResult>;
}
