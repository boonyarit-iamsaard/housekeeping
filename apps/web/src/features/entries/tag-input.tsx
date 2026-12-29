import { Plus, X } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import type { Tag } from "@/core/api/generated/types.gen";

export interface TagInputProps {
  id?: string;
  value: readonly string[];
  onChange: (next: string[]) => void;
  availableTags: readonly Tag[];
  disabled?: boolean;
}

export function TagInput({
  id,
  value,
  onChange,
  availableTags,
  disabled = false,
}: Readonly<TagInputProps>) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const attachedLower = new Set(value.map((tag) => tag.toLowerCase()));
  const trimmedDraft = draft.trim();
  const draftLower = trimmedDraft.toLowerCase();

  const matchingTags = availableTags.filter((tag) => {
    const tagLower = tag.name.toLowerCase();
    if (attachedLower.has(tagLower)) {
      return false;
    }
    if (draftLower.length === 0) {
      return true;
    }
    return tagLower.includes(draftLower);
  });

  const exactMatchExisting = availableTags.find((tag) => tag.name.toLowerCase() === draftLower);
  const canCreateNew =
    trimmedDraft.length > 0 && exactMatchExisting === undefined && !attachedLower.has(draftLower);

  function addTag(raw: string) {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return;
    }
    const lower = trimmed.toLowerCase();
    if (attachedLower.has(lower)) {
      setDraft("");
      return;
    }
    const existing = availableTags.find((tag) => tag.name.toLowerCase() === lower);
    onChange([...value, existing ? existing.name : trimmed]);
    setDraft("");
  }

  function removeTag(target: string) {
    const lower = target.toLowerCase();
    onChange(value.filter((tag) => tag.toLowerCase() !== lower));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (trimmedDraft.length > 0) {
        addTag(trimmedDraft);
      }
      return;
    }
    if (event.key === "Backspace" && draft.length === 0 && value.length > 0) {
      const last = value.at(-1);
      if (last !== undefined) {
        removeTag(last);
      }
    }
  }

  function handleEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      inputRef.current?.focus();
      setOpen(false);
    }
  }

  function addTagAndRefocus(name: string) {
    inputRef.current?.focus();
    addTag(name);
  }

  return (
    <div className="space-y-2">
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Attached tags">
          {value.map((tag) => (
            <li
              key={tag.toLowerCase()}
              className="inline-flex items-center gap-1 rounded-full tint px-2.5 py-0.5 text-xs font-medium"
            >
              <span>#{tag}</span>
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                disabled={disabled}
                onClick={() => removeTag(tag)}
                className="rounded-full p-1.5 hover:bg-current/10 disabled:opacity-50"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- catches Escape and blur from the controls inside */}
      <div
        className="relative"
        onKeyDown={handleEscape}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setOpen(false);
          }
        }}
      >
        <Input
          ref={inputRef}
          id={id}
          aria-label="Add tag"
          disabled={disabled}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Add or create tag..."
          autoComplete="off"
        />

        {open && (matchingTags.length > 0 || canCreateNew) ? (
          <div
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native list cannot offer "Create tag"
            role="listbox"
            aria-label="Tag suggestions"
            className="absolute inset-x-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border surface-sheet p-1 shadow-lg"
          >
            {matchingTags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- belongs to the custom listbox
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => addTagAndRefocus(tag.name)}
                className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm hover:bg-muted"
              >
                <span>#{tag.name}</span>
              </button>
            ))}

            {canCreateNew ? (
              <button
                type="button"
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- belongs to the custom listbox
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => addTagAndRefocus(trimmedDraft)}
                className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm font-medium text-primary hover:bg-muted"
              >
                <Plus className="size-3.5" />
                <span>Create tag &ldquo;{trimmedDraft}&rdquo;</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
