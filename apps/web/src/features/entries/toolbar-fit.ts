/** Gap between the left control group and the filters (`gap-2`). */
export const TOOLBAR_GAP_PX = 8;

export interface ToolbarFitInput {
  isDesktop: boolean;
  containerWidth: number;
  leftWidth: number;
  filtersWidth: number;
  gap?: number;
}

/**
 * Decides whether a screen's filter controls collapse behind the Filters button.
 * Phones always collapse them; wider screens collapse only when both sides overflow one line.
 */
export function shouldCollapseFilters({
  isDesktop,
  containerWidth,
  leftWidth,
  filtersWidth,
  gap = TOOLBAR_GAP_PX,
}: Readonly<ToolbarFitInput>): boolean {
  if (!isDesktop) {
    return true;
  }
  if (containerWidth <= 0 || filtersWidth <= 0) {
    return false;
  }
  return leftWidth + gap + filtersWidth > containerWidth;
}

/** Moves focus to the filter toggle or first control after an empty-state clear removes its button. */
export function focusFirstToolbarControl(container: HTMLElement | null) {
  const target =
    container?.querySelector<HTMLElement>(
      'button[aria-expanded], select, input[type="search"], button',
    ) ?? null;
  target?.focus();
}
