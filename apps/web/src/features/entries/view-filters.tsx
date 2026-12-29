import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/core/ui/cn";
import { useAreasQuery, useTagsQuery } from "./queries";

export interface ViewFiltersProps {
  areaId: string;
  tagId: string;
  onAreaChange: (areaId: string) => void;
  onTagChange: (tagId: string) => void;
  showClear?: boolean;
}

/** One width for every filter, so a long Area or Tag name cannot stretch one. */
export const FILTER_SELECT_CLASS = "h-10 max-md:flex-1 max-md:basis-28 md:h-8 md:w-40";

export function ViewFilters({
  areaId,
  tagId,
  onAreaChange,
  onTagChange,
  showClear = true,
}: Readonly<ViewFiltersProps>) {
  const { data: areas = [] } = useAreasQuery();
  const { data: tags = [] } = useTagsQuery();
  const hasActiveFilters = areaId.length > 0 || tagId.length > 0;

  const selects = (
    <>
      <Select
        aria-label="Filter by area"
        value={areaId}
        onChange={(event) => onAreaChange(event.target.value)}
        className={FILTER_SELECT_CLASS}
      >
        <option value="">All areas</option>
        {areas.map((area) => (
          <option key={area.id} value={area.id}>
            {area.name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter by tag"
        value={tagId}
        onChange={(event) => onTagChange(event.target.value)}
        className={FILTER_SELECT_CLASS}
      >
        <option value="">All tags</option>
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            #{tag.name}
          </option>
        ))}
      </Select>
    </>
  );

  if (!showClear) {
    return selects;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 max-md:w-full">
      {selects}

      {hasActiveFilters ? (
        <ClearFiltersButton
          onClick={() => {
            onAreaChange("");
            onTagChange("");
          }}
        />
      ) : null}
    </div>
  );
}

export interface ClearFiltersButtonProps {
  onClick: () => void;
  variant?: "ghost" | "outline";
}

export function ClearFiltersButton({
  onClick,
  variant = "ghost",
}: Readonly<ClearFiltersButtonProps>) {
  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      className="min-h-10 md:min-h-8"
      onClick={onClick}
    >
      <X className="size-3.5" aria-hidden="true" />
      Clear filters
    </Button>
  );
}

interface FiltersToggleProps {
  isOpen: boolean;
  activeCount: number;
  onToggle: () => void;
}

/** Phones keep a view's filters behind this button, so that its entries start higher. */
export function FiltersToggle({ isOpen, activeCount, onToggle }: Readonly<FiltersToggleProps>) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-expanded={isOpen}
      onClick={onToggle}
      className={cn(
        "min-h-10 gap-1.5",
        (isOpen || activeCount > 0) && "tint border-primary/45 font-bold",
      )}
    >
      <SlidersHorizontal className="size-3.5" aria-hidden="true" />
      Filters{activeCount > 0 ? ` (${activeCount})` : ""}
    </Button>
  );
}
