import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon } from "lucide-react";
import { Button } from "./button";

const arrows = {
  up: ChevronUpIcon,
  down: ChevronDownIcon,
  left: ChevronLeftIcon,
  right: ChevronRightIcon,
};

type Direction = keyof typeof arrows;

export function ScrollButton({
  direction,
  label,
  onClick,
}: {
  direction: Direction;
  label: string;
  onClick: () => void;
}) {
  const Icon = arrows[direction];
  return (
    <span data-scroll-edge={direction} className="scroll-edge">
      <Button
        iconOnly
        size="sm"
        className="scroll-arrow"
        aria-label={label}
        title={label}
        onClick={onClick}
      >
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.5} />
      </Button>
    </span>
  );
}
