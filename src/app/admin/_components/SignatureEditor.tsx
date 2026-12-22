"use client";

import { useState, useTransition } from "react";
import { SIGNATURE_LOGO, signatureHtml, signatureText, type Signature } from "@/lib/signature";
import { saveMySignature } from "../signature-actions";
import { btnGhost, btnLime, card, label } from "./bits";

type Message = { tone: "ok" | "error"; text: string };

/** Copies formatted HTML. The copy event works in every browser and doesn't need clipboard permission. */
function copyRich(html: string, text: string) {
  let done = false;
  const onCopy = (e: ClipboardEvent) => {
    e.preventDefault();
    e.clipboardData?.setData("text/html", html);
    e.clipboardData?.setData("text/plain", text);
    done = true;
  };
  document.addEventListener("copy", onCopy);
  document.execCommand("copy");
  document.removeEventListener("copy", onCopy);
  return done;
}

export function SignatureEditor({ initial, saved, canSave, addresses, base, region }: { initial: Signature; saved: boolean; canSave: boolean; addresses: string[]; base: string; region: string }) {
  const [s, setS] = useState(initial);
  const [stored, setStored] = useState(saved ? JSON.stringify(initial) : "");
  const [msg, setMsg] = useState<Message | null>(null);
  const [busy, start] = useTransition();
  const set = (patch: Partial<Signature>) => {
    setS({ ...s, ...patch });
    setMsg(null);
  };
  const dirty = JSON.stringify(s) !== stored;
  const local = /\/\/(localhost|127\.|192\.168\.)/.test(base);

  const save = () =>
    start(async () => {
      const r = await saveMySignature(s);
      if (!r.ok) return setMsg({ tone: "error", text: r.error });
      setS(r.signature);
      setStored(JSON.stringify(r.signature));
      setMsg({ tone: "ok", text: "Saved. Now press Copy signature and paste it into Gmail again, because Gmail keeps the old one until you do." });
    });

  const copy = () => {
    if (!s.name.trim() || !s.title.trim()) return setMsg({ tone: "error", text: "Add your name and job title first." });
    const ok = copyRich(signatureHtml(s, { base, region }), signatureText(s, base));
    setMsg(ok ? { tone: "ok", text: "Copied. Now paste it into Gmail." } : { tone: "error", text: "Your browser blocked the copy. Try again in Chrome or Edge." });
  };

  const shown = { ...s, name: s.name.trim() || "Your name", title: s.title.trim() || "Your job title" };
  const preview = (dark: boolean) => ({ __html: signatureHtml(shown, { base, region, logo: SIGNATURE_LOGO, dark }) });

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <form
        className={`${card} space-y-4`}
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save();
          else copy();
        }}
      >
        <label className={label}>Full name<input value={s.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} required autoComplete="name" className="field mt-1.5" /></label>
        <label className={label}>Job title<input value={s.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} required autoComplete="organization-title" className="field mt-1.5" /></label>
        <label className={label}>Email address
          <select value={s.email} onChange={(e) => set({ email: e.target.value })} className="field mt-1.5">
            {addresses.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label className={label}>Work phone (optional)<input value={s.phone} onChange={(e) => set({ phone: e.target.value })} type="tel" maxLength={30} autoComplete="off" className="field mt-1.5" /></label>
        <label className="flex cursor-pointer items-start gap-2.5 text-[14px] text-navy-900/80">
          <input type="checkbox" checked={s.emergency} onChange={(e) => set({ emergency: e.target.checked })} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer" />
          Add the line saying AngelCheck is not an emergency service
        </label>
        <div className="flex flex-wrap gap-2 pt-1">
          {canSave ? <button type="submit" disabled={busy || !dirty} className={`${btnGhost} cursor-pointer disabled:cursor-default disabled:opacity-50`}>{busy ? "Saving…" : dirty ? "Save" : "Saved"}</button> : null}
          <button type="button" onClick={copy} className={`${btnLime} cursor-pointer`}>Copy signature</button>
        </div>
        <p role="status" className={`text-[14px] font-medium ${msg?.tone === "error" ? "text-[#9b1c1f]" : "text-navy-900"}`}>{msg?.text}</p>
        {local ? <p className="text-[13px] text-navy-900/70">You’re on the test copy of the site. Copy your real signature from the live website, or the logo won’t show in emails.</p> : null}
      </form>
      <div className="min-w-0 space-y-4">
        <div className={`${card} overflow-x-auto`}>
          <p className="mb-4 text-[13px] text-navy-900/65">In a light inbox</p>
          <div dangerouslySetInnerHTML={preview(false)} />
        </div>
        <div className="overflow-x-auto rounded-[1.25rem] bg-[#1b1c1f] p-5 sm:p-6">
          <p className="mb-4 text-[13px] text-white/70">In a dark inbox (approximate)</p>
          <div dangerouslySetInnerHTML={preview(true)} />
        </div>
        <p className="text-[14px] text-navy-900/75">
          <strong className="text-navy-900">Changing your details here doesn’t update Gmail.</strong> After any change, copy the signature and paste it into Gmail again.
        </p>
      </div>
    </div>
  );
}
