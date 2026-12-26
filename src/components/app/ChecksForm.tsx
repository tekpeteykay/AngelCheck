"use client";

import { useState, type ReactNode } from "react";
import { saveIdPhoto, sendChecks } from "@/app/connect/vetting-actions";
import { dbsAnswers, labelOf, workRoutes } from "@/lib/app/words";
import { EMAIL_RE, readPhone } from "@/lib/validation";
import type { Values } from "../forms/draft";
import { firstWord, SavedValuesProvider, useSavedValue, useTalk, type TalkStep } from "../forms/useTalk";
import { cx } from "../ui";
import { AppIcon } from "./AppIcon";
import { Btn, Chips, Field, MainButton, Outside, shrink, Spinner, useAct } from "./client";
import { PhoneBox } from "./PhoneBox";
import { PostcodeBox } from "./PostcodeBox";
import { useT } from "../Language";
import { say, type T } from "@/lib/i18n/translate";
import { dateLocale } from "@/lib/i18n/config";
import { withParts } from "./parts";

type Ask = TalkStep & { ask: string; note?: ReactNode; said?: (v: Values) => string; body: ReactNode };
const link = "font-semibold text-fg underline";

/** A referee's phone number or email: pick which, then one box that knows what it's for. */
function RefereeContact({ n, known = "" }: { n: "1" | "2"; known?: string }) {
  const t = useT();
  const name = `ref_contact_${n}`;
  const contact = useSavedValue(name) ?? known;
  const [by, setBy] = useState(useSavedValue(`ref_by_${n}`) || (contact.includes("@") ? "email" : "phone"));
  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 px-1 text-[14.5px] font-semibold text-fg">{t("How can we reach them?")}</p>
        <Chips name={`ref_by_${n}`} options={[{ value: "phone", label: t("Phone") }, { value: "email", label: t("Email") }]} value={[by]} onChange={([x]) => setBy(x)} />
      </div>
      {by === "email" ? <Field name={name} label={t("Their email")} type="email" dir="ltr" inputMode="email" autoCapitalize="none" autoComplete="off" defaultValue={contact.includes("@") ? contact : ""} /> : <PhoneBox name={name} label={t("Their phone number")} autoComplete="off" value={contact.includes("@") ? "" : contact} />}
    </div>
  );
}

const contactCheck = (v: Values, n: string, t: T): Values => {
  const contact = (v[`ref_contact_${n}`] ?? "").trim();
  if (v[`ref_by_${n}`] === "email") return EMAIL_RE.test(contact) ? {} : { [`ref_contact_${n}`]: contact ? t("Please check their email address.") : t("Please add their email.") };
  return readPhone(contact) ? {} : { [`ref_contact_${n}`]: contact ? t("Please check their phone number.") : t("Please add their phone number.") };
};

