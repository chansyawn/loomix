import { createFileRoute, redirect } from "@tanstack/react-router";
import { defaultShopId, shopLocation } from "@/features/shops/location";

export const Route = createFileRoute("/shops/")({
  beforeLoad: () => {
    throw redirect({ ...shopLocation(defaultShopId), replace: true });
  },
});
