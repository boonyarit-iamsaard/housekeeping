import { RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/core/ui/cn";

export interface ViewStatusProps {
  error: unknown;
  errorFallback: string;
  isLoading: boolean;
}

export function ViewStatus({ error, errorFallback, isLoading }: Readonly<ViewStatusProps>) {
  return (
    <>
      {error ? (
        <p className="px-4 pt-4 text-sm text-destructive md:px-6">
          {error instanceof Error ? error.message : errorFallback}
        </p>
      ) : null}

      {isLoading ? (
        <p className="px-4 pt-4 text-sm text-muted-foreground md:px-6">Loading...</p>
      ) : null}
    </>
  );
}

export interface ListLoadErrorProps {
  isFetching: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
  onRetry?: () => void;
  children: ReactNode;
}

export function ListLoadError({
  isFetching,
  isFetchNextPageError,
  fetchNextPage,
  refetch,
  onRetry,
  children,
}: Readonly<ListLoadErrorProps>) {
  return (
    <Alert className="flex items-center justify-between gap-3">
      <span className="min-w-0 break-words">{children}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-10 shrink-0 text-foreground md:min-h-8"
        disabled={isFetching}
        onClick={() => {
          onRetry?.();
          if (isFetchNextPageError) {
            void fetchNextPage();
          } else {
            void refetch();
          }
        }}
      >
        <RotateCcw className="size-3.5" aria-hidden="true" />
        Retry
      </Button>
    </Alert>
  );
}

export interface ListSkeletonProps {
  label: string;
}

/** Reserves the bulk-bar spacer on desktop and a raised sheet outline so loading avoids layout shift. */
export function ListSkeleton({ label }: Readonly<ListSkeletonProps>) {
  return (
    <div role="status">
      <span className="sr-only">Loading {label.toLowerCase()}</span>
      {/* Matches BulkActions height so loaded rows do not jump down. */}
      <div className="h-12.25 border-b max-md:hidden" />
      <div className="mx-3 mt-3 lg:mx-6">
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
  onClearFilters?: () => void;
}

export function ListEmpty({ heading, hint, onClearFilters }: Readonly<ListEmptyProps>) {
  return (
    <div className="px-6 py-16 text-center text-sm text-muted-foreground">
      <p className="text-base font-bold text-foreground">{heading}</p>
      <p className="mt-1">{hint}</p>
      {onClearFilters === undefined ? null : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4 min-h-10 md:min-h-8"
          onClick={onClearFilters}
        >
          <X className="size-3.5" aria-hidden="true" />
          Clear filters
        </Button>
      )}
    </div>
  );
}
