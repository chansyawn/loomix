import { m } from "@/paraglide/messages.js";
import { useEffect, useEffectEvent, useRef } from "react";
import { SearchIcon, XIcon } from "lucide-react";
import type { ControlSize } from "@/ui/components/control";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/ui/components/input-group";
import { useSearchDraft } from "./use-search-draft";

export function SearchInput({
  className,
  size,
  ariaLabel,
  placeholder,
  value,
  onValueChange,
  disabled = false,
  invalid = false,
}: {
  className?: string;
  size?: ControlSize;
  ariaLabel: string;
  placeholder: string;
  value: string;
  onValueChange?: (value: string, replace: boolean) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const {
    value: draft,
    clear,
    onValueChange: change,
    ...composition
  } = useSearchDraft(value, onValueChange);
  const input = useRef<HTMLInputElement>(null);
  const syncInitialInput = useEffectEvent(() => {
    if (input.current && !disabled && input.current.value !== value)
      void change(input.current.value);
  });
  useEffect(() => {
    // 水合前的原生输入尚未触发搜索，只在接管时同步，避免覆盖后续 URL 导航。
    syncInitialInput();
  }, []);
  return (
    <InputGroup className={className} size={size}>
      <InputGroupInput
        ref={input}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        placeholder={placeholder}
        value={draft}
        onChange={(event) => change(event.currentTarget.value)}
        {...composition}
        disabled={disabled}
      />
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      {draft && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton aria-label={m.clear_search()} onClick={clear} disabled={disabled}>
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
