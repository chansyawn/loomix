// 气象钟按固定 UTC 偏移列出各区服，欧洲和美洲也不随设备的夏令时变化。
export const gameServers = {
  cn: { region: "cn", utcOffset: 8 },
  asia: { region: "global", utcOffset: 8 },
  "tw-hk-mo": { region: "global", utcOffset: 8 },
  europe: { region: "global", utcOffset: 1 },
  america: { region: "global", utcOffset: -5 },
} as const;

export type GameServer = keyof typeof gameServers;
export const serverIds = Object.keys(gameServers) as GameServer[];

export function serverOffset(server: GameServer) {
  const { utcOffset } = gameServers[server];
  return `${utcOffset < 0 ? "-" : "+"}${String(Math.abs(utcOffset)).padStart(2, "0")}:00`;
}
