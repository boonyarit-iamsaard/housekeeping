import * as z from "zod";

export const trimmedNameSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(100));
