import type { AccountView } from "../src/market/admin.ts";

export const platformNames = { cn: "国服", global: "国际服" };
const serverNames = {
  cn: "国服",
  asia: "亚服",
  "tw-hk-mo": "港澳台服",
  europe: "欧服",
  america: "美服",
};
export const servers = (ids: AccountView["servers"]) => ids.map((id) => serverNames[id]).join("、");
