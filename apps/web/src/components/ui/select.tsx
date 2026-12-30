import { Select as BaseSelect } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { use, useState } from "react";
import { cn } from "@/core/ui/cn";
import { useEscapeLayer } from "@/core/ui/escape-stack";
import { ModalContainerContext } from "@/core/ui/modal-container";

export type SelectProps<
  Value = string,
  Multiple extends boolean | undefined = false,
> = BaseSelect.Root.Props<Value, Multiple>;

/** Modal, so a press outside closes only the select popup and never what lies under it. */
export function Select<Value = string, Multiple extends boolean | undefined = false>({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  ...props
}: Readonly<SelectProps<Value, Multiple>>) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen ?? uncontrolledOpen;

  // Register on the shared Escape stack while open so Escape closes only the
  // Select popup without also closing Entry details or ModalOverlay beneath it.
  useEscapeLayer(isOpen, () => {});

  return (
    <BaseSelect.Root
      modal
      open={controlledOpen}
      defaultOpen={defaultOpen}
      onOpenChange={(nextOpen, eventDetails) => {
        if (controlledOpen === undefined) {
          setUncontrolledOpen(nextOpen);
        }
        onOpenChange?.(nextOpen, eventDetails);
      }}
      {...props}
    />
  );
}

export interface SelectTriggerProps extends ComponentProps<typeof BaseSelect.Trigger> {
  variant?: "default" | "ghost";
}

export function SelectTrigger({
  variant = "default",
  className,
  children,
  ...props
}: Readonly<SelectTriggerProps>) {
  return (
    <BaseSelect.Trigger
      className={cn(
        variant === "ghost"
          ? "inline-flex items-center gap-1 rounded-sm border border-transparent bg-transparent py-1 pl-1.5 pr-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          : "flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md surface-sheet border border-input px-2.5 text-base text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className,
      )}
      {...props}
    >
      {children}
      <BaseSelect.Icon className="shrink-0 text-muted-foreground">
        <ChevronDown
          className={variant === "ghost" ? "size-3 opacity-70" : "size-4"}
          aria-hidden="true"
        />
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
      <BaseSelect.Backdrop className="fixed inset-0 z-40" />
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
