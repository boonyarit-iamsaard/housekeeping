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
