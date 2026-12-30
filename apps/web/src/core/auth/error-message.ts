export interface AuthErrorShape {
  status?: number;
  code?: string;
  message?: string;
  statusText?: string;
}

const AUTH_CODE_MESSAGES: Readonly<Record<string, string>> = {
  INVALID_EMAIL_OR_PASSWORD: "Invalid email or password.",
  INVALID_PASSWORD: "Invalid email or password.",
  INVALID_EMAIL: "Please enter a valid email address.",
  PASSWORD_TOO_SHORT: "Password is too short.",
  PASSWORD_TOO_LONG: "Password is too long.",
  USER_ALREADY_EXISTS: "An account with that email already exists.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with that email already exists.",
};

/**
 * Maps an auth client error to a plain user-facing message without exposing
 * raw HTTP status text or server details.
 */
export function getAuthErrorMessage(error: Readonly<AuthErrorShape>, fallback: string): string {
  if (error.status !== undefined && error.status >= 500) {
    return fallback;
  }
  if (error.status === 429) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (error.code !== undefined) {
    const known = AUTH_CODE_MESSAGES[error.code];
    if (known !== undefined) {
      return known;
    }
  }
  if (error.status === 401) {
    return "Invalid email or password.";
  }
  return fallback;
}
