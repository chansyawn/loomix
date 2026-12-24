import type { RouterState } from "@tanstack/react-router";

export function pageLocation({ matches, location, resolvedLocation }: RouterState) {
  if (!resolvedLocation || resolvedLocation.pathname === location.pathname) return location;
  return matches.at(-1)?.pathname === resolvedLocation.pathname ? resolvedLocation : location;
}
