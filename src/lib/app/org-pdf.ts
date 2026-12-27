import "server-only";
import { promises as fs } from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { ceiling } from "./org-numbers";
import { outcomeLabel, type Bill, type OrgReport, type Range } from "./org-report";
import { count, money } from "./org-words";
import type { Org } from "./store";
import { clock, longDay, shortDay } from "./time";
import { minutesLabel, moodLabel } from "./words";

// The files an organisation can download, drawn with our own font and logo on A4.

const NAVY = "#081540";
const SOFT = "#5a6480";
const LINE = "#d5dbea";
const [DONE, AHEAD, NONE, QUIET] = ["#2347c4", "#b9c8f7", "#d9660f", "#98a1b8"];
const [W, H, M] = [595.28, 841.89, 44];
const FULL = W - M * 2;

type Doc = InstanceType<typeof PDFDocument>;
/** The font covers Western European letters. Anything else becomes a plain letter or a question mark, never an empty box. */
const plain = (s: string) => s.replace(/[^\u0020-\u007e\u00a0-\u017f\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac]/g, (c) => { const x = c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return /^[\u0020-\u007e]+$/.test(x) ? x : /\s/.test(c) ? " " : "?"; });

async function start(title: string, org: string, sub: string, demo: boolean) {
  const file = (...p: string[]) => fs.readFile(path.join(process.cwd(), ...p));
  const [regular, bold, logo] = await Promise.all([file("src/lib/app/fonts/WixMadeforText-400.ttf"), file("src/lib/app/fonts/WixMadeforText-700.ttf"), file("public/brand/ac-logo-v2-light.png")]);
  // Without a font of its own here, pdfkit would look for one that isn't on the server.
  const doc = new PDFDocument({ size: "A4", margins: { top: M, bottom: 30, left: M, right: M }, bufferPages: true, font: regular as unknown as string, lang: "en-GB", displayTitle: true, info: { Title: plain(`${title}, ${org}`), Author: "AngelCheck" } });
  doc.registerFont("r", regular).registerFont("b", bold);
  const parts: Buffer[] = [];
  doc.on("data", (d: Buffer) => parts.push(d));
  const done = new Promise<Buffer>((ok) => doc.on("end", () => ok(Buffer.concat(parts))));
  doc.image(logo, W - M - 104, M - 6, { width: 104 });
  write(doc, title, M, M, { size: 21, bold: true, width: FULL - 130 });
  write(doc, org, M, M + 29, { size: 12, width: FULL - 130 });
  write(doc, sub, M, M + 46, { size: 10.5, colour: SOFT, width: FULL - 130 });
  let y = M + 78;
  if (demo) {
    doc.roundedRect(M, y, FULL, 24, 8).fill("#fff1cf");
    write(doc, "Example only. The people, visits and prices are made up.", M + 12, y + 6, { size: 10, bold: true, colour: "#5a3e00", width: FULL - 24 });
    y += 38;
  }
  return { doc, done, y };
}
function write(doc: Doc, text: string, x: number, y: number, o: { size?: number; bold?: boolean; colour?: string; width?: number; align?: "left" | "right" | "center"; wrap?: boolean } = {}) {
  doc.font(o.bold ? "b" : "r").fontSize(o.size ?? 10).fillColor(o.colour ?? NAVY);
  doc.text(plain(text), x, y, { width: o.width, align: o.align, ...(o.wrap ? {} : { lineBreak: false, ellipsis: true, height: (o.size ?? 10) * 1.4 }) });
}
function finish(doc: Doc, made: string) {
  const { count: n } = doc.bufferedPageRange();
  for (let i = 0; i < n; i++) {
    doc.switchToPage(i);
    write(doc, `Made ${made}. hello@angelcheck.org`, M, H - 42, { size: 8.5, colour: SOFT, width: 300 });
    write(doc, `Page ${i + 1} of ${n}`, W - M - 100, H - 42, { size: 8.5, colour: SOFT, width: 100, align: "right" });
  }
  doc.end();
}
const FLOOR = H - 60;

