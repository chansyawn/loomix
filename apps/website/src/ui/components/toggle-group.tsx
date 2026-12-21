import { createContext, useContext, type ComponentProps } from "react";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { cn } from "cn";
import type { ActionProps } from "./control";
import { Toggle } from "./toggle";

const ToggleGroupContext = createContext<ActionProps>({});

export function ToggleGroup({
  className,
  size,
  iconOnly,
  children,
  ...props
}: ToggleGroupPrimitive.Props & ActionProps) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      className={cn(
        "flex w-fit items-center gap-1 data-vertical:flex-col data-vertical:items-stretch",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext value={{ size, iconOnly }}>{children}</ToggleGroupContext>
    </ToggleGroupPrimitive>
  );
}

export function ToggleGroupItem(props: Omit<ComponentProps<typeof Toggle>, keyof ActionProps>) {
  const group = useContext(ToggleGroupContext);
  return <Toggle data-slot="toggle-group-item" {...group} {...props} />;
}
