// Checks that every word in the app (/connect) and its emails has a translation: npm run check:words
// It reads the English out of t("…"), say("…") and no("…") in the code, and compares it with src/lib/i18n/app/*.json.
// `npm run check:words -- --list` prints the English that has no translation yet, as JSON.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const places = ["src/app/connect", "src/components/app", "src/lib/app", "src/lib/email.ts", "src/app/api", "src/components/forms/PhoneField.tsx"];
const marks = new Set(["t", "say", "no", "en"]);
const langs = ["fr", "es", "de", "pt", "ar", "zh"];

const files = places.flatMap((p) => (/\.tsx?$/.test(p) ? [p] : readdirSync(p, { recursive: true }).map((f) => join(p, String(f))).filter((f) => /\.tsx?$/.test(f))));
const used = new Map(); // English → where it is
for (const file of files) {
  const code = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const texts = (n) => {
    if (ts.isStringLiteralLike(n)) used.set(n.text, `${file}:${code.getLineAndCharacterOfPosition(n.pos).line + 1}`);
    else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach(texts);
    else if (ts.isParenthesizedExpression(n)) texts(n.expression);
    else if (ts.isBinaryExpression(n)) [n.left, n.right].forEach(texts);
  };
  const walk = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && marks.has(n.expression.text) && n.arguments[0]) texts(n.arguments[0]);
    ts.forEachChild(n, walk);
  };
  walk(code);
}
used.delete("");

const read = (lang) => JSON.parse(readFileSync(`src/lib/i18n/app/${lang}.json`, "utf8"));
const all = Object.fromEntries(langs.map((l) => [l, read(l)]));
const names = (s) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort();
const brackets = (s) => (s.match(/\[[^\]]+\]/g) ?? []).length;
const problems = [];
for (const lang of langs) {
  const words = all[lang];
  for (const [english, where] of used) if (!(english in words)) problems.push(`${lang}: no translation for “${english}” (${where})`);
  for (const [english, text] of Object.entries(words)) {
    if (!text.trim()) problems.push(`${lang}: empty translation for “${english}”`);
    const [wanted, got] = [names(english), names(text)];
    const lost = wanted.filter((n) => !got.includes(n) && n !== "{form}"); // {form} is an English form name, so email subjects may leave it out
    const extra = got.filter((n) => !wanted.includes(n));
    if (lost.length || extra.length) problems.push(`${lang}: “${english}” should have ${wanted.join(" ") || "no {words}"}, but has ${got.join(" ") || "none"}`);
    if (brackets(english) !== brackets(text)) problems.push(`${lang}: “${english}” needs the same number of [linked words]`);
  }
}
for (const english of new Set(langs.flatMap((l) => Object.keys(all[l])))) {
  const missing = langs.filter((l) => !(english in all[l]));
  if (missing.length && !used.has(english)) problems.push(`“${english}” is missing in ${missing.join(", ")}`);
}

if (process.argv.includes("--list")) {
  console.log(JSON.stringify([...used].filter(([english]) => langs.some((l) => !(english in all[l]))).map(([english, where]) => [english, where]), null, 1));
} else if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} to fix.`);
  process.exit(1);
} else console.log(`All ${used.size} app words are translated into ${langs.length} languages.`);
