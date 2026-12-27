"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { Result } from "@/app/connect/actions";
import { LiquidButton } from "../LiquidButton";
import { cx } from "../ui";
import { installed, useOnPhone } from "./useInstall";
import { rememberPlace } from "./ComeBack";
import { AppIcon, type AppIconName } from "./AppIcon";
import { DoneMark } from "./DoneMark";
import { useLang, useT } from "../Language";
import { say } from "@/lib/i18n/translate";
import { dateLocale, localePath } from "@/lib/i18n/config";

// ---------- short messages at the top of the screen ----------
/** True for something that went wrong. "done" is for a moment worth marking, with the logo's tick drawing itself. */
type ToastKind = boolean | "done";
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function Toasts({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<{ text: string; kind?: ToastKind; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string, kind?: ToastKind) => {
    clearTimeout(timer.current);
    setNow({ text, kind, id: Date.now() });
    timer.current = setTimeout(() => setNow(null), kind === true ? 6000 : kind ? 4200 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        {now ? (
          <p key={now.id} className={cx("cx-shade flex max-w-[26rem] items-center gap-2.5 rounded-[1.4rem] px-4 py-3 text-[15px] font-medium shadow-xl", now.kind === true ? "bg-alarm text-white" : "bg-navy-900 text-white dark:bg-pick")}>
            {now.kind === "done" ? <DoneMark id={`toast:${now.id}`} size={40} /> : <span className={cx("inline-flex shrink-0", now.kind !== true && "draw-tick text-lime-400")}><AppIcon name={now.kind ? "alert" : "tick"} size={19} /></span>}
            {now.text}
          </p>
        ) : null}
      </div>
    </ToastCtx.Provider>
  );
}

/** Runs one of the app's actions: shows what went wrong, or moves on to where it says. */
export function useAct() {
  const t = useT();
  const [busy, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const act = useCallback(
    (run: () => Promise<Result>, done?: () => void) =>
      start(async () => {
        let r: Result;
        try {
          r = await run();
        } catch (e) {
          // Moving to another page also arrives here, and must carry on.
          if (typeof (e as { digest?: string })?.digest === "string" && (e as { digest: string }).digest.startsWith("NEXT_")) throw e;
          r = { ok: false, error: navigator.onLine ? say("Something went wrong. Please try again.") : say("You’re offline. Please try again when you have signal.") };
        }
        if (!r.ok) return toast(t(r.error, r.vars), true);
        if (r.message) toast(t(r.message, r.vars));
        done?.();
        if (r.go?.startsWith("http")) {
          rememberPlace();
          window.location.assign(r.go);
        } else if (r.go && r.swap) router.replace(r.go);
        else if (r.go) router.push(r.go);
        else router.refresh();
      }),
    [router, toast, t],
  );
  return { busy, act };
}

const tones = { lime: "btn-lime", navy: "btn-navy", white: "btn-white", line: "btn-line", red: "btn-red", light: "btn-line-light" };
export function Btn({ tone = "navy", sm, busy, icon, className, children, ...rest }: { tone?: keyof typeof tones; sm?: boolean; busy?: boolean; icon?: AppIconName } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} disabled={busy || rest.disabled} className={cx("btn", tones[tone], sm && "btn-sm", className)}>
      {busy ? <Spinner /> : icon ? <AppIcon name={icon} size={sm ? 17 : 20} /> : null}
      {children}
    </button>
  );
}
export function Spinner() {
  return <span aria-hidden className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}
/** The full-width liquid button, for the one main thing on a screen. */
export function MainButton({ busy, children, ...rest }: { busy?: boolean; children: ReactNode; variant?: "lime" | "navy" | "white"; type?: "button" | "submit"; onClick?: () => void; disabled?: boolean; href?: string; icon?: "arrowUpRight" | "tick" | "arrowRight"; "data-guide"?: string }) {
  return (
    <LiquidButton size="lg" className="liquid-wide" iconNode={busy ? <Spinner /> : undefined} {...rest} disabled={busy || rest.disabled}>
      {children}
    </LiquidButton>
  );
}

/** A button for one action, with an optional "are you sure?" first. */
export function ActionButton({ run, sure, children, ...rest }: { run: () => Promise<Result>; sure?: { title: string; text: string; yes: string }; children: ReactNode } & Parameters<typeof Btn>[0]) {
  const t = useT();
  const { busy, act } = useAct();
  const [ask, setAsk] = useState(false);
  return (
    <>
      <Btn {...rest} busy={busy && !ask} onClick={() => (sure ? setAsk(true) : act(run))}>
        {children}
      </Btn>
      {sure ? (
        <Sheet open={ask} close={() => setAsk(false)} title={sure.title}>
          <p className="text-[16px] leading-relaxed text-fg/75">{sure.text}</p>
          <div className="mt-6 grid gap-2.5">
            <Btn tone="red" busy={busy} onClick={() => act(run, () => setAsk(false))}>{sure.yes}</Btn>
            <Btn tone="line" onClick={() => setAsk(false)}>{t("Go back")}</Btn>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

/** A panel that slides up from the bottom of the screen. */
export function Sheet({ open, close, title, children }: { open: boolean; close: () => void; title: string; children: ReactNode }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The browser picks the close button, which on iPhone draws a ring round it. Start at the panel itself, unless a box asked for the cursor.
      if (document.activeElement?.hasAttribute("data-close")) d.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={ref} tabIndex={-1} aria-label={title} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === ref.current) close(); }} className="cx-shade fixed inset-0 z-[70] m-0 h-full max-h-none w-full max-w-none bg-transparent !outline-none backdrop:bg-navy-950/45 dark:backdrop:bg-black/60">
      <div onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="flex h-full items-end justify-center">
        <div className="cx-sheet no-scrollbar max-h-[90svh] w-full max-w-[480px] overflow-y-auto rounded-t-[2.2rem] bg-sheet px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-3 text-fg">
          <span className="mx-auto block h-1.5 w-11 rounded-full bg-fg/15 dark:bg-fg/35" />
          <div className="mb-4 mt-4 flex items-start justify-between gap-4">
            <h2 className="text-[23px] font-semibold leading-tight text-fg">{title}</h2>
            <button type="button" data-close onClick={close} aria-label={t("Close")} className="tap inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-fg/[0.07] text-fg">
              <AppIcon name="close" size={19} />
            </button>
          </div>
          {children}
        </div>
      </div>
    </dialog>
  );
}

/** A form that sends itself to one of the app's actions. */
export function ActForm({ action, children, submit, className, onDone, liquid }: { action: (f: FormData) => Promise<Result>; children: ReactNode; submit: string; className?: string; onDone?: () => void; liquid?: boolean }) {
  const { busy, act } = useAct();
  return (
    <form
      noValidate
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        act(() => action(f), onDone);
      }}
    >
      {children}
      <div data-guide="submit" className="mt-6">{liquid ? <MainButton type="submit" busy={busy}>{submit}</MainButton> : <Btn type="submit" busy={busy} className="w-full">{submit}</Btn>}</div>
    </form>
  );
}

