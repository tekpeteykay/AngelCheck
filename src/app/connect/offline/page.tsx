import type { Metadata } from "next";
import { tFor } from "@/lib/app/language";
import { LANG_COOKIE, language, languages } from "@/lib/i18n/config";
import { say } from "@/lib/i18n/translate";

export const metadata: Metadata = { title: "No signal" };
export const dynamic = "force-static";

const words = {
  title: say("You’re offline"),
  text: say("Check your signal or Wi-Fi, then try again. Your visits carry on as planned."),
  again: say("Try again"),
  office: say("Call the office"),
};

/** One copy of this page is kept on the phone, so it carries every language and picks the right one there. */
async function pickLanguage() {
  const all = await Promise.all(
    languages.map(async ({ code }) => {
      const t = await tFor(code);
      return [code, { lang: language(code).locale, ...Object.fromEntries(Object.entries(words).map(([id, text]) => [id, t(text)])) }] as const;
    }),
  );
  return `(function(){var all=${JSON.stringify(Object.fromEntries(all)).replace(/</g, "\\u003c")};
var chosen=(document.cookie.match(/(?:^|; )${LANG_COOKIE}=(\\w+)/)||[])[1];
var code=[chosen].concat(navigator.languages||[navigator.language]).map(function(l){return String(l||"").slice(0,2).toLowerCase()}).filter(function(l){return all[l]})[0]||"en";
document.documentElement.lang=all[code].lang;document.documentElement.dir=code==="ar"?"rtl":"ltr";
["title","text","again","office"].forEach(function(id){document.getElementById("offline-"+id).textContent=all[code][id]});
// Only a visitor's phone has the number (HelpButton in StaffVisit.tsx).
try{var tel=localStorage.getItem("ac-office-phone"),a=document.getElementById("offline-office");if(/^\\+[\\d ]{6,20}$/.test(tel||"")){a.href="tel:"+tel.replace(/ /g,"");a.style.display="inline-block"}}catch(e){}})()`;
}

// Kept on the phone and shown when there is no signal, so it can't rely on any other file.
export default async function Offline() {
  const script = await pickLanguage();
  return (
    <main style={{ minHeight: "100svh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 32, textAlign: "center", background: "#081540", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/connect-app/icon-192.png" alt="" width={88} height={88} style={{ borderRadius: 24 }} />
      <h1 id="offline-title" suppressHydrationWarning style={{ fontSize: 26, fontWeight: 600, margin: "24px 0 8px" }}>{words.title}</h1>
      <p id="offline-text" suppressHydrationWarning style={{ fontSize: 16, lineHeight: 1.5, opacity: 0.8, maxWidth: 300, margin: 0 }}>{words.text}</p>
      {/* A full reload on purpose: the page has no working app behind it while offline. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a id="offline-again" suppressHydrationWarning href="/connect" style={{ marginTop: 28, background: "#b5e618", color: "#081540", borderRadius: 999, padding: "15px 30px", fontWeight: 600, textDecoration: "none", fontSize: 16 }}>
        {words.again}
      </a>
      <a id="offline-office" suppressHydrationWarning href="tel:" style={{ display: "none", marginTop: 14, border: "2px solid rgba(255,255,255,.6)", color: "#fff", borderRadius: 999, padding: "13px 28px", fontWeight: 600, textDecoration: "none", fontSize: 16 }}>
        {words.office}
      </a>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </main>
  );
}
