"use client";

import { useState } from "react";
import { addNote, checkNote } from "@/app/connect/actions";
import { useT } from "../Language";
import { Btn, Chips, MainButton, Sheet, useAct } from "./client";

/** Visitor: anything they forgot to say when they finished the visit. */
export function AddNote({ id }: { id: string }) {
  const t = useT();
  const { busy, act } = useAct();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("family");
  const [text, setText] = useState("");
  const [worried, setWorried] = useState(false);
  const office = to === "office";
  const shut = () => { setOpen(false); setText(""); setWorried(false); setTo("family"); };
  return (
    <>
      <Btn data-guide="note" tone="line" icon="pencil" className="w-full" onClick={() => setOpen(true)}>{t("Add a note")}</Btn>
      <Sheet open={open} close={() => setOpen(false)} title={t("Forgot something?")}>
        <p className="mb-2.5 px-1 text-[15px] font-semibold text-fg">{t("Who is it for?")}</p>
        <Chips options={[{ value: "family", label: t("The family") }, { value: "office", label: t("Only the office") }]} value={[to]} onChange={(x) => { setTo(x[0]); setWorried(false); }} />
        <textarea aria-label={t("Your note")} value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} placeholder={office ? t("Anything we should know?") : t("What would you like to add?")} className="field mt-4 !min-h-32" />
        {office ? <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 px-1 text-[15px] font-medium text-fg"><input type="checkbox" checked={worried} onChange={(e) => setWorried(e.target.checked)} className="h-6 w-6 shrink-0 accent-danger" /> {t("I’m worried about something")}</label> : null}
        <p className="mt-2 px-1 text-[14px] text-fg/65">{office ? t("The family won’t see this.") : t("The office may read it first. Then the family sees it with your update.")}</p>
        <div className="mt-5"><MainButton variant="navy" icon="tick" busy={busy} disabled={text.trim().length < 5} onClick={() => act(() => addNote(id, text, !office, worried), shut)}>{t("Send note")}</MainButton></div>
      </Sheet>
    </>
  );
}

/** Office: a note added after the visit. In English only, like all office screens. */
export function NoteToCheck({ id, text, when, state, original, by, family, ready }: { id: string; text: string; when: string; state: "waiting" | "shared" | "office"; original: string | null; by: string | null; family: string; /** The visit update has been shared, so this can be too. */ ready: boolean }) {
  const { busy, act } = useAct();
  const [words, setWords] = useState(text);
  if (state !== "waiting")
    return (
      <section className={state === "office" ? "rounded-[1.7rem] bg-warn p-5 text-warn-fg" : "mist-lime rounded-[1.7rem] p-5 text-fg"}>
        <h2 className="text-[16.5px] font-semibold">{state === "office" ? "Added later, for the office only" : "Added later, shared with the family"}</h2>
        <p className="mt-2 whitespace-pre-line break-words text-[16px] leading-relaxed">{text}</p>
        <p className="mt-2 text-[14px] opacity-80">{when}{by ? `. ${state === "office" ? "Kept for the office" : "Shared"} by ${by}` : ""}.</p>
        {original ? <details className="mt-3 rounded-2xl bg-card/75 p-4"><summary className="cursor-pointer text-[15px] font-semibold">What the visitor first wrote</summary><p className="mt-2 whitespace-pre-line text-[15.5px] leading-relaxed">{original}</p></details> : null}
      </section>
    );
  return (
    <section className="glass rounded-[2rem] p-5">
      <h2 className="text-[19px] font-semibold text-fg">A note added later</h2>
      <p className="mb-4 mt-1 text-[15px] leading-snug text-fg/70">{when}. {ready ? `${family} sees this once you share it. Change any words that need it.` : "Share the visit update first, then you can share this."}</p>
      <textarea aria-label="Note for the family" value={words} onChange={(e) => setWords(e.target.value)} maxLength={1500} className="field !min-h-28" />
      <div className="mt-4 space-y-2.5">
        {ready ? <MainButton variant="navy" icon="tick" busy={busy} onClick={() => act(() => checkNote(id, words, true))}>Share with family</MainButton> : null}
        <Btn tone="line" className="w-full" busy={busy} onClick={() => act(() => checkNote(id, words, false))}>Keep it for the office</Btn>
      </div>
    </section>
  );
}
