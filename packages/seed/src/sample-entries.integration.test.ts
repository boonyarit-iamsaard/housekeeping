import { allowOtherAccountsFlag, demoAccountEmail } from "@housekeeping/database/demo-account";
import {
  DEFAULT_PERSONAL_AREA_NAME,
  DEFAULT_WORK_AREA_NAME,
} from "@housekeeping/database/seed-areas";
import {
  addCalendarMonths,
  computeOverdueSignals,
  diffCalendarDays,
  formatEntryDate,
  FUTURE_LOG_HORIZON_MONTHS,
  STALE_DAYS_THRESHOLD,
} from "@housekeeping/domain/entry";
import { describe, expect, test } from "vitest";
import { seedSampleEntries } from "./sample-entries.ts";
import {
  addOtherAccount,
  otherAccountEmail,
  readOwnedRecords,
  signIn,
  withMigratedDatabase,
} from "./testing/demo-entries.ts";

// Migrating an empty database can exceed Vitest's 5 s default on a loaded
// machine; matches the integration project's hookTimeout.
const seedTestOptions = { timeout: 60_000 };

const FIXED_TODAY = "2026-12-26";

function countsOf(records: Awaited<ReturnType<typeof readOwnedRecords>>) {
  return {
    accounts: records.accounts,
    areas: records.areas.length,
    tags: records.tags.length,
    entries: records.entries.length,
    entryTags: records.entryTags.length,
  };
}

