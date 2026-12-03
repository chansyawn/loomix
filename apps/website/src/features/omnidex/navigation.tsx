import { Link, useHydrated, useRouter, useRouterState } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import {
  omnidexOrigin,
  omnidexReturnLocation,
  type OmnidexListDestination,
} from "./entry-location";

export function useOmnidexOrigin() {
  const hydrated = useHydrated();
  return useRouterState({
    select: (state) => (hydrated ? omnidexOrigin(state.location) : undefined),
  });
}
export function OmnidexReturnLink({
  children,
  fallback,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { fallback?: OmnidexListDestination }) {
  const router = useRouter();
  const origin = useOmnidexOrigin();
  const location = omnidexReturnLocation(origin, fallback);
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
