import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { OrbitIcon } from "lucide-react";
import { starseaSearchDefaults, type StarseaSearch } from "./search";
import { m } from "@/paraglide/messages.js";

export const starseaItem = {
  get title() {
    return m.nav_starsea();
  },
  to: "/starsea",
  icon: OrbitIcon,
} as const;

declare module "@tanstack/react-router" {
  interface HistoryState {
    starseaOrigin?: { search: StarseaSearch; index: number };
  }
}

export function StarseaReturnLink({ children, ...props }: Omit<ComponentProps<"a">, "href">) {
  const router = useRouter();
  const index = useRouterState({ select: (state) => state.location.state.__TSR_index });
  const source = useRouterState({ select: (state) => state.location.state.starseaOrigin });
  const origin =
    source && Number.isInteger(source.index) && source.index >= 0 && source.index < index
      ? source
      : undefined;

  return (
    <Link
      {...props}
      to="/starsea"
      search={origin?.search ?? starseaSearchDefaults}
      onClick={(event) => {
        props.onClick?.(event);
        if (
          !origin ||
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          props.target === "_blank"
        )
          return;
        event.preventDefault();
        router.history.go(origin.index - index);
      }}
    >
      {children}
    </Link>
  );
}
