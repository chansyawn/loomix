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
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`${m.select_server()} · ${serverLabel(server)}`}
            className="max-w-full @xl/home:h-auto @xl/home:min-h-8 @xl/home:whitespace-normal"
          />
        }
      >
        <GlobeIcon aria-hidden="true" className="hidden @min-[24rem]/home:block" />
        <span className="wrap-anywhere @max-xl/home:truncate @xl/home:text-balance">
          <span className="hidden @min-[43rem]/home:inline">{regionName(server)} · </span>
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
