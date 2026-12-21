import { m } from "@/paraglide/messages.js";
import { useEffect, useRef } from "react";
import type { ControlSize } from "./control";
import { useSearchDraft } from "../hooks/use-search-draft";
import { SearchIcon, XIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "./input-group";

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
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || !input.current) return;
    initialized.current = true;
    // 水合前的原生输入尚未触发搜索，只在接管时同步，避免覆盖后续 URL 导航。
    if (!disabled && input.current.value !== value) void change(input.current.value);
  }, [change, disabled, value]);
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
