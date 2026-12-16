import type { z } from "zod";

/**
 * Validates `value` against `schema` and returns the typed result.
 *
 * On failure it throws a plain Error carrying `message`, because that text is what the user
 * sees in the failed agent's card. The detailed Zod issues go to the server log only.
 */
export function validate<S extends z.ZodType>(schema: S, value: unknown, message: string): z.infer<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  console.error(`[validate] ${message}`, result.error.issues);
  throw new Error(message);
}
