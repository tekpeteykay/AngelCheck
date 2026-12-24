import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/cms";
import { getAdminUser } from "@/lib/db";
import { siteBase } from "@/lib/email";
import { SignatureEditor } from "../../_components/SignatureEditor";
import { Notice, PageTitle, card } from "../../_components/bits";

export const dynamic = "force-dynamic";

export default async function MySignature() {
  const me = await requireAdmin();
  const [{ settings }, user] = await Promise.all([getContent(), me.master ? null : getAdminUser(me.id)]);
  const saved = user?.signature ?? null;
  // The addresses AngelCheck sends from, as set in Site settings.
  const addresses = [...settings.contact.emails.map((e) => e.email), settings.contact.careersEmail, settings.contact.partnershipsEmail, ...settings.emails.senders.map((s) => s.from), saved?.email]
    .map((a) => (a ?? "").trim().toLowerCase())
    .filter((a, i, all) => a.includes("@") && all.indexOf(a) === i);
  return (
    <div className="mx-auto max-w-5xl">
      <PageTitle title="My signature" lead="Your name and job title at the end of every email you send, with the AngelCheck logo." />
      {me.master ? (
        <Notice tone="info">
          You’re on the shared owner login, so you can copy a signature here but not save it. Each member of staff gets their own page once they have a login under{" "}
          <Link href="/admin/users" className="font-semibold underline underline-offset-2">Website logins</Link>.
        </Notice>
      ) : null}
      <SignatureEditor
        initial={saved ?? { name: me.master ? "" : me.name, title: "", phone: "", email: addresses[0] ?? "", emergency: true }}
        saved={!!saved}
        canSave={!me.master}
        addresses={addresses}
        base={siteBase()}
        region={settings.brand.region}
      />
      <section className={`${card} mt-6`}>
        <h2 className="text-[19px] font-semibold text-navy-900">Add it to Gmail on a computer</h2>
        <ol className="mt-3 max-w-2xl list-decimal space-y-2 pl-5 text-[15px] text-navy-900/80">
          <li>Press <strong>Copy signature</strong> above.</li>
          <li>In Gmail, open <strong>Settings</strong> (the cog), then <strong>See all settings</strong>.</li>
          <li>On the <strong>General</strong> tab, find <strong>Signature</strong>. Press <strong>Create new</strong> and give it a name.</li>
          <li>Click in the empty box and paste with <strong>Ctrl + V</strong>.</li>
          <li>Under <strong>Signature defaults</strong>, choose the email address, then pick this signature for new messages and for replies.</li>
          <li>Scroll down and press <strong>Save Changes</strong>.</li>
        </ol>
        <p className="mt-4 max-w-2xl text-[15px] text-navy-900/80">
          Do you send from more than one address? Change the address above, copy again, and create a second signature in Gmail for it.
        </p>
      </section>
    </div>
  );
}
