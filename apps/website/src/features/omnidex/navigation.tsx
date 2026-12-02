import { Link, useHydrated, useMatch, useRouter, useRouterState } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { catalogEntryRouteId, omnidexOrigin, omnidexReturnLocation } from "./entry-location";
export function useOmnidexOrigin() {
  const hydrated = useHydrated();
  return useRouterState({
    select: (state) => (hydrated ? omnidexOrigin(state.location) : undefined),
  });
}
export function useOmnidexReturn() {
  const origin = useOmnidexOrigin();
  const fallback = useMatch({
    from: catalogEntryRouteId,
    shouldThrow: false,
    select: (match) => match.loaderData?.defaultReturnLocation,
  });
  return { origin, location: omnidexReturnLocation(origin, fallback) };
}

export function OmnidexReturnLink({ children, ...props }: Omit<ComponentProps<"a">, "href">) {
  const router = useRouter();
  const { origin, location } = useOmnidexReturn();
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
