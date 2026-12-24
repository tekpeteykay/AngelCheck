"use client";

import { useEffect } from "react";
import { clearDraft } from "./draft";

/** Put on a page that means the form is finished with, such as the thank-you page after paying. */
export function ForgetDraft({ id }: { id: string }) {
  useEffect(() => clearDraft(id), [id]);
  return null;
}
