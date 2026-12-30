import { useEffect } from "react";

export function formatPageTitle(pageTitle: string | undefined): string {
  const trimmed = pageTitle?.trim() ?? "";
  return trimmed.length > 0 ? `${trimmed} · Housekeeping` : "Housekeeping";
}

export function useDocumentTitle(pageTitle: string | undefined): void {
  useEffect(() => {
    document.title = formatPageTitle(pageTitle);
  }, [pageTitle]);
}
