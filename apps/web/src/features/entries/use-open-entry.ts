import { useNavigate, useSearch } from "@tanstack/react-router";

export interface CloseEntryOptions {
  replace?: boolean;
}

export interface OpenEntryOptions {
  replace?: boolean;
}

export function useOpenEntry() {
  const openEntryId = useSearch({
    from: "/_app",
    select: (search) => search.entry,
  });
  const navigate = useNavigate();

  function openEntry(id: string, options?: Readonly<OpenEntryOptions>) {
    if (id === openEntryId) {
      return;
    }
    void navigate({
      to: ".",
      resetScroll: false,
      search: (prev) => ({ ...prev, entry: id }),
      replace: options?.replace,
    });
  }

  function closeEntry(options?: Readonly<CloseEntryOptions>) {
    if (openEntryId === undefined) {
      return;
    }
    void navigate({
      to: ".",
      resetScroll: false,
      search: (prev) => ({ ...prev, entry: undefined }),
      replace: options?.replace,
    });
  }

  return {
    openEntryId,
    openEntry,
    closeEntry,
  };
}
