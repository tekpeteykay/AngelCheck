"use client";

import { createContext, useContext } from "react";
import type { Content } from "@/lib/cms/defaults";

export type FormsText = Content["forms"];

const Ctx = createContext<FormsText | null>(null);

/** Gives every form on the page its labels, options and messages from the CMS. */
export function FormTextProvider({ value, children }: { value: FormsText; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export type ErrorText = Content["notFound"]["error"];
const ErrCtx = createContext<ErrorText | null>(null);

export function ErrorTextProvider({ value, children }: { value: ErrorText; children: React.ReactNode }) {
  return <ErrCtx.Provider value={value}>{children}</ErrCtx.Provider>;
}

export function useErrorText() {
  return useContext(ErrCtx);
}

export function useFormText(): FormsText {
  const v = useContext(Ctx);
  if (!v) throw new Error("FormTextProvider is missing");
  return v;
}
