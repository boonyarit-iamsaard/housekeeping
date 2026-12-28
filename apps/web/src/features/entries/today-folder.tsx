import type { TodayFolder } from "@housekeeping/domain/entry";
import { computeOverdueSignals, isDeadlineUrgent } from "@housekeeping/domain/entry";
import { AlertTriangle } from "lucide-react";
import { useId } from "react";
import type { Entry } from "@/core/api/generated/types.gen";
import { cn } from "@/core/ui/cn";
import { formatDisplayDate, formatWeekdayShort } from "./dates";
import { EntryBullet } from "./entry-bullet";
import { describeEntryKind } from "./status-display";
import { EntryRowActions } from "./entry-row-actions";
import type { useBulkSelection } from "./use-bulk-selection";
import { useEntryRowPatch } from "./use-entry-row-patch";

/** The domain sorts unfinished Entries into folders; Done today is a list of its own. */
type Folder = TodayFolder | "done";

// Each tab stands one step further right. The frame's corner is square where its tab ends flush.
const FOLDERS: Record<Folder, { label: string; color: string; tab: string; frame: string }> = {
  overdue: {
    label: "Overdue",
    color: "bg-folder-overdue",
    tab: "",
    frame: "rounded-tl-none",
  },
  fixed: { label: "Fixed", color: "bg-folder-fixed", tab: "ml-[33.33%] md:ml-[25%]", frame: "" },
  planned: {
    label: "Planned",
    color: "bg-folder-planned",
    tab: "ml-auto md:ml-[50%]",
    frame: "max-md:rounded-tr-none",
  },
  done: {
    label: "Done today",
    color: "bg-folder-done",
    tab: "ml-auto",
    frame: "rounded-tr-none",
  },
};

export type TodaySelection = Pick<
  ReturnType<typeof useBulkSelection>,
  "selectedIds" | "isCheckDisabled" | "toggle"
>;

export interface TodayFolderSectionProps {
  folder: Folder;
  entries: readonly Entry[];
  /** More Entries can be loaded, so the count is not final. */
  hasMore: boolean;
  today: string;
  /** Missing on phones, which have no bulk changes and no row actions. */
  selection: TodaySelection | undefined;
  openEntryId: string | undefined;
  onOpenEntry: (id: string) => void;
}

