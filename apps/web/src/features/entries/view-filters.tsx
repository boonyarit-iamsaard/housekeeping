import { X } from "lucide-react";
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
  selectClassName?: string;
}

export function ViewFilters({
  areaId,
  tagId,
  onAreaChange,
  onTagChange,
  showClear = true,
  selectClassName,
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
        className={cn("h-10 w-auto md:h-8", selectClassName)}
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
        className={cn("h-10 w-auto md:h-8", selectClassName)}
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
    <div className="flex flex-wrap items-center gap-2">
      {selects}

      {hasActiveFilters ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-10 md:min-h-8"
          onClick={() => {
            onAreaChange("");
            onTagChange("");
          }}
        >
          <X className="size-3.5" aria-hidden="true" />
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
