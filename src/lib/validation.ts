import { isValidPhoneNumber, parsePhoneNumber } from "libphonenumber-js";
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;

export function clean(v: unknown, max = 500): string {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

export function cleanMultiline(v: unknown, max = 3000): string {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
}

export type FieldErrors = Record<string, string>;

/** Returns the number in +44 7700 900123 form, or null if it is not a real number. */
export function normalisePhone(p: string): string | null {
  try {
    if (!p || !isValidPhoneNumber(p)) return null;
    return parsePhoneNumber(p).formatInternational();
  } catch {
    return null;
  }
}
