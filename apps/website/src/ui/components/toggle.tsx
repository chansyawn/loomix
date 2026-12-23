import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cn } from "cn";
import { actionAttributes, type ActionProps } from "./control";

export function Toggle({
  className,
  size,
  iconOnly,
  ...props
}: TogglePrimitive.Props & ActionProps) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      {...actionAttributes({ size, iconOnly })}
      className={cn("group/toggle control-action shrink-0", className)}
      {...props}
    />
  );
}
