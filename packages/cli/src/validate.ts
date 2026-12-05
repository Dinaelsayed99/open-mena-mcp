const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export type NameValidation = { ok: true } | { ok: false; reason: string };

/** A server name must be a kebab-case slug safe for an npm package name and a directory. */
export function validateName(name: string): NameValidation {
  if (name.length === 0) {
    return { ok: false, reason: "name must not be empty" };
  }
  if (name.length > 64) {
    return { ok: false, reason: "name must be at most 64 characters" };
  }
  if (!NAME_PATTERN.test(name)) {
    return {
      ok: false,
      reason: "name must be lowercase kebab-case (letters, digits, dashes; no leading dash)",
    };
  }
  if (name.endsWith("-")) {
    return { ok: false, reason: "name must not end with a dash" };
  }
  return { ok: true };
}

/** Turns a kebab-case server name into a default snake_case tool name. */
export function defaultToolName(name: string): string {
  return name.replace(/-/g, "_") + "_lookup";
}
