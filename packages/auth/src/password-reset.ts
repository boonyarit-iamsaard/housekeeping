import { accounts, sessions, users } from "@housekeeping/database/auth";
import type { Database } from "@housekeeping/database/connection";
import type { Result } from "@housekeeping/domain/result";
import { err, ok } from "@housekeeping/domain/result";
import { and, eq } from "drizzle-orm";
import type { Auth } from "./config.ts";

const CREDENTIAL_PROVIDER_ID = "credential";

export interface ResetPasswordInput {
  auth: Auth;
  db: Database;
  email: string;
  password: string;
}

export type ResetPasswordError =
  | { code: "account-not-found" }
  | { code: "password-too-short" }
  | { code: "password-too-long" };

/**
 * Sets a new password for the account an email identifies and ends every
 * session it held, so the owner can recover from a lockout without an emailed
 * reset flow.
 */
export async function resetPassword({
  auth,
  db,
  email,
  password,
}: Readonly<ResetPasswordInput>): Promise<Result<void, ResetPasswordError>> {
  const [credential] = await db
    .select({ userId: users.id })
    .from(users)
    .innerJoin(accounts, eq(accounts.userId, users.id))
    .where(
      and(eq(users.email, email.toLowerCase()), eq(accounts.providerId, CREDENTIAL_PROVIDER_ID)),
    );
  if (!credential) {
    return err({ code: "account-not-found" });
  }
  const { userId } = credential;
  const context = await auth.$context;
  if (password.length < context.password.config.minPasswordLength) {
    return err({ code: "password-too-short" });
  }
  if (password.length > context.password.config.maxPasswordLength) {
    return err({ code: "password-too-long" });
  }
  const hash = await context.password.hash(password);
  await db.transaction(async (tx) => {
    await tx
      .update(accounts)
      .set({ password: hash })
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, CREDENTIAL_PROVIDER_ID)));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
  });
  return ok(undefined);
}
