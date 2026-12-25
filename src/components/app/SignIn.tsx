"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { askForCode, demoSignIn, signIn, signInWithAuthenticator } from "@/app/connect/actions";
import { MainButton, Outside } from "./client";

const trouble = "We couldn’t reach AngelCheck. Please check your signal and try again.";

export function SignIn({ ready, demo }: { ready: boolean; demo: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [step, setStep] = useState<"email" | "code" | "authenticator">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const send = () =>
    start(async () => {
      setError("");
      try {
        const r = await askForCode(email);
        if (!r.ok) return setError(r.error);
        setNote(r.code ? `Test code: ${r.code}` : "");
        setCode("");
        setStep("code");
      } catch {
        setError(trouble);
      }
    });
  const check = (typed: string) =>
    start(async () => {
      setError("");
      try {
        const r = step === "authenticator" ? await signInWithAuthenticator(email, ticket, typed) : await signIn(email, typed);
        if (r.ok) return router.replace(r.go);
        setCode("");
        if ("needsApp" in r) {
          setTicket(r.needsApp);
          setStep("authenticator");
        } else setError(r.error);
      } catch {
        setError(trouble);
      }
    });

  if (!ready)
    return (
      <div className="glass-clear glass-deep rounded-[2.2rem] p-6">
        <h1 className="text-[28px] font-semibold leading-tight">Nearly ready</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-white/85">AngelCheck Connect is being set up. Please come back soon.</p>
      </div>
    );
  return (
    <div className="glass-clear glass-deep cx-in rounded-[2.2rem] p-6">
      {step === "email" ? (
        <form noValidate className="cx-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <h1 className="text-[31px] font-semibold leading-[1.12]">Someone you love, in good company.</h1>
          <p className="mt-2.5 text-[16px] leading-relaxed text-white/85">Book visits, see how they’re going, and stay close from anywhere.</p>
          <div className="mt-5">
            <label htmlFor="email" className="mb-1.5 block px-1 text-[14.5px] font-semibold">Your email</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" aria-invalid={!!error} className="field" />
          </div>
          {error ? <p role="alert" className="mt-3 rounded-2xl bg-[#8f1d22]/85 px-4 py-2.5 text-[14.5px]">{error}</p> : null}
          <div className="mt-4"><MainButton type="submit" busy={busy}>Continue</MainButton></div>
          <p className="mt-4 text-center text-[13.5px] leading-snug text-white/80">New here? This makes your account too. See our <Outside href="/legal/privacy-policy" className="font-semibold underline">privacy notice</Outside>.</p>
        </form>
      ) : (
        <form noValidate className="cx-in" onSubmit={(e) => { e.preventDefault(); check(code); }}>
          <h1 className="text-[28px] font-semibold leading-tight">{step === "code" ? "Check your email" : "One more step"}</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-white/85">{step === "code" ? <>We sent a 6-digit code to <strong className="break-all">{email}</strong>. Look in your spam folder too.</> : "Type the 6-digit code from your authenticator app."}</p>
          {note ? <p className="mt-3 rounded-2xl bg-lime-500 px-4 py-2 text-[15px] font-semibold text-navy-900">{note}</p> : null}
          <label htmlFor="code" className="sr-only">6-digit code</label>
          <input
            id="code"
            key={step}
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            aria-invalid={!!error}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(v);
              if (v.length === 6 && !busy) check(v);
            }}
            className="field mt-5 !text-center !text-[30px] font-semibold tracking-[0.35em] tabular-nums"
          />
          {error ? <p role="alert" className="mt-3 rounded-2xl bg-[#8f1d22]/85 px-4 py-2.5 text-[14.5px]">{error}</p> : null}
          <div className="mt-4"><MainButton type="submit" busy={busy} disabled={code.length < 6}>Sign in</MainButton></div>
          <div className="mt-2 flex justify-between text-[14.5px] font-semibold">
            <button type="button" className="min-h-11 px-1" onClick={() => { setStep("email"); setError(""); }}>Change email</button>
            {step === "code" ? <button type="button" className="min-h-11 px-1" disabled={busy} onClick={send}>Send a new code</button> : null}
          </div>
        </form>
      )}
      {demo && step === "email" ? (
        <div className="mt-4 border-t border-white/20 pt-4">
          <p className="mb-2 text-[13.5px] text-white/80">Just trying it out? Look around as:</p>
          <div className="grid grid-cols-3 gap-2">
            {[["Family", "sarah@example.com"], ["Visitor", "amara@example.com"], ["Office", "office@example.com"]].map(([label, who]) => (
              <button key={who} type="button" disabled={busy} onClick={() => start(() => demoSignIn(who))} className="btn btn-sm btn-line-light">{label}</button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
