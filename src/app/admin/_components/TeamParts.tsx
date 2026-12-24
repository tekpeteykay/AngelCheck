"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { copyInvite, inviteMember, resendInvite, saveMember, setMemberAccess, takeBackInvite, type TeamResult } from "../team-actions";
import { btnGhost, btnLime, btnNavy, label } from "./bits";

function useTeam() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [result, setResult] = useState<TeamResult | null>(null);
  const run = (go: () => Promise<TeamResult>, after?: (r: TeamResult) => void) =>
    start(async () => {
      let r: TeamResult;
      try {
        r = await go();
      } catch (e) {
        // Being sent to the sign-in page also arrives here, and must carry on.
        if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
        r = { ok: false, error: "Something went wrong. Please try again." };
      }
      setResult(r);
      after?.(r);
      if (r.ok) router.refresh();
    });
  return { busy, result, setResult, run };
}

function Outcome({ result }: { result: TeamResult | null }) {
  const [copied, setCopied] = useState("");
  if (!result) return null;
  if (!result.ok) return <p role="alert" className="mt-4 rounded-2xl bg-[#fde3e3] px-4 py-3 text-[14px] font-medium text-[#9b1c1f]">{result.error}</p>;
  const { link } = result;
  return (
    <div role="status" className="mt-4 rounded-2xl bg-lime-300 px-4 py-3 text-[14px] font-medium text-navy-900">
      <p>{result.message}</p>
      {link ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <input readOnly value={link} aria-label="Join link" onFocus={(e) => e.target.select()} className="field min-w-0 flex-1 !bg-white !py-2" />
          <button type="button" className={btnNavy} onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(link), () => {})}>{copied === link ? "Copied" : "Copy link"}</button>
        </div>
      ) : null}
    </div>
  );
}

const kinds = [
  { value: "staff", title: "Visitor", text: "Goes on visits. Sees their own visits in the app." },
  { value: "office", title: "Office", text: "Looks after visits, visitors and clients in the app." },
] as const;

function Kinds({ initial, name }: { initial: string; name: string }) {
  return (
    <fieldset>
      <legend className={label}>What will they do?</legend>
      <div className="mt-1.5 grid gap-2.5 sm:grid-cols-2">
        {kinds.map((k) => (
          <label key={k.value} className="cursor-pointer rounded-2xl bg-white p-4 ring-1 ring-navy-900/15 transition hover:ring-navy-900/40 has-[:checked]:bg-navy-900 has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy-700">
            <input type="radio" name={name} value={k.value} defaultChecked={k.value === initial} className="sr-only" />
            <span className="block text-[15.5px] font-semibold">{k.title}</span>
            <span className="mt-0.5 block text-[13.5px] opacity-80">{k.text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What was typed stays put if something needs fixing. */
export function InviteForm({ owner }: { owner: boolean }) {
  const { busy, result, run } = useTeam();
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    run(() => inviteMember(new FormData(form)), (r) => r.ok && form.reset());
  };
  return (
    <form onSubmit={send} className="space-y-4">
      {owner ? <Kinds initial="staff" name="role" /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <label className={label}>Full name<input name="name" required maxLength={80} autoComplete="off" className="field mt-1.5 !py-2.5" /></label>
        <label className={label}>Email<input name="email" type="email" required maxLength={160} autoComplete="off" className="field mt-1.5 !py-2.5" /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={busy} className={`${btnLime} !px-6 !py-3 disabled:opacity-60`}>{busy ? "Sending…" : "Send invite"}</button>
        <p className="text-[13.5px] text-navy-900/70">They add their phone number and the rest themselves when they join.</p>
      </div>
      <Outcome result={result} />
    </form>
  );
}

export type Member = { id: string; name: string; first: string; phone: string; role: "staff" | "office"; state: "off" | "expired" | "invited" | "waiting" | "joined"; checks: string[] };

export function MemberEditor({ m, owner, allChecks }: { m: Member; owner: boolean; allChecks: string[] }) {
  const { busy, result, run } = useTeam();
  const [sure, setSure] = useState<"off" | "back" | null>(null);
  const pending = m.state === "invited" || m.state === "expired";
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(() => saveMember(f));
  };
  return (
    <div>
      <form onSubmit={save} className="space-y-4">
        <input type="hidden" name="id" value={m.id} />
        <div className="grid gap-3 md:grid-cols-2">
          <label className={label}>Name<input name="name" defaultValue={m.name} required maxLength={80} className="field mt-1.5 !py-2.5" /></label>
          <label className={label}>Phone<input name="phone" type="tel" defaultValue={m.phone} className="field mt-1.5 !py-2.5" /></label>
        </div>
        {owner ? <Kinds initial={m.role} name="role" /> : null}
        {m.role === "staff" ? (
          <fieldset>
            <legend className={label}>Checks done</legend>
            <p className="mt-0.5 text-[13px] text-navy-900/70">Families see these, so only tick what you’ve seen proof of.</p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {allChecks.map((c) => <label key={c} className="flex cursor-pointer items-center gap-2 text-[14px]"><input type="checkbox" name="checks" value={c} defaultChecked={m.checks.includes(c)} className="h-4 w-4" /> {c}</label>)}
            </div>
          </fieldset>
        ) : null}
        <button disabled={busy} className={`${btnNavy} disabled:opacity-60`}>Save</button>
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-navy-900/8 pt-4">
        {pending || m.state === "waiting" ? <button type="button" disabled={busy} className={btnLime} onClick={() => run(() => resendInvite(m.id))}>{pending ? "Send invite again" : "Send invite"}</button> : null}
        {m.state === "invited" ? <button type="button" disabled={busy} className={btnGhost} onClick={() => run(() => copyInvite(m.id))}>Get the link</button> : null}
        {pending ? <button type="button" disabled={busy} className={`${btnGhost} ml-auto`} onClick={() => setSure("back")}>Take back invite</button> : null}
        {m.state === "joined" || m.state === "waiting" ? <button type="button" disabled={busy} className={`${btnGhost} ml-auto`} onClick={() => setSure("off")}>Switch off access</button> : null}
        {m.state === "off" ? <button type="button" disabled={busy} className={btnLime} onClick={() => run(() => setMemberAccess(m.id, true))}>Switch access back on</button> : null}
      </div>
      {sure ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-4 text-[14px]">
          <p className="mr-auto">{sure === "off" ? `${m.first} will be signed out straight away.` : `${m.first}’s link will stop working and they’ll leave this list.`}</p>
          <button type="button" className={btnGhost} onClick={() => setSure(null)}>Keep</button>
          <button type="button" disabled={busy} className="cursor-pointer rounded-full bg-[#b42318] px-5 py-2.5 text-[14px] font-semibold text-white" onClick={() => run(() => (sure === "off" ? setMemberAccess(m.id, false) : takeBackInvite(m.id)), () => setSure(null))}>{sure === "off" ? "Yes, switch off" : "Yes, take it back"}</button>
        </div>
      ) : null}
      <Outcome result={result} />
    </div>
  );
}
