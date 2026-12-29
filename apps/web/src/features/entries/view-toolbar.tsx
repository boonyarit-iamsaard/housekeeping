import type { ReactNode, RefObject } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/core/ui/cn";
import { DESKTOP_QUERY, useMediaQuery } from "@/core/ui/use-media-query";
import { shouldCollapseFilters, TOOLBAR_GAP_PX } from "./toolbar-fit";
import { FiltersToggle } from "./view-filters";

export interface ViewToolbarProps {
  /** The screen's own control on the left side of the line. */
  left: ReactNode;
  /** Filter controls placed on the right when they fit, or in a panel below when collapsed. */
  filters: ReactNode;
  /** Active filter count shown on the Filters button while collapsed. */
  activeFilterCount: number;
  /** Ref attached to the toolbar root so empty-state clearing can move focus here. */
  containerRef?: RefObject<HTMLDivElement | null>;
  className?: string;
}

/**
 * One-line toolbar shared across every filtered view.
 * Keeps the screen's own control on the left and filters on the right, collapsing
 * filters behind `FiltersToggle` on phones and whenever the two sides do not fit.
 */
export function ViewToolbar({
  left,
  filters,
  activeFilterCount,
  containerRef: externalRef,
  className,
}: Readonly<ViewToolbarProps>) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);
  const internalRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const filtersWidthRef = useRef(0);

  const rootRef = externalRef ?? internalRef;
  const isCollapsed = !isDesktop || isNarrow;

  useLayoutEffect(() => {
    if (!isDesktop) {
      return;
    }

    const line = lineRef.current;
    const leftEl = leftRef.current;
    if (line === null || leftEl === null) {
      return;
    }

    function measure() {
      const currentLine = lineRef.current;
      const currentLeft = leftRef.current;
      if (currentLine === null || currentLeft === null) {
        return;
      }

      const containerWidth = currentLine.clientWidth;
      const leftWidth = currentLeft.scrollWidth;
      const currentFilters = filtersRef.current;

      if (currentFilters !== null) {
        const filtersWidth = currentFilters.scrollWidth;
        filtersWidthRef.current = filtersWidth;
        const collapse = shouldCollapseFilters({
          isDesktop,
          containerWidth,
          leftWidth,
          filtersWidth,
        });
        if (collapse) {
          setIsNarrow(true);
        }
      } else if (filtersWidthRef.current > 0) {
        const canFit = !shouldCollapseFilters({
          isDesktop,
          containerWidth,
          leftWidth,
          filtersWidth: filtersWidthRef.current,
        });
        if (canFit) {
          setIsNarrow(false);
        }
      }
    }

    measure();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(line);
    observer.observe(leftEl);
    if (filtersRef.current !== null) {
      observer.observe(filtersRef.current);
    }

    return () => observer.disconnect();
  }, [isDesktop, isNarrow, left, filters]);

  return (
    <div ref={rootRef} className={cn("min-w-0 space-y-2.5", className)}>
      <div
        ref={lineRef}
        className={cn(
          "flex min-w-0 justify-between gap-2",
          isCollapsed ? "items-start" : "items-center",
        )}
      >
        <div
          ref={leftRef}
          className={cn(
            "flex min-w-0 items-center gap-2 [&>*]:shrink-0",
            isCollapsed ? "flex-wrap [&>*]:shrink" : "whitespace-nowrap",
          )}
        >
          {left}
        </div>

        {isCollapsed ? (
          <div className="shrink-0">
            <FiltersToggle
              isOpen={filtersOpen}
              activeCount={activeFilterCount}
              onToggle={() => setFiltersOpen((open) => !open)}
            />
          </div>
        ) : (
          <div
            ref={filtersRef}
            className="flex shrink-0 items-center"
            style={{ gap: TOOLBAR_GAP_PX }}
          >
            {filters}
          </div>
        )}
      </div>

      {isCollapsed && filtersOpen ? (
        <div className="flex flex-wrap items-center gap-2">{filters}</div>
      ) : null}
    </div>
  );
}
