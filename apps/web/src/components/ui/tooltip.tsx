import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import { use } from "react";
import { cn } from "@/core/ui/cn";
import { ModalContainerContext } from "@/core/ui/modal-container";

export interface TooltipProviderProps {
  delay?: number;
  timeout?: number;
  children: ReactNode;
}

export function TooltipProvider({
  delay = 300,
  timeout = 300,
  children,
}: Readonly<TooltipProviderProps>) {
  return (
    <BaseTooltip.Provider delay={delay} timeout={timeout}>
      {children}
    </BaseTooltip.Provider>
  );
}

export interface TooltipProps {
  label: ReactNode;
  side?: BaseTooltip.Positioner.Props["side"];
  sideOffset?: number;
  disabled?: boolean;
  className?: string;
  children: ReactElement;
}

/** Shared Base UI tooltip shown on hover and keyboard focus. */
export function Tooltip({
  label,
  side = "right",
  sideOffset = 8,
  disabled = false,
  className,
  children,
}: Readonly<TooltipProps>) {
  const container = use(ModalContainerContext);

  if (disabled) {
    return children;
  }

  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal container={container}>
        <BaseTooltip.Positioner
          side={side}
          sideOffset={sideOffset}
          collisionPadding={12}
          className="z-50"
        >
          <BaseTooltip.Popup
            role="tooltip"
            className={cn(
              "rounded-sm border surface-sheet px-2.5 py-1 text-xs font-semibold text-foreground shadow-md outline-none",
              className,
            )}
          >
            {label}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