/** A table that carries on over as many pages as it needs, with its headings on each. */
function table(doc: Doc, y: number, cols: { head: string; width: number; right?: boolean }[], rows: string[][], last?: string[]): number {
  const heads = () => {
    let x = M;
    for (const c of cols) {
      write(doc, c.head, x, y, { size: 9, bold: true, colour: SOFT, width: c.width - 8, align: c.right ? "right" : "left" });
      x += c.width;
    }
    y += 17;
  };
  const row = (r: string[], strong = false, keep = 19) => {
    if (y + keep > FLOOR) {
      doc.addPage();
      y = M;
      heads();
    }
    doc.moveTo(M, y - 3).lineTo(W - M, y - 3).lineWidth(strong ? 1.2 : 0.6).strokeColor(strong ? NAVY : LINE).stroke();
    let x = M;
    r.forEach((c, i) => {
      write(doc, c, x, y + 2, { size: 9.5, bold: strong, width: cols[i].width - 8, align: cols[i].right ? "right" : "left" });
      x += cols[i].width;
    });
    y += 19;
  };
  heads();
  // The last line stays with the total, so a page never holds a total on its own.
  rows.forEach((r, i) => row(r, false, last && i === rows.length - 1 ? 38 : 19));
  if (last) row(last, true);
  return y + 10;
}

/** Numbers in boxes, four to a line. The third is the one that stands out. */
function tileRows(doc: Doc, y: number, tiles: [string, string, string][]): number {
  const [tw, th] = [(FULL - 24) / 4, 62];
  tiles.forEach(([label, value, note], i) => {
    const [x, top] = [M + (i % 4) * (tw + 8), y + Math.floor(i / 4) * (th + 8)];
    doc.roundedRect(x, top, tw, th, 10).fill(i === 2 ? NAVY : "#f1f4fb");
    const ink = i === 2 ? "#ffffff" : NAVY;
    write(doc, label, x + 10, top + 8, { size: 8.5, colour: ink, width: tw - 20 });
    write(doc, value, x + 10, top + 21, { size: 17, bold: true, colour: ink, width: tw - 20 });
    write(doc, note, x + 10, top + 45, { size: 8, colour: i === 2 ? "#dfe6fb" : SOFT, width: tw - 20 });
  });
  return y + Math.ceil(tiles.length / 4) * (th + 8) + 14;
}
/** Visits as bars, one for each day, week or month. `ahead` is what to call visits that haven't finished. */
function chart(doc: Doc, y: number, r: OrgReport, ahead = "Still to come", tall = 130): number {
  write(doc, "Visits, planned and completed", M, y, { size: 13, bold: true, width: FULL });
  write(doc, `Each bar is one ${r.by}. Its full height is every visit planned.`, M, y + 18, { size: 9.5, colour: SOFT, width: FULL });
  const series = [["done", "Completed", DONE], ["ahead", ahead, AHEAD], ["none", "No answer", NONE], ["cancelled", "Cancelled", QUIET]] as const;
  let kx = M;
  for (const [, label, colour] of series) {
    doc.roundedRect(kx, y + 37, 8, 8, 2).fill(colour);
    write(doc, label, kx + 12, y + 35, { size: 9, width: 90 });
    kx += 34 + doc.widthOfString(label);
  }
  y += 58;
  const top = ceiling(Math.max(...r.buckets.map((b) => b.done + b.ahead + b.none + b.cancelled), 0));
  for (const n of [0, 1, 2]) {
    const gy = y + (tall / 2) * n;
    doc.moveTo(M + 28, gy).lineTo(W - M, gy).lineWidth(0.6).strokeColor(LINE).stroke();
    write(doc, String(top - (top / 2) * n), M, gy - 5, { size: 8.5, colour: SOFT, width: 22, align: "right" });
  }
  const slot = (FULL - 28) / r.buckets.length;
  const every = Math.ceil(r.buckets.length / 9);
  r.buckets.forEach((b, i) => {
    const w = Math.min(20, slot * 0.62);
    const x = M + 28 + slot * i + (slot - w) / 2;
    let base = y + tall;
    const shown = series.filter(([k]) => b[k]);
    shown.forEach(([k, , colour], j) => {
      const h = Math.max(1.5, (b[k] / top) * tall - (j ? 1.5 : 0));
      base -= j ? 1.5 : 0;
      if (j === shown.length - 1 && h > 4) doc.path(`M${x} ${base}V${base - h + 3}q0 -3 3 -3h${w - 6}q3 0 3 3V${base}z`).fill(colour);
      else doc.rect(x, base - h, w, h).fill(colour);
      base -= h;
    });
    if (i % every === 0) write(doc, b.label, x + w / 2 - 25, y + tall + 6, { size: 8.5, colour: SOFT, width: 50, align: "center" });
  });
  return y + tall + 34;
}

