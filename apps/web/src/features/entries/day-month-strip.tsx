import { addCalendarDays, addCalendarMonths } from "@housekeeping/domain/entry";
import { Link } from "@tanstack/react-router";
import { cn } from "@/core/ui/cn";
import {
  formatFullDayHeading,
  formatMonthHeading,
  formatMonthShort,
  formatWeekdayShort,
} from "./dates";

const DAY_OFFSETS = [1, 2, 3];
const MONTH_OFFSETS = [1, 2, 3, 4, 5];
/** Phones have room for fewer months. */
const PHONE_MONTHS = 3;

const CELL_CLASS =
  "flex h-12 flex-col items-center justify-center rounded-md text-sm font-bold @xl:flex-row @xl:gap-1.5 hover-only:@xl:h-9.5";
const LINK_CLASS = "transition-colors hover:bg-muted";

interface DayMonthStripProps {
  today: string;
}

/** Leads from Today to the next days in Calendar and the next months in Future Log. */
export function DayMonthStrip({ today }: Readonly<DayMonthStripProps>) {
  return (
    <nav aria-label="Days and months" className="@container">
      {/* One column each: today, 3 days, and 3 months on phones or 5 from `md`. */}
      <ul className="grid grid-cols-7 gap-1.5 *:min-w-0 md:grid-cols-9">
        <li aria-current="date" className={cn(CELL_CLASS, "bg-primary text-primary-foreground")}>
          <span className="sr-only">{formatFullDayHeading(today)}, today</span>
          <DayLabel day={today} />
        </li>
        {DAY_OFFSETS.map((offset) => {
          const day = addCalendarDays(today, offset);
          return (
            <li key={day}>
              <Link
                to="/calendar"
                search={{ date: day }}
                aria-label={`${formatFullDayHeading(day)} in Calendar`}
                className={cn(CELL_CLASS, LINK_CLASS, "surface-sheet")}
              >
                <DayLabel day={day} />
              </Link>
            </li>
          );
        })}
        {MONTH_OFFSETS.map((offset) => {
          const month = addCalendarMonths(today, offset);
          return (
            <li key={month} className={cn(offset > PHONE_MONTHS && "max-md:hidden")}>
              <Link
                to="/future-log"
                search={{ month }}
                // Future Log scrolls to the month itself, and the router would then scroll back up.
                resetScroll={false}
                aria-label={`${formatMonthHeading(month)} in Future Log`}
                className={cn(CELL_CLASS, LINK_CLASS, "surface-sheet-faint")}
              >
                {formatMonthShort(month)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function DayLabel({ day }: Readonly<{ day: string }>) {
  return (
    <>
      <span aria-hidden="true" className="text-xs font-medium">
        {formatWeekdayShort(day)}
      </span>
      <span aria-hidden="true">{Number(day.slice(8))}</span>
    </>
  );
}
