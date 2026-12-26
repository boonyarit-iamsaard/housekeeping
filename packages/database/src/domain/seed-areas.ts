import type { Database } from "../connection.ts";
import { areas } from "./domain.schema.ts";

export const DEFAULT_PERSONAL_AREA_NAME = "Personal";
export const DEFAULT_WORK_AREA_NAME = "Work";

/**
 * Idempotently seeds the protected `Personal` Area and the `Work` Area for a
 * newly created user. Safe to call multiple times or concurrently.
 */
export async function seedDefaultAreas(db: Database, userId: string): Promise<void> {
  await db
    .insert(areas)
    .values([
      { userId, name: DEFAULT_PERSONAL_AREA_NAME, isProtected: true },
      { userId, name: DEFAULT_WORK_AREA_NAME, isProtected: false },
    ])
    .onConflictDoNothing();
}
