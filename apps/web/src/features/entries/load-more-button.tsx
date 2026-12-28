import { Button } from "@/components/ui/button";

export interface LoadMoreButtonProps {
  label?: string;
  isLoading: boolean;
  onLoadMore: () => void;
}

export function LoadMoreButton({
  label = "Load more",
  isLoading,
  onLoadMore,
}: Readonly<LoadMoreButtonProps>) {
  return (
    <div className="flex justify-center">
      <Button
        type="button"
        variant="outline"
        className="min-h-10 md:min-h-9"
        onClick={onLoadMore}
        disabled={isLoading}
      >
        {isLoading ? "Loading more…" : label}
      </Button>
    </div>
  );
}