export function TodayFolderSection({
  folder,
  entries,
  hasMore,
  today,
  selection,
  openEntryId,
  onOpenEntry,
}: Readonly<TodayFolderSectionProps>) {
  const labelId = useId();
  const { label, color, tab, frame } = FOLDERS[folder];
  return (
    <section>
      <h2
        className={cn(
          "flex w-fit min-w-1/3 items-center justify-between gap-2 whitespace-nowrap rounded-t-lg px-3.5 pt-1 pb-0.5 text-sm font-bold text-folder-foreground md:min-w-1/4",
          color,
          tab,
        )}
      >
        <span id={labelId}>{label}</span>
        <span>
          {entries.length}
          {hasMore ? "+" : ""}
        </span>
      </h2>
      <div className={cn("rounded-xl p-1.25", color, frame)}>
        <ul aria-labelledby={labelId} className="surface-sheet divide-y rounded-md">
          {entries.map((entry) => (
            <TodayRow
              key={entry.id}
              entry={entry}
              folder={folder}
              today={today}
              selection={selection}
              isOpen={entry.id === openEntryId}
              onOpen={() => onOpenEntry(entry.id)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

interface TodayRowProps {
  entry: Entry;
  folder: Folder;
  today: string;
  selection: TodaySelection | undefined;
  /** Its details are open. */
  isOpen: boolean;
  onOpen: () => void;
}

function TodayRow({ entry, folder, today, selection, isOpen, onOpen }: Readonly<TodayRowProps>) {
  const { applyRowPatch, isPending } = useEntryRowPatch(entry);
  const isChecked = selection?.selectedIds.has(entry.id) ?? false;
  return (
    <li
      className={cn(
        // Opaque, because the row actions take the same background to cover the title's end.
        "group/row relative flex min-h-11 items-center pr-3 transition-colors first:rounded-t-md last:rounded-b-md hover-only:md:min-h-9.5",
        // With a touch screen the actions always show, on their own line when the row is narrow.
        "md:flex-wrap hover-only:flex-nowrap",
        isOpen || isChecked
          ? "bg-selected"
          : "bg-background hover:bg-[color-mix(in_oklab,var(--muted)_60%,var(--background))]",
      )}
    >
      {selection === undefined ? null : (
        // In the page's gutter, over the folder's frame, so the bullets keep their place.
        <label
          className={cn(
            "absolute inset-y-0 right-full z-10 flex w-7.25 items-center pl-1",
            selection.selectedIds.size === 0 &&
              "hover-only:opacity-0 hover-only:group-hover/row:opacity-100 hover-only:focus-within:opacity-100",
          )}
        >
          <input
            type="checkbox"
            aria-label={`Select ${entry.title}`}
            checked={isChecked}
            disabled={selection.isCheckDisabled(entry.id)}
            onChange={() => selection.toggle(entry)}
            className="size-4"
          />
        </label>
      )}

      <div className="relative z-10 flex w-11 shrink-0 justify-center">
        <EntryBullet entry={entry} isPending={isPending} onPatch={applyRowPatch} />
      </div>

      {/* The button's overlay makes the whole row open the Entry. */}
      <button
        type="button"
        data-entry-trigger={entry.id}
        aria-current={isOpen ? "true" : undefined}
        aria-description={describeEntryKind(entry)}
        onClick={onOpen}
        className={cn(
          "min-w-0 flex-1 truncate rounded-sm py-1 text-left text-base/7 after:absolute after:inset-0 md:basis-52 hover-only:basis-0",
          isOpen ? "font-bold" : "font-medium",
          folder === "done" && "text-muted-foreground line-through",
        )}
      >
        {entry.title}
      </button>

      <div className="relative ml-auto flex shrink-0 items-center gap-2 bg-inherit pl-3">
        {selection === undefined ? null : (
          <div
            className={cn(
              "relative z-10 has-aria-expanded:z-50",
              "hover-only:absolute hover-only:inset-y-0 hover-only:right-full hover-only:flex hover-only:items-center hover-only:bg-inherit hover-only:pl-2 hover-only:opacity-0",
              // Compact in a narrow list, so they leave more of the title in sight.
              "hover-only:@max-4xl:[&_button[title]]:p-1 hover-only:@max-4xl:*:gap-0",
              "hover-only:group-hover/row:opacity-100 hover-only:focus-within:opacity-100 hover-only:has-aria-expanded:opacity-100",
            )}
          >
            <EntryRowActions entry={entry} isPending={isPending} onPatch={applyRowPatch} />
          </div>
        )}
        <TodayDetail entry={entry} folder={folder} today={today} />
      </div>
    </li>
  );
}

function formatNearDeadline(deadline: string, today: string): string {
  return deadline < today
    ? formatDisplayDate(deadline)
    : `${formatWeekdayShort(deadline)} ${Number(deadline.slice(8, 10))}`;
}

type TodayDetailProps = Pick<TodayRowProps, "entry" | "folder" | "today">;

/** What matters about an Entry in its folder. Phones leave out what the bullet already says. */
function TodayDetail({ entry, folder, today }: Readonly<TodayDetailProps>) {
  const { status, deadline } = entry;
  const daysOverdue = computeOverdueSignals({ ...entry, today }).daysOverdue ?? 0;
  const time = folder === "fixed" && entry.date === today ? entry.time : null;
  const urgentDeadline = isDeadlineUrgent({ status, deadline, today }) ? deadline : null;
  const isAlone = daysOverdue === 0 && time === null;

  if (isAlone && urgentDeadline === null) {
    return <TodayContext entry={entry} />;
  }
  return (
    <div className="flex items-center gap-2 whitespace-nowrap text-sm font-bold md:gap-3">
      {status === "waiting" ? (
        <span className="font-medium text-muted-foreground max-md:hidden">Waiting</span>
      ) : null}
      {daysOverdue > 0 ? (
        <span>
          {daysOverdue} {daysOverdue === 1 ? "day" : "days"}
          <span className="max-md:sr-only"> overdue</span>
        </span>
      ) : null}
      {time === null ? null : <span>{time}</span>}
      {urgentDeadline === null ? null : (
        <span className={cn("flex items-center", urgentDeadline < today && "text-destructive")}>
          {/* Beside another detail, a bare day would not say that it is the Deadline. */}
          {isAlone ? null : (
            <AlertTriangle aria-hidden="true" className="mr-1 size-3.5 md:hidden" />
          )}
          <span className="whitespace-pre max-md:sr-only">Deadline </span>
          {formatNearDeadline(urgentDeadline, today)}
        </span>
      )}
    </div>
  );
}

function TodayContext({ entry }: Readonly<Pick<TodayRowProps, "entry">>) {
  let text = [entry.area.name, ...entry.tags.map((tag) => `#${tag.name}`)].join(" ");
  if (entry.status === "waiting") {
    text = "Waiting";
  } else if (entry.status === "done") {
    text = "Done";
  } else if (entry.type === "note") {
    text = "Note";
  }
  return (
    <span className="max-w-56 @max-2xl:max-w-28 truncate text-sm text-muted-foreground max-md:hidden">
      {text}
    </span>
  );
}
