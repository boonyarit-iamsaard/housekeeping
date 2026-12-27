import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ComponentProps } from "react";
import { use } from "react";
import { cn } from "@/core/ui/cn";
import { ModalContainerContext } from "@/core/ui/modal-container";

export interface PopoverProps extends ComponentProps<typeof BasePopover.Root> {}

/** Modal, so a press outside closes only the popover and never what lies under it. */
export function Popover(props: Readonly<PopoverProps>) {
  return <BasePopover.Root modal {...props} />;
}

export interface PopoverTriggerProps extends ComponentProps<typeof BasePopover.Trigger> {}

export function PopoverTrigger(props: Readonly<PopoverTriggerProps>) {
  return <BasePopover.Trigger {...props} />;
}

export interface PopoverContentProps extends ComponentProps<typeof BasePopover.Popup> {}

export function PopoverContent({ className, ...props }: Readonly<PopoverContentProps>) {
  const container = use(ModalContainerContext);

  return (
    <BasePopover.Portal container={container}>
      <BasePopover.Positioner align="start" sideOffset={4} collisionPadding={16} className="z-50">
        <BasePopover.Popup
          className={cn(
            "max-h-(--available-height) overflow-y-auto rounded-lg border bg-background text-foreground shadow-lg outline-none",
            className,
          )}
          {...props}
        />
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}
