// Small readers for response bodies. The RBAC service's response shapes are only partly pinned down by the Postman
// collection, so feature api.ts files read fields through these and accept snake_case or camelCase.

export type Raw = Record<string, unknown>;

export const isObject = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);

/** The first non-empty string among the given keys. */
export function pickString(o: Raw, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v !== "") return v;
  }
  return undefined;
}

/** The first boolean among the given keys. */
export function pickBool(o: Raw, ...keys: string[]): boolean | undefined {
  for (const k of keys) if (typeof o[k] === "boolean") return o[k] as boolean;
  return undefined;
}

/** A list body, or the first array found under one of the given keys of an object body. */
export function asList(body: unknown, ...keys: string[]): unknown[] {
  if (Array.isArray(body)) return body;
  if (isObject(body)) {
    for (const k of [...keys, "items", "data", "results"]) if (Array.isArray(body[k])) return body[k] as unknown[];
  }
  return [];
}

export const byText = <T>(get: (x: T) => string) => (a: T, b: T) => get(a).localeCompare(get(b));
