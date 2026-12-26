import { Button } from "@/components/ui/button";

export interface LoadMoreButtonProps {
  isLoading: boolean;
  onLoadMore: () => void;
}

export function LoadMoreButton({ isLoading, onLoadMore }: Readonly<LoadMoreButtonProps>) {
  return (
    <div className="flex justify-center">
      <Button type="button" variant="outline" onClick={onLoadMore} disabled={isLoading}>
        {isLoading ? "Loading more..." : "Load more"}
      </Button>
    </div>
  );
}
