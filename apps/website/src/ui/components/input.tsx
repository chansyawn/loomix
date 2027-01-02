import type { ComponentProps } from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";
import type { ControlSize } from "./control";

type InputProps = Omit<ComponentProps<"input">, "size"> & {
  size?: ControlSize;
  variant?: "default" | "code" | "tabular";
};

export function Input({ className, size = "default", variant = "default", ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      data-size={size}
      className={cn(
        "control-field w-full min-w-0 px-2.5 py-1 text-base text-ellipsis placeholder:text-muted-foreground md:text-sm",
        variant === "code" && "font-mono",
        variant === "tabular" && "tabular-nums",
        className,
      )}
      {...props}
    />
  );
}