/** What a new visitor sends for their checks, one small question at a time. Saved on the phone as they go. */
export function ChecksForm({ id, known, photo }: { id: string; known: Values; photo: boolean }) {
  const t = useT();
  const [route, setRoute] = useState(known.work_route);
  const [dbs, setDbs] = useState(known.dbs);
  const [postcode, setPostcode] = useState(known.postcode ?? "");
  const [hasPhoto, setHasPhoto] = useState(photo);
  const { busy, act } = useAct();
  const { busy: adding, act: add } = useAct();
  const need = (v: Values, k: string, text: string, min = 2): Values => ((v[k] ?? "").trim().length < min ? { [k]: text } : {});
  const on = () => setTimeout(() => form.current?.requestSubmit(), 250);

  const referee = (n: "1" | "2"): Ask => ({
    key: `ref${n}`,
    names: [`ref_name_${n}`, `ref_how_${n}`, `ref_by_${n}`, `ref_contact_${n}`],
    ask: n === "1" ? t("Who can tell us about you?") : t("And one more person?"),
    note: n === "1" ? t("A manager, teacher or someone you’ve helped. Not family, please. Ask them first.") : t("Someone different from the first."),
    said: (v) => v[`ref_name_${n}`] ?? "",
    check: (v) => ({ ...need(v, `ref_name_${n}`, t("Please add their name.")), ...need(v, `ref_how_${n}`, t("Please say how they know you.")), ...contactCheck(v, n, t) }),
    body: (
      <>
        <Field name={`ref_name_${n}`} label={t("Their full name")} autoComplete="off" defaultValue={known[`ref_name_${n}`]} />
        <Field name={`ref_how_${n}`} label={t("How they know you")} placeholder={t("My manager at Rosewood Care")} autoComplete="off" defaultValue={known[`ref_how_${n}`]} />
        <RefereeContact n={n} known={known[`ref_contact_${n}`]} />
      </>
    ),
  });

  const steps = (): Ask[] => [
    { key: "name", names: ["legal_name"], ask: t("What’s your full name?"), note: t("As it’s written on your passport or driving licence."), said: (v) => v.legal_name ?? "", check: (v) => need(v, "legal_name", t("Please add your full name.")), body: <Field name="legal_name" label={t("Full name")} autoComplete="name" defaultValue={known.legal_name} /> },
    { key: "birth", names: ["birth"], ask: t("When were you born?"), said: (v) => (v.birth ? new Date(`${v.birth}T12:00:00`).toLocaleDateString(dateLocale(t.lang), { day: "numeric", month: "long", year: "numeric" }) : ""), check: (v) => need(v, "birth", t("Please add your date of birth."), 10), body: <Field name="birth" label={t("Date of birth")} type="date" autoComplete="bday" defaultValue={known.birth} /> },
    {
      key: "home", names: ["address", "postcode"], ask: t("Where do you live?"), said: (v) => [v.address, v.postcode].filter(Boolean).join(", "),
      check: (v) => ({ ...need(v, "address", t("Please add your address."), 5), ...need(v, "postcode", t("Please add your whole postcode."), 5) }),
      body: <><Field name="address" label={t("Street and town")} autoComplete="street-address" defaultValue={known.address} /><PostcodeBox value={postcode} onChange={setPostcode} autoComplete="postal-code" /></>,
    },
    {
      key: "photo", names: ["id_photo"], ask: t("Can you show us your ID?"), note: t("Your passport or driving licence. Only the office can see it, and we delete the photo once you’re approved."),
      said: () => (hasPhoto ? t("Photo added") : ""), check: (): Values => (hasPhoto ? {} : { id_photo: t("Please add a photo of your ID.") }),
      body: (
        <label className={cx("tap flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-[1.6rem] border-2 border-dashed p-5 text-center text-[16px] font-semibold text-fg focus-within:outline-2 focus-within:outline-offset-2", hasPhoto ? "border-lime-600 bg-ok/50" : "border-fg/25 dark:border-fg/40 bg-card/70")}>
          {adding ? <Spinner /> : <AppIcon name={hasPhoto ? "tick" : "camera"} size={26} />}
          {hasPhoto ? t("Photo added. Tap to change it") : t("Take or choose a photo")}
          <input type="file" accept="image/*" className="sr-only" disabled={adding} onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            add(async () => {
              const small = await shrink(file, 1800);
              if (!small) return { ok: false, error: say("We couldn’t open that photo. Please try another one.") };
              const f = new FormData();
              f.set("photo", small, "id.jpg");
              return saveIdPhoto(f);
            }, () => { setHasPhoto(true); setErrors({}); });
          }} />
        </label>
      ),
    },
    {
      key: "work", names: ["work_route"], ask: t("How will you show you can work in the UK?"), note: t("We ask everyone the same thing. We’ll check it with you before your first visit."),
      said: (v) => t(labelOf(workRoutes, v.work_route)), check: (v) => need(v, "work_route", t("Please choose one.")),
      body: <Chips name="work_route" options={workRoutes.map((x) => ({ ...x, label: t(x.label) }))} value={route ? [route] : []} onChange={([x]) => { setRoute(x); on(); }} />,
    },
    {
      key: "share", names: ["share_code"], skip: (v) => v.work_route !== "share", ask: t("What’s your share code?"), note: <>{t("It has 9 letters and numbers and starts with W.")} <Outside href="https://www.gov.uk/prove-right-to-work" className={link}>{t("Get one on GOV.UK")}</Outside></>,
      said: (v) => (v.work_route === "share" ? (v.share_code ?? "") : ""), check: (v): Values => (/^W[A-Z0-9]{8}$/.test((v.share_code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "")) ? {} : { share_code: t("Please check the code. It has 9 letters and numbers and starts with W.") }),
      body: <Field name="share_code" label={t("Share code")} placeholder="W12 345 678" dir="ltr" autoCapitalize="characters" autoComplete="off" defaultValue={known.share_code} />,
    },
    {
      key: "dbs", names: ["dbs"], ask: t("Do you have a DBS certificate?"), note: t("It shows whether someone has a criminal record. We’ll need to see the paper one, so keep it safe."),
      said: (v) => t(labelOf(dbsAnswers, v.dbs)), check: (v) => need(v, "dbs", t("Please choose one.")),
      body: <Chips name="dbs" options={dbsAnswers.map((x) => ({ ...x, label: t(x.label) }))} value={dbs ? [dbs] : []} onChange={([x]) => { setDbs(x); on(); }} />,
    },
    referee("1"),
    referee("2"),
    {
      key: "agreed", names: ["agreed"], ask: t("All set?"),
      body: (
        <>
          <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-card/70 p-4 text-[16px] leading-snug text-fg">
            <input type="checkbox" name="agreed" className="mt-0.5 h-6 w-6 shrink-0 accent-accent" />
            <span>{t("What I’ve told you is true, and my referees know you’ll contact them.")}</span>
          </label>
          <p className="px-1 text-[14.5px] leading-snug text-fg/70">{t("We use these details to check you can safely visit people.")} {withParts(t("See our [privacy notice]."), (words) => <Outside href="/legal/privacy-policy" className={link}>{words}</Outside>)}</p>
        </>
      ),
    },
  ];

  const { form, events, at, last, steps: list, values: v, errors, setErrors, saved, round, next, back, change, finish, restart } = useTalk({ id: `visitor-checks-${id}`, steps, onRestore: (x) => { setRoute(x.work_route ?? ""); setDbs(x.dbs ?? ""); setPostcode(x.postcode ?? ""); } });
  const problems = Object.entries(errors).filter(([k]) => !(k.startsWith("ref_contact_") && v[k.replace("contact", "by")] === "phone")).map(([, text]) => text); // the phone box says what's wrong itself
  const said = list.slice(0, at).filter((s) => !s.skip?.(v) && s.said?.(v)).slice(-2);

  return (
    <form ref={form} noValidate className="cx-in scroll-mt-24" {...events} onSubmit={(e) => {
      e.preventDefault();
      if (busy || adding) return;
      if (at === last) act(() => sendChecks(new FormData(form.current!)), finish);
      else void next();
    }}>
      <div>
        <div role="img" aria-label={t("Question {n} of {total}", { n: at + 1, total: list.length })} className="mb-5 flex gap-1.5">{list.map((s, i) => <span key={s.key} className={cx("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= at ? "bg-accent" : "bg-fg/12 dark:bg-fg/25")} />)}</div>
        {saved ? (
          <div role="status" className="mist-lime mb-5 flex items-center gap-3 rounded-[1.5rem] py-1.5 ps-4 pe-2 text-[15px] leading-snug text-fg">
            <span className="flex-1 py-2">{t("Welcome back. We kept your answers.")}</span>
            <button type="button" onClick={restart} className="min-h-11 shrink-0 px-2 font-semibold underline">{t("Start again")}</button>
          </div>
        ) : null}
        {said.length ? (
          <ul className="mb-5 space-y-2">
            {said.map((s) => (
              <li key={s.key} className="flex flex-col items-end">
                <span className="px-2 text-[13px] text-fg/60">{s.ask}</span>
                <button type="button" aria-label={`${t("Change")}: ${s.ask}`} onClick={() => change(s.key)} className="tap mt-1 min-h-11 max-w-[85%] rounded-[1.4rem] rounded-ee-md bg-pick px-4 py-2.5 text-start text-[16px] text-white"><span className="line-clamp-3 break-words">{s.said!(v)}</span></button>
              </li>
            ))}
          </ul>
        ) : null}
        <SavedValuesProvider value={saved}>
          <div key={round}>
            {list.map((s, i) => (
              <div key={s.key} data-step={s.key} hidden={i !== at} role="group" aria-labelledby={`q-${s.key}`} className="talk-in glass rounded-[2rem] p-5">
                <h2 id={`q-${s.key}`} data-ask tabIndex={-1} className="text-[25px] font-semibold leading-[1.18] text-fg outline-none">{s.key === "agreed" ? firstWord(v.legal_name) ? t("All set, {name}?", { name: firstWord(v.legal_name) }) : s.ask : s.ask}</h2>
                {s.note ? <p className="mt-1.5 text-[15px] leading-snug text-fg/70">{s.note}</p> : null}
                <div className="mt-5 space-y-4">{s.body}</div>
                {i === at && problems.length ? <p role="alert" className="mt-3 px-1 text-[14.5px] font-medium text-bad">{problems.join(" ")}</p> : null}
              </div>
            ))}
          </div>
        </SavedValuesProvider>
      </div>
      <div className="mt-6 space-y-2.5">
        {at === last ? <MainButton key="send" type="submit" icon="tick" busy={busy}>{t("Send my details")}</MainButton> : <Btn key="next" data-guide="next" type="submit" className="w-full" busy={adding}>{t("Next")}</Btn>}
        {at > 0 ? <Btn tone="line" className="w-full" disabled={busy} onClick={back}>{t("Back")}</Btn> : null}
        <p className="flex items-center justify-center gap-1.5 pt-1 text-[14px] text-fg/60"><AppIcon name="tick" size={15} /> {t("Saved on this phone as you go")}</p>
      </div>
    </form>
  );
}
