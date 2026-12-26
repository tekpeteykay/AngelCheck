"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { askForCode, demoSignIn, signIn, signInWithAuthenticator } from "@/app/connect/actions";
import { MainButton, Outside } from "./client";
import { forgetPush } from "./PushToggle";
import { useT } from "../Language";
import { withParts } from "./parts";


export function SignIn({ ready, demo, computer }: { ready: boolean; demo: boolean; /** Only the office and organisations can go on from here. */ computer?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [step, setStep] = useState<"email" | "code" | "authenticator">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => void forgetPush(), []);

  const trouble = t("We couldn’t reach AngelCheck. Please check your signal and try again.");

  const send = () =>
    start(async () => {
      setError("");
      try {
        const r = await askForCode(email);
        if (!r.ok) return setError(t(r.error));
        setNote(r.code ? t("Test code: {code}", { code: r.code }) : "");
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
        } else setError(t(r.error));
      } catch {
        setError(trouble);
      }
    });

  if (!ready)
    return (
      <div className="glass-clear glass-deep rounded-[2.2rem] p-6">
        <h1 className="text-[28px] font-semibold leading-tight">{t("Nearly ready")}</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-white/85">{t("AngelCheck Connect is being set up. Please come back soon.")}</p>
      </div>
    );
  return (
    <div className="glass-clear glass-deep cx-in rounded-[2.2rem] p-6">
      {step === "email" ? (
        <form noValidate className="cx-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <h1 className="text-[31px] font-semibold leading-[1.12]">{computer ? t("Office and organisation sign-in") : t("Someone you love, in good company.")}</h1>
          <p className="mt-2.5 text-[16px] leading-relaxed text-white/85">{computer ? t("Use the email address our team has for you.") : t("Book visits, see how they’re going, and stay close from anywhere.")}</p>
          <div data-guide="email" className="mt-5">
            <label htmlFor="email" className="mb-1.5 block px-1 text-[14.5px] font-semibold">{t("Your email")}</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" dir="ltr" aria-invalid={!!error} className="field" />
          </div>
          {error ? <p role="alert" className="mt-3 rounded-2xl bg-[#8f1d22]/85 px-4 py-2.5 text-[14.5px]">{error}</p> : null}
          <div className="mt-4"><MainButton type="submit" busy={busy}>{t("Continue")}</MainButton></div>
          <p className="mt-4 text-center text-[13.5px] leading-snug text-white/80">{withParts(computer ? t("See our [privacy notice].") : t("New here? This makes your account too. See our [privacy notice]."), (words) => <Outside href="/legal/privacy-policy" className="font-semibold underline">{words}</Outside>)}</p>
        </form>
      ) : (
        <form noValidate className="cx-in" onSubmit={(e) => { e.preventDefault(); check(code); }}>
          <h1 className="text-[28px] font-semibold leading-tight">{step === "code" ? t("Check your email") : t("One more step")}</h1>
          <p className="mt-2 text-[16px] leading-relaxed text-white/85">{step === "code" ? withParts(t("We sent a 6-digit code to [{email}]. Look in your spam folder too.", { email }), (words) => <strong dir="ltr" className="break-all">{words}</strong>) : t("Type the 6-digit code from your authenticator app.")}</p>
          {note ? <p className="mt-3 rounded-2xl bg-lime-500 px-4 py-2 text-[15px] font-semibold text-navy-900">{note}</p> : null}
          <label htmlFor="code" className="sr-only">{t("6-digit code")}</label>
          <input
            id="code"
            key={step}
            autoFocus
            dir="ltr"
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
          <div className="mt-4"><MainButton type="submit" busy={busy} disabled={code.length < 6}>{t("Sign in")}</MainButton></div>
          <div className="mt-2 flex justify-between text-[14.5px] font-semibold">
            <button type="button" className="min-h-11 px-1" onClick={() => { setStep("email"); setError(""); }}>{t("Change email")}</button>
            {step === "code" ? <button type="button" className="min-h-11 px-1" disabled={busy} onClick={send}>{t("Send a new code")}</button> : null}
          </div>
        </form>
      )}
      {demo && step === "email" ? (
        <div className="mt-4 border-t border-white/20 pt-4">
          <p className="mb-2 text-[13.5px] text-white/80">{t("Just trying it out? Look around as:")}</p>
          <div className="grid grid-cols-3 gap-2">
            {[[t("Family"), "sarah@example.com"], [t("Visitor"), "amara@example.com"], [t("Office"), "office@example.com"], ["Organisation", "alex@example.com"]].map(([label, who]) => (
              <button key={who} type="button" disabled={busy} onClick={() => start(() => demoSignIn(who))} className="btn btn-sm btn-line-light">{label}</button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
