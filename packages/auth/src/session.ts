import type { Auth } from "./config.ts";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export interface Session {
  id: string;
  expiresAt: Date;
  user: SessionUser;
}

/**
 * Resolves the session a request's cookies identify, or null when the request
 * carries no valid session.
 */
export async function resolveSession(auth: Auth, headers: Headers): Promise<Session | null> {
  const resolved = await auth.api.getSession({ headers });
  if (!resolved) {
    return null;
  }
  return {
    id: resolved.session.id,
    expiresAt: resolved.session.expiresAt,
    user: {
      id: resolved.user.id,
      email: resolved.user.email,
      name: resolved.user.name,
    },
  };
}
