export type ControlSize = "default" | "sm";

export interface ActionProps {
  size?: ControlSize;
  iconOnly?: boolean;
}

export function actionAttributes({ size = "default", iconOnly }: ActionProps) {
  return { "data-size": size, "data-icon-only": iconOnly || undefined };
}
