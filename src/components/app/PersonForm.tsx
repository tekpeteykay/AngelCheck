"use client";

import { useState } from "react";
import { savePerson } from "@/app/connect/actions";
import type { Person } from "@/lib/app/store";
import { relationships } from "@/lib/app/words";
import { ActForm, Chips, Field } from "./client";

export function PersonForm({ person, owner, next, onDone }: { person?: Person; owner?: string; next?: string; onDone?: () => void }) {
  const [rel, setRel] = useState<string[]>(person?.relationship ? [person.relationship] : []);
  const [postcode, setPostcode] = useState(person?.postcode ?? "");
  const [town, setTown] = useState(person?.town ?? "");
  const me = rel[0] === "Me";

  // Fills in the town once the postcode is complete (free lookup, the same one the website uses).
  const look = async (pc: string) => {
    if (!/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i.test(pc.trim())) return;
    try {
      const r = (await (await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc.trim())}`)).json()).result;
      if (!r) return;
      setPostcode(r.postcode);
      setTown((t) => t || r.post_town?.replace(/\w\S*/g, (w: string) => w[0] + w.slice(1).toLowerCase()) || r.admin_district || "");
    } catch {}
  };

  return (
    <ActForm action={savePerson} submit={person ? "Save" : next === "book" ? "Save and pick a day" : "Save"} liquid onDone={onDone} className="cx-in">
      {person ? <input type="hidden" name="id" value={person.id} /> : null}
      {owner ? <input type="hidden" name="owner" value={owner} /> : null}
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="space-y-5">
        <div>
          <p className="mb-2 px-1 text-[14.5px] font-semibold text-navy-900">Who are they to {owner ? "the client" : "you"}?</p>
          <Chips name="relationship" options={relationships.map((r) => ({ value: r, label: r }))} value={rel} onChange={setRel} />
        </div>
        <Field name="name" label={me ? "Your full name" : "Their full name"} autoComplete="off" defaultValue={person?.name} />
        <Field name="postcode" label="Postcode" autoCapitalize="characters" autoComplete="off" value={postcode} onChange={(e) => { setPostcode(e.target.value.toUpperCase()); void look(e.target.value); }} />
        <Field name="address_line" label="House number and street" autoComplete="off" defaultValue={person?.address_line} />
        <Field name="town" label="Town" autoComplete="off" value={town} onChange={(e) => setTown(e.target.value)} />
        <Field name="phone" label={me ? "Your phone number (optional)" : "Their phone number (optional)"} type="tel" autoComplete="off" defaultValue={person?.phone ?? ""} />
        <Field name="likes" label={me ? "What do you enjoy?" : "What do they enjoy?"} area placeholder="Tea with two sugars, crosswords, the garden…" defaultValue={person?.likes} />
        <Field name="good_to_know" label="Good to know (optional)" area placeholder="A little hard of hearing. Has a friendly dog." defaultValue={person?.good_to_know} hint="Only your visitor and our team will see this." />
        <Field name="entry_notes" label="Getting in (optional)" area placeholder="Ring twice and give her a minute." defaultValue={person?.entry_notes} hint="Your visitor sees this only on the day of a visit." />
        <div className="grid grid-cols-2 gap-3">
          <Field name="emergency_name" label="Emergency contact" autoComplete="off" placeholder="Name" defaultValue={person?.emergency_name} />
          <Field name="emergency_phone" label="Their number" type="tel" autoComplete="off" defaultValue={person?.emergency_phone} />
        </div>
        {!person ? (
          <label className="flex cursor-pointer items-start gap-3.5 rounded-[1.6rem] bg-white/60 p-4 text-[15px] leading-snug text-navy-900">
            <input type="checkbox" name="agreed" className="mt-0.5 h-6 w-6 shrink-0 accent-[#0c1f5b]" />
            <span>{me ? "I’m 18 or over and I’d like these visits." : "They’re 18 or over, and they know about the visits and are happy to have them."}</span>
          </label>
        ) : null}
      </div>
    </ActForm>
  );
}
