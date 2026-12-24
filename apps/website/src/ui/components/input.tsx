import type { ComponentProps } from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";
import type { ControlSize } from "./control";

type InputProps = Omit<ComponentProps<"input">, "size"> & { size?: ControlSize };

export function Input({ className, size = "default", ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      data-size={size}
      className={cn(
        "control-field w-full min-w-0 px-2.5 py-1 text-base text-ellipsis placeholder:text-muted-foreground md:text-sm",
        className,
      )}
      {...props}
    />
  );
}
