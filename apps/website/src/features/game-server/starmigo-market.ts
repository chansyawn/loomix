import marketIcon from "@/assets/home/starmigo-market.webp?url";
import { m } from "@/paraglide/messages.js";
import { gameServers, type GameServer } from "./servers";

const marketLinks = {
  cn: "https://act.mihoyo.com/planet/event/e20261204market-r3pqf8/index.html?game_biz=hyg_cn&mhy_presentation_style=fullscreen&mhy_auth_required=true&mhy_hide_status_bar=true&mode=fullscreen&win_mode=fullscreen",
  global:
    "https://act.hoyoverse.com/planet/event/e20261204market-r3pqf8/index.html?game_biz=hyg_global&hyl_presentation_style=fullscreen&hyl_auth_required=true&hyl_hide_status_bar=true&mode=fullscreen&win_mode=fullscreen",
};

export function starmigoMarket(server: GameServer) {
  const { region } = gameServers[server];
  return {
    link: { href: marketLinks[region], target: "_blank", rel: "noopener noreferrer" },
    platform: region === "cn" ? m.miyoushe() : "HoYoLAB",
    icon: marketIcon,
  };
}