export type PersonRow = { name: string; done: number; booked: number; hours: string; last: string; mood: string };
export async function reportPdf(o: { org: Org; range: Range; r: OrgReport; worries: { raised: number; closed: number }; folk: PersonRow[]; demo: boolean; made: string }): Promise<Buffer> {
  const { org, range, r, worries, folk } = o;
  const { doc, done, ...first } = await start("Progress report", org.name, range.label, o.demo);
  let y = first.y;
  const tiles: [string, string, string][] = [
    ["People having visits", String(r.people), "Right now"],
    ["Visits booked", String(r.booked), r.ahead ? `${r.ahead} still to come` : "In these dates"],
    ["Completed", String(r.done), r.completion === null ? "None yet" : `${r.completion}% of visits we went to`],
    ["On time", r.onTime === null ? "-" : `${r.onTime}%`, "Within 15 minutes"],
    ["Time together", count(Math.round(r.minutes / 60), "hour"), "Completed visits"],
    ["No answer", String(r.none), "At the door"],
    ["Cancelled", String(r.cancelled), "Before the visit"],
    ["Worries raised", String(worries.raised), worries.raised ? `${worries.closed} dealt with` : "By visitors"],
  ];
  y = tileRows(doc, y, tiles);

  y = chart(doc, y, r);

  const felt = r.moods.reduce((n, m) => n + m.n, 0);
  if (org.settings.wellbeing && felt) {
    write(doc, "How people felt", M, y, { size: 13, bold: true, width: FULL });
    write(doc, `What visitors noticed at ${count(felt, "visit")}, for people who agreed to share it.`, M, y + 18, { size: 9.5, colour: SOFT, width: FULL });
    y += 40;
    const most = Math.max(...r.moods.map((m) => m.n));
    for (const m of r.moods) {
      write(doc, moodLabel(m.id), M, y, { size: 9.5, width: 110 });
      const w = (m.n / most) * (FULL - 200);
      if (w) doc.roundedRect(M + 115, y + 1.5, Math.max(w, 3), 9, 1.5).fill(DONE);
      write(doc, `${Math.round((m.n / felt) * 100)}% (${m.n})`, M + 123 + w, y, { size: 9.5, bold: true, width: 70 });
      y += 18;
    }
    y += 16;
  }
  if (folk.length) {
    if (y + 80 > FLOOR) {
      doc.addPage();
      y = M;
    }
    write(doc, "Person by person", M, y, { size: 13, bold: true, width: FULL });
    const mood = org.settings.wellbeing;
    y = table(doc, y + 24, [{ head: "Name", width: mood ? 160 : 210 }, { head: "Completed", width: 80 }, { head: "Time together", width: 85 }, { head: "Last visit", width: mood ? 85 : FULL - 375 }, ...(mood ? [{ head: "Last felt", width: FULL - 410 }] : [])], folk.map((p) => [p.name, `${p.done} of ${p.booked}`, p.hours, p.last, ...(mood ? [p.mood] : [])]));
  }
  if (y + 60 > FLOOR) {
    doc.addPage();
    y = M;
  }
  write(doc, `Cost for these dates: ${money(r.cost)}`, M, y, { size: 13, bold: true, width: FULL });
  write(doc, `${r.unpriced ? `${count(r.unpriced, "visit")} not priced yet, so not included. ` : ""}People who keep their visits private are counted in the totals, but not named. If we’re ever seriously worried about someone, our team contacts you directly.`, M, y + 20, { size: 9, colour: SOFT, width: FULL, wrap: true });
  finish(doc, o.made);
  return done;
}

