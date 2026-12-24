"use client";

// Keeps a part-filled form on the person's own phone or computer, so they can stop and carry on later.
// Nothing here is sent to us. It goes when the form is sent, when they start again, or after a few days.

export type Values = Record<string, string>;
export type Draft = { values: Values; step: string; until: number };

const PREFIX = "ac-draft:";
const DAY = 86400_000;

/** Removes drafts that have passed their date, whichever form they came from. */
function sweep() {
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith(PREFIX)) continue;
    try {
      if ((JSON.parse(localStorage.getItem(k)!) as Draft).until > Date.now()) continue;
    } catch {}
    localStorage.removeItem(k);
  }
}

export function readDraft(id: string): Draft | null {
  try {
    sweep();
    const raw = localStorage.getItem(PREFIX + id);
    const d = raw ? (JSON.parse(raw) as Draft) : null;
    return d && typeof d.values === "object" ? d : null;
  } catch {
    return null; // private browsing, or storage switched off
  }
}

export function writeDraft(id: string, step: string, values: Values, days = 7) {
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify({ values, step, until: Date.now() + days * DAY } satisfies Draft));
  } catch {}
}

/** Forgets one form, or every form whose id starts with "app-" when given "app-*". */
export function clearDraft(id: string) {
  try {
    if (!id.endsWith("*")) return localStorage.removeItem(PREFIX + id);
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX + id.slice(0, -1))) localStorage.removeItem(k);
  } catch {}
}
