import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAreasQuery, useTagsQuery } from "./queries";

export interface ViewFiltersProps {
  areaId: string;
  tagId: string;
  onAreaChange: (areaId: string) => void;
  onTagChange: (tagId: string) => void;
  showClear?: boolean;
}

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
      <select
        aria-label="Filter by area"
        value={areaId}
        onChange={(event) => onAreaChange(event.target.value)}
        className="h-8 rounded-md border border-input bg-background px-2.5 text-base md:text-sm"
      >
        <option value="">All areas</option>
        {areas.map((area) => (
          <option key={area.id} value={area.id}>
            {area.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by tag"
        value={tagId}
        onChange={(event) => onTagChange(event.target.value)}
        className="h-8 rounded-md border border-input bg-background px-2.5 text-base md:text-sm"
      >
        <option value="">All tags</option>
        {tags.map((tag) => (
          <option key={tag.id} value={tag.id}>
            #{tag.name}
          </option>
        ))}
      </select>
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
          onClick={() => {
            onAreaChange("");
            onTagChange("");
          }}
        >
          <X className="size-3.5" />
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