describe("seedSampleEntries", () => {
  test("refuses a database that is not on this machine before connecting", async () => {
    await expect(
      seedSampleEntries("postgresql://u:p@db.invalid:5432/housekeeping"),
    ).rejects.toThrow('Refusing to seed non-local database host "db.invalid"');
  });

  test("returns credentials that sign in to the demo account", seedTestOptions, async () => {
    await withMigratedDatabase(async (url) => {
      const credentials = await seedSampleEntries(url, { today: FIXED_TODAY });

      const session = await signIn(url, credentials);

      expect(credentials.email).toBe(demoAccountEmail);
      expect(session.user.email).toBe(demoAccountEmail);
    });
  });

  test(
    "a second run leaves one demo account with the same record counts",
    seedTestOptions,
    async () => {
      await withMigratedDatabase(async (url) => {
        const first = await seedSampleEntries(url, { today: FIXED_TODAY });
        const countsAfterFirst = countsOf(await readOwnedRecords(url, demoAccountEmail));

        const second = await seedSampleEntries(url, { today: FIXED_TODAY });

        expect(second).toEqual(first);
        expect(countsOf(await readOwnedRecords(url, demoAccountEmail))).toEqual(countsAfterFirst);
        expect(countsAfterFirst.accounts).toBe(1);
      });
    },
  );

  test(
    "seeds protected Personal, Work, custom and long areas plus tags including long names",
    seedTestOptions,
    async () => {
      await withMigratedDatabase(async (url) => {
        await seedSampleEntries(url, { today: FIXED_TODAY });

        const { areas, tags, entries, entryTags } = await readOwnedRecords(url, demoAccountEmail);

        const personal = areas.find((area) => area.name === DEFAULT_PERSONAL_AREA_NAME);
        expect(personal?.isProtected).toBe(true);
        expect(areas.some((area) => area.name === DEFAULT_WORK_AREA_NAME)).toBe(true);
        expect(areas.some((area) => area.name.length >= 35)).toBe(true);
        expect(areas.length).toBeGreaterThanOrEqual(5);

        expect(tags.length).toBeGreaterThanOrEqual(10);
        expect(tags.filter((tag) => tag.name.length >= 25).length).toBeGreaterThanOrEqual(2);

        const tagCounts = entries.map(
          ({ id }) => entryTags.filter((link) => link.entryId === id).length,
        );
        expect(tagCounts).toContain(0);
        expect(tagCounts).toContain(1);
        expect(Math.max(...tagCounts)).toBeGreaterThanOrEqual(3);
      });
    },
  );

  test(
    "seeds every entry type, status, precision, workflow view, deadline, and closed timestamp",
    seedTestOptions,
    async () => {
      await withMigratedDatabase(async (url) => {
        await seedSampleEntries(url, { today: FIXED_TODAY });

        const { entries } = await readOwnedRecords(url, demoAccountEmail);

        expect(new Set(entries.map((entry) => entry.type))).toEqual(
          new Set(["task", "event", "note"]),
        );
        expect(new Set(entries.map((entry) => entry.status))).toEqual(
          new Set(["open", "waiting", "someday", "done", "dropped"]),
        );

        // Date precisions & wall-clock time
        expect(entries.some((entry) => entry.datePrecision === "day")).toBe(true);
        expect(entries.some((entry) => entry.datePrecision === "month")).toBe(true);
        expect(entries.some((entry) => entry.dateValue === null)).toBe(true);
        expect(entries.some((entry) => entry.time !== null)).toBe(true);

        // Inbox: undated open entries
        expect(entries.some((entry) => entry.status === "open" && entry.dateValue === null)).toBe(
          true,
        );
        expect(entries.some((entry) => entry.title.length >= 60)).toBe(true);

        // Waiting with deadline
        expect(entries.some((entry) => entry.status === "waiting" && entry.deadline !== null)).toBe(
          true,
        );

        // Closed timestamps on done/dropped
        const closedEntries = entries.filter(
          (entry) => entry.status === "done" || entry.status === "dropped",
        );
        expect(closedEntries.length).toBeGreaterThanOrEqual(3);
        expect(closedEntries.every((entry) => entry.closedAt !== null)).toBe(true);

        // Stale tasks/events (> 7 days overdue) and a note past 7 days that is not stale
        const staleEntries = entries.filter(
          (entry) =>
            computeOverdueSignals({
              type: entry.type,
              status: entry.status,
              date: formatEntryDate(entry.dateValue, entry.datePrecision),
              today: FIXED_TODAY,
            }).isStale,
        );
        expect(staleEntries.length).toBeGreaterThanOrEqual(3);

        const oldNote = entries.find(
          (entry) =>
            entry.type === "note" &&
            entry.status === "open" &&
            entry.dateValue !== null &&
            diffCalendarDays(FIXED_TODAY, entry.dateValue) > STALE_DAYS_THRESHOLD,
        );
        expect(oldNote).toBeDefined();
        if (oldNote === undefined) {
          throw new Error("Expected an open note dated more than STALE_DAYS_THRESHOLD days ago");
        }
        expect(
          computeOverdueSignals({
            type: oldNote.type,
            status: oldNote.status,
            date: formatEntryDate(oldNote.dateValue, oldNote.datePrecision),
            today: FIXED_TODAY,
          }).isStale,
        ).toBe(false);

        // Future Log: beyond the horizon (next year)
        const horizonLimit = addCalendarMonths(FIXED_TODAY, FUTURE_LOG_HORIZON_MONTHS);
        expect(
          entries.some(
            (entry) => entry.dateValue !== null && entry.dateValue.slice(0, 7) > horizonLimit,
          ),
        ).toBe(true);
      });
    },
  );

  test(
    "refuses a database holding another account and writes nothing",
    seedTestOptions,
    async () => {
      await withMigratedDatabase(async (url) => {
        await addOtherAccount(url);
        const before = await readOwnedRecords(url, otherAccountEmail);

        await expect(seedSampleEntries(url, { today: FIXED_TODAY })).rejects.toThrow(
          allowOtherAccountsFlag,
        );

        expect((await readOwnedRecords(url, demoAccountEmail)).accounts).toBe(0);
        expect(await readOwnedRecords(url, otherAccountEmail)).toEqual(before);
      });
    },
  );

  test(
    "with the flag, seeds beside another account and leaves its records alone",
    seedTestOptions,
    async () => {
      await withMigratedDatabase(async (url) => {
        await addOtherAccount(url);
        const before = countsOf(await readOwnedRecords(url, otherAccountEmail));

        await seedSampleEntries(url, { allowOtherAccounts: true, today: FIXED_TODAY });
        await seedSampleEntries(url, { allowOtherAccounts: true, today: FIXED_TODAY });

        expect(countsOf(await readOwnedRecords(url, otherAccountEmail))).toEqual(before);
        expect((await readOwnedRecords(url, demoAccountEmail)).accounts).toBe(1);
      });
    },
  );
});
