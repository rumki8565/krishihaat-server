import { HttpError } from "./httpError";

// reads an optional filter such as ?status=open ("all" or empty means no filter)
export function parseOptionalEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  name: string,
): T | undefined {
  if (value === undefined || value === "" || value === "all") {
    return undefined;
  }
  if (
    typeof value !== "string" ||
    !(allowed as readonly string[]).includes(value)
  ) {
    throw new HttpError(400, `${name} must be one of: ${allowed.join(", ")}`);
  }
  return value as T;
}
