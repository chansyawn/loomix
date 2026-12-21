import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";

type BadgeProps = useRender.ComponentProps<"span"> & {
  variant?: "default" | "primary";
};

export function Badge({ className, variant = "default", render, ...props }: BadgeProps) {
  return useRender({
    defaultTagName: "span",
    props: {
      ...props,
      className: cn("control-badge", className),
    },
    render,
    state: { slot: "badge", variant },
  });
}
