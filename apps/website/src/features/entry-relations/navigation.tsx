import { Link, useHydrated, useRouter, useRouterState } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { pageLocation } from "@/features/site-shell/page-location";
import { listOrigin, listReturnLocation, type ListDestination } from "./list-origin";

export function useListOrigin() {
  const hydrated = useHydrated();
  return useRouterState({
    select: (state) => (hydrated ? listOrigin(pageLocation(state)) : undefined),
  });
}

export function createListReturnLink(to: ListDestination["to"]) {
  return function ReturnLink(props: Omit<ComponentProps<"a">, "href">) {
    return <ListReturnLink {...props} fallback={{ to, search: {} }} />;
  };
}

export function ListReturnLink({
  children,
  fallback,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { fallback?: ListDestination }) {
  const router = useRouter();
  const origin = useListOrigin();
  const location = listReturnLocation(origin, fallback);
  return (
    <Link
      {...props}
      {...location}
      onClick={(event) => {
        props.onClick?.(event);
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          props.target === "_blank"
        )
          return;
        if (origin) {
          event.preventDefault();
          router.history.go(origin.index - router.state.location.state.__TSR_index);
        }
      }}
    >
      {children}
    </Link>
  );
}
