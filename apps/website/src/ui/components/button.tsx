import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";
import { actionAttributes, type ActionProps } from "./control";

type ButtonProps = ButtonPrimitive.Props &
  ActionProps & {
    variant?: "default" | "primary" | "destructive";
  };

export function Button({ className, variant = "default", size, iconOnly, ...props }: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      {...actionAttributes({ size, iconOnly })}
      className={cn("group/button control-action shrink-0", className)}
      {...props}
    />
  );
}
