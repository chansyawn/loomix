import { ChevronDownIcon, GlobeIcon } from "lucide-react";
import { SidebarToolMenu } from "@/features/site-shell/sidebar-tool-menu";
import { m } from "@/paraglide/messages.js";
import { Button } from "@/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/ui/components/dropdown-menu";
import { gameServers, serverIds, type GameServer } from "./servers";
import { gameServerPreference, useGameServer } from "./use-game-server";

const serverNames = {
  cn: m.server_heart_of_luca,
  asia: m.server_asia,
  "tw-hk-mo": m.server_tw_hk_mo,
  europe: m.server_europe,
  america: m.server_america,
};

function regionName(server: GameServer) {
  return gameServers[server].region === "cn" ? m.server_region_cn() : m.server_region_global();
}

function serverLabel(server: GameServer) {
  return `${regionName(server)} · ${serverNames[server]()}`;
}

function ServerOptions({ server }: { server: GameServer }) {
  return (
    <DropdownMenuRadioGroup
      aria-label={m.select_server()}
      value={server}
      onValueChange={(value: unknown) => {
        const selected = serverIds.find((id) => id === value);
        if (selected) gameServerPreference.set(selected);
      }}
    >
      {serverIds.map((id) => (
        <DropdownMenuRadioItem key={id} value={id} closeOnClick>
          {serverLabel(id)}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

export function ServerSwitch({ server }: { server: GameServer }) {
  const label = serverLabel(server);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`${m.select_server()} · ${label}`}
            className="h-auto min-h-8 max-w-full justify-self-end whitespace-normal"
          />
        }
      >
        <GlobeIcon aria-hidden="true" className="hidden @min-[9rem]/server:block" />
        <span className="text-balance wrap-anywhere">
          <span
            className={
              label.length > 16
                ? "hidden @min-[14rem]/server:inline"
                : "hidden @min-[9.75rem]/server:inline"
            }
          >
            {regionName(server)} ·{" "}
          </span>
          {serverNames[server]()}
        </span>
        <ChevronDownIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ServerOptions server={server} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SidebarServerSwitch() {
  const server = useGameServer();
  return (
    <SidebarToolMenu
      label={m.select_server()}
      value={serverLabel(server)}
      icon={<GlobeIcon aria-hidden="true" />}
    >
      <ServerOptions server={server} />
    </SidebarToolMenu>
  );
}
