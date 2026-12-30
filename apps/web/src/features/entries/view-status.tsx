import { AlertCircle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { useRef } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/core/ui/cn";

export interface ListLoadErrorProps {
  /** Keep this mounted while the list is, so that the focus has a place to stay after Retry. */
  isShown: boolean;
  message: string;
  isFetching: boolean;
  onRetry: () => void;
  className?: string;
}

export function ListLoadError({
  isShown,
  message,
  isFetching,
  onRetry,
  className,
}: Readonly<ListLoadErrorProps>) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {isShown ? (
        <div className={cn("mx-3 md:mx-6", className)}>
          <Alert className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 break-words">{message}</span>
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-10 shrink-0 text-foreground md:min-h-8"
              disabled={isFetching}
              onClick={() => {
                // Retry goes away while the list loads again.
                ref.current?.focus();
                onRetry();
              }}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Retry
            </Button>
          </Alert>
        </div>
      ) : null}
    </div>
  );
}

export interface ListSkeletonProps {
  label: string;
}

/** A raised sheet outline so loading avoids layout shift. */
export function ListSkeleton({ label }: Readonly<ListSkeletonProps>) {
  return (
    <div>
      <output className="sr-only">Loading {label.toLowerCase()}</output>
      <div className="mx-3 mt-3 md:mx-6">
        <div className="surface-sheet rounded-xl border max-md:hidden">
          <div className="flex h-9 items-center gap-6 rounded-t-xl border-b px-4">
            <div className="h-2.5 w-16 rounded-full bg-muted" />
            <div className="h-2.5 w-12 rounded-full bg-muted" />
            <div className="h-2.5 w-14 rounded-full bg-muted" />
          </div>
          <div className="divide-y">
            {["w-3/5", "w-2/5", "w-1/2", "w-2/3"].map((width) => (
              <div key={width} className="flex h-11 items-center gap-4 px-4 last:rounded-b-xl">
                <div className="size-3.5 rounded bg-muted" />
                <div className="size-3 rounded-full bg-muted" />
                <div className={cn("h-3 rounded-full bg-muted", width)} />
              </div>
            ))}
          </div>
        </div>
        <div className="surface-sheet divide-y rounded-xl border md:hidden">
          {["w-3/4", "w-1/2", "w-2/3"].map((width) => (
            <div
              key={width}
              className="flex items-start gap-3 px-4 py-3.5 first:rounded-t-xl last:rounded-b-xl"
            >
              <div className="mt-1 size-4 shrink-0 rounded-full bg-muted" />
              <div className="flex-1 space-y-2">
                <div className={cn("h-4 rounded-full bg-muted", width)} />
                <div className="h-3 w-1/3 rounded-full bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface ListEmptyProps {
  heading: string;
  hint: string;
  action?: ReactNode;
}

export function ListEmpty({ heading, hint, action }: Readonly<ListEmptyProps>) {
  return (
    <div className="px-6 py-16 text-center text-sm text-muted-foreground">
      <p className="text-base font-bold text-foreground">{heading}</p>
      <p className="mt-1">{hint}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export interface FilteredListEmptyProps {
  isFiltered: boolean;
  emptyHeading: string;
  emptyHint: string;
  filteredHeading?: string;
  filteredHint: string;
  filteredAction: ReactNode;
}

export function FilteredListEmpty({
  isFiltered,
  emptyHeading,
  emptyHint,
  filteredHeading = "No entries match your filters.",
  filteredHint,
  filteredAction,
}: Readonly<FilteredListEmptyProps>) {
  if (isFiltered) {
    return <ListEmpty heading={filteredHeading} hint={filteredHint} action={filteredAction} />;
  }
  return <ListEmpty heading={emptyHeading} hint={emptyHint} />;
}
