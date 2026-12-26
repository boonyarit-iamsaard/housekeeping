function hasCode(value: unknown, code: string): boolean {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if ("code" in value && value.code === code) {
    return true;
  }
  if ("cause" in value) {
    return hasCode(value.cause, code);
  }
  return false;
}

export function isPgUniqueViolation(error: unknown): boolean {
  return hasCode(error, "23505");
}
