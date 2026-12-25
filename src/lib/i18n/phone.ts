import "server-only";
import { cookies, headers } from "next/headers";
import { defaultLang, isLang, LANG_COOKIE, type Lang } from "./config";

/** What this phone reads: the language chosen on it, or the first of ours in its own settings. */
export async function phoneLang(): Promise<Lang> {
  const chosen = await chosenLang();
  if (chosen) return chosen;
  const wanted = ((await headers()).get("accept-language") ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...rest] = part.trim().toLowerCase().split(";");
      return { code: tag.split("-")[0], q: Number(rest.find((r) => r.trim().startsWith("q="))?.split("=")[1] ?? 1) };
    })
    .filter((w) => w.q > 0)
    .sort((a, b) => b.q - a.q);
  return wanted.map((w) => w.code).find(isLang) ?? defaultLang;
}

/** The language picked in the app or on the website, if one was. */
export async function chosenLang(): Promise<Lang | null> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : null;
}