export function Field({ label, hint, area, ...rest }: { label: string; hint?: string; area?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `f-${rest.name}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block px-1 text-[14.5px] font-semibold text-fg">{label}</label>
      {area ? <textarea id={id} className="field" {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <input id={id} className="field" {...rest} />}
      {hint ? <p className="mt-1.5 px-1 text-[13.5px] leading-snug text-fg/60">{hint}</p> : null}
    </div>
  );
}

/** Choices shown as pills. Works inside a form through hidden boxes. */
export function Chips({ name, options, value, onChange, many, guide }: { guide?: string; name?: string; options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; many?: boolean }) {
  return (
    <div data-guide={guide} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(many ? (on ? value.filter((x) => x !== o.value) : [...value, o.value]) : [o.value])} className={cx("tap inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium transition-colors", on ? "bg-pick text-white" : "bg-card text-fg ring-1 ring-fg/10 dark:ring-fg/20")}>
            {on && many ? <AppIcon name="tick" size={15} className="text-lime-400" /> : null}
            {o.label}
          </button>
        );
      })}
      {name ? value.map((v) => <input key={v} type="hidden" name={name} value={v} />) : null}
    </div>
  );
}
export function FormChips({ initial, ...rest }: Omit<Parameters<typeof Chips>[0], "value" | "onChange"> & { initial: string[] }) {
  const [v, setV] = useState(initial);
  return <Chips {...rest} value={v} onChange={setV} />;
}

export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cx("relative h-8 w-[3.4rem] shrink-0 rounded-full transition-colors", on ? "bg-lime-500" : "bg-fg/20 dark:bg-fg/35")}>
      <span className={cx("absolute start-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform", on && "translate-x-[1.4rem] rtl:-translate-x-[1.4rem] dark:bg-navy-900")} />
    </button>
  );
}

// ---------- photos ----------
/** Makes a phone photo small enough to send quickly, and drops hidden details such as where it was taken. */
export async function shrink(file: File, max = 1280): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
  } catch {
    return null;
  }
}

export function PhotoButton({ save, children }: { save: (f: FormData) => Promise<Result>; children: ReactNode }) {
  const t = useT();
  const { busy, act } = useAct();
  return (
    <label data-guide="photo" className="tap relative inline-block cursor-pointer rounded-[2.4rem]">
      {children}
      <span className="absolute -bottom-1 -end-1 inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-lime-500 text-navy-900">{busy ? <Spinner /> : <AppIcon name="camera" size={17} />}</span>
      <input
        type="file"
        accept="image/*"
        aria-label={t("Change photo")}
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          act(async () => {
            const small = await shrink(file, 900);
            if (!small) return { ok: false, error: say("We couldn’t open that photo. Please try another one.") };
            const f = new FormData();
            f.set("photo", small, "photo.jpg");
            return save(f);
          });
        }}
      />
    </label>
  );
}

// ---------- staying up to date ----------
/** Asks for the newest version of the screen every few seconds while someone is looking at it. */
export function Live({ every = 15 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    const go = () => { if (document.visibilityState === "visible" && navigator.onLine) router.refresh(); };
    const t = setInterval(go, every * 1000);
    document.addEventListener("visibilitychange", go);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", go);
    };
  }, [router, every]);
  return null;
}

/** "That’s 06:00 where you are", for families in another time zone. */
export function YourTime({ at }: { at: string }) {
  const t = useT();
  const text = useOnPhone(() => {
    const f = (timeZone?: string) => new Intl.DateTimeFormat(dateLocale(t.lang), { weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(new Date(at));
    return f() === f("Europe/London") ? "" : f().replace(/[,،]/, "");
  }, "");
  return text ? <span className="block text-[13.5px] opacity-75">{t("UK time. That’s {time} where you are.", { time: text })}</span> : null;
}

/**
 * A link to the website or another site. It must never open inside the installed app, so from there it is
 * handed to the phone's own browser: Android through an "intent" address, iPhone through Safari's.
 */
export function Outside({ href: page, className, children }: { href: string; className?: string; children: ReactNode }) {
  const href = localePath(page, useLang());
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={(e) => {
        const url = new URL(href, window.location.origin);
        if (!url.protocol.startsWith("http") || !installed()) return;
        const ua = navigator.userAgent;
        const rest = url.href.replace(/^https?:\/\//, "");
        const scheme = url.protocol.replace(":", "");
        if (/android/i.test(ua)) {
          e.preventDefault();
          window.location.href = `intent://${rest.replace(/#/g, "%23")}#Intent;scheme=${scheme};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
        } else if (Number(ua.match(/iPhone OS (\d+)/)?.[1]) >= 17) {
          e.preventDefault();
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full address, opened in Safari
          window.location.href = `x-safari-${url.href}`;
        }
      }}
    >
      {children}
    </a>
  );
}
