import { Plus } from "lucide-react";
import type { Ref } from "react";
import { Button } from "./button";
import { Input } from "./input";

export interface AddBoxProps {
  ref?: Ref<HTMLInputElement>;
  ariaLabel: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  maxLength?: number;
  isPending?: boolean;
  submitLabel?: string;
  pendingLabel?: string;
}

/** Shared single-line capture bar used by QuickCapture and Areas. */
export function AddBox({
  ref,
  ariaLabel,
  placeholder,
  value,
  onChange,
  disabled = false,
  readOnly = false,
  maxLength,
  isPending = false,
  submitLabel = "Add",
  pendingLabel = "Adding…",
}: Readonly<AddBoxProps>) {
  return (
    <div className="flex items-center gap-2 rounded-lg surface-sheet border border-input p-1.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ring">
      <Input
        ref={ref}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className="border-0 bg-transparent px-2.5 outline-none"
      />
      <Button
        type="submit"
        size="sm"
        disabled={value.trim().length === 0 || isPending}
        className="h-10 shrink-0 px-4 text-sm md:h-8 md:px-3 md:text-xs"
      >
        {isPending ? (
          pendingLabel
        ) : (
          <>
            <Plus className="size-4" />
            {submitLabel}
          </>
        )}
      </Button>
    </div>
  );
}
