import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { use } from "react";
import { cn } from "@/core/ui/cn";
import { ModalContainerContext } from "@/core/ui/modal-container";

export interface NativeSelectProps extends ComponentProps<"select"> {
  selectClassName?: string;
}

/**
 * Legacy native `<select>` wrapper kept temporarily for Entry details until #164 migrates it.
 * `className` sizes the box; `selectClassName` styles the `<select>` inside it.
 */
export function NativeSelect({
  className,
  selectClassName,
  ...props
}: Readonly<NativeSelectProps>) {
  return (
    <div className={cn("relative h-9 w-full max-w-full", className)}>
      <select
        className={cn(
          "h-full w-full appearance-none rounded-md surface-sheet border border-input pl-2.5 pr-8 text-base md:text-sm",
          selectClassName,
        )}
        {...props}
      />
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export type SelectProps<
  Value = string,
  Multiple extends boolean | undefined = false,
> = BaseSelect.Root.Props<Value, Multiple>;

/** Modal, so a press outside closes only the select popup and never what lies under it. */
export function Select<Value = string, Multiple extends boolean | undefined = false>(
  props: Readonly<SelectProps<Value, Multiple>>,
) {
  return <BaseSelect.Root modal {...props} />;
}

export interface SelectTriggerProps extends ComponentProps<typeof BaseSelect.Trigger> {}

export function SelectTrigger({ className, children, ...props }: Readonly<SelectTriggerProps>) {
  return (
    <BaseSelect.Trigger
      className={cn(
        "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md surface-sheet border border-input px-2.5 text-base text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className,
      )}
      {...props}
    >
      {children}
      <BaseSelect.Icon className="shrink-0 text-muted-foreground">
        <ChevronDown className="size-4" aria-hidden="true" />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
}

export interface SelectValueProps extends ComponentProps<typeof BaseSelect.Value> {}

export function SelectValue({ className, ...props }: Readonly<SelectValueProps>) {
  return (
    <BaseSelect.Value className={cn("min-w-0 flex-1 truncate text-left", className)} {...props} />
  );
}

export interface SelectContentProps extends ComponentProps<typeof BaseSelect.Popup> {
  align?: BaseSelect.Positioner.Props["align"];
  sideOffset?: BaseSelect.Positioner.Props["sideOffset"];
}

export function SelectContent({
  align = "start",
  sideOffset = 4,
  className,
  children,
  ...props
}: Readonly<SelectContentProps>) {
  const container = use(ModalContainerContext);

  return (
    <BaseSelect.Portal container={container}>
      <BaseSelect.Positioner
        align={align}
        alignItemWithTrigger={false}
        sideOffset={sideOffset}
        collisionPadding={16}
        className="z-50"
      >
        <BaseSelect.Popup
          className={cn(
            "min-w-(--anchor-width) max-w-72 max-h-(--available-height) overflow-y-auto rounded-lg border surface-sheet p-1 text-foreground shadow-lg outline-none",
            className,
          )}
          {...props}
        >
          <BaseSelect.List className="outline-none">{children}</BaseSelect.List>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  );
}

export interface SelectItemProps extends ComponentProps<typeof BaseSelect.Item> {
  children: ReactNode;
}

export function SelectItem({ className, children, ...props }: Readonly<SelectItemProps>) {
  return (
    <BaseSelect.Item
      className={cn(
        "relative flex min-h-11 hover-only:min-h-8 w-full cursor-pointer select-none items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-sm leading-5 outline-none data-highlighted:bg-muted data-selected:font-semibold data-disabled:pointer-events-none data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <BaseSelect.ItemText className="min-w-0 flex-1 leading-5">{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="shrink-0 text-primary">
        <Check className="size-4" aria-hidden="true" />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}