/** The office's own weekly or monthly report. Totals only. */
export async function officePdf(o: { title: string; label: string; r: OrgReport; tiles: [string, string, string][]; rows: { label: string; value: string; before: string }[]; look: string[] }): Promise<Buffer> {
  const { doc, done, ...first } = await start(o.title, "All visits, families and requests", o.label, false);
  let y = chart(doc, tileRows(doc, first.y, o.tiles), o.r, "Not closed", 66);
  y = table(doc, y, [{ head: "In numbers", width: FULL - 200 }, { head: "This time", width: 100, right: true }, { head: "Before", width: 100, right: true }], o.rows.filter((r) => !o.tiles.some(([label]) => label === r.label && label === "People with visits")).map((r) => [r.label, r.value, r.before]));
  if (o.look.length) {
    if (y + 27 + o.look.length * 17 > FLOOR) {
      doc.addPage();
      y = M;
    }
    write(doc, "Worth a look", M, y + 4, { size: 13, bold: true, width: FULL });
    o.look.forEach((l, i) => write(doc, `•  ${l}`, M, y + 27 + i * 17, { size: 10, width: FULL }));
  }
  finish(doc, madeOn());
  return done;
}

export async function billPdf(o: { org: Org; bill: Bill; demo: boolean; made: string }): Promise<Buffer> {
  const { org, bill } = o;
  const { doc, done, y } = await start("Summary of visits", org.name, bill.period.label, o.demo);
  doc.roundedRect(M, y, FULL, 66, 12).fill(NAVY);
  write(doc, bill.paid ? "Paid" : bill.open ? "So far" : "To pay", M + 16, y + 11, { size: 10, colour: "#dfe6fb", width: 200 });
  write(doc, money(bill.paid ? bill.paid.total : bill.total), M + 16, y + 26, { size: 22, bold: true, colour: "#ffffff", width: 220 });
  write(doc, count(bill.visits, "visit"), W - M - 236, y + 16, { size: 10, colour: "#ffffff", width: 220, align: "right" });
  if (org.settings.po) write(doc, `Order number ${org.settings.po}`, W - M - 236, y + 32, { size: 10, colour: "#ffffff", width: 220, align: "right" });
  const price = (n: number | null) => (n === null ? "To be agreed" : money(n));
  const rows = [
    ...bill.lines.map((l) => [`${shortDay(l.at)}, ${clock(l.at)}`, l.name, l.ownRef, minutesLabel(l.minutes), outcomeLabel[l.outcome], price(l.price)]),
    ...bill.quiet.map((l) => ["", `${count(l.n, "visit")}, kept private`, "", minutesLabel(l.minutes), outcomeLabel[l.outcome], l.price === null ? price(null) : money(l.price * l.n)]),
  ];
  let end = table(doc, y + 88, [{ head: "Date", width: 105 }, { head: "Person", width: 135 }, { head: "Your reference", width: 80 }, { head: "Length", width: 62 }, { head: "Outcome", width: 70 }, { head: "Price", width: FULL - 452, right: true }], rows, ["Total", "", "", "", "", money(bill.total)]);
  if (end + 40 > FLOOR) {
    doc.addPage();
    end = M;
  }
  write(doc, `Completed visits${org.settings.charge_no_answer ? ", and visits where nobody answered the door," : ""} are charged. Cancelled ones aren’t.${bill.unpriced ? ` ${count(bill.unpriced, "visit has", "visits have")} no price yet, so the total leaves ${bill.unpriced === 1 ? "it" : "them"} out.` : ""}${bill.open ? " These dates haven’t finished, so the total may change." : ""} This is a summary of visits, not a VAT invoice.`, M, end, { size: 9, colour: SOFT, width: FULL, wrap: true });
  finish(doc, o.made);
  return done;
}
export const madeOn = () => longDay(new Date());
