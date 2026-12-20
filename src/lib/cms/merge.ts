// Pure helpers shared by the site and the editor.

type Json = unknown;

const isObj = (v: Json): v is Record<string, Json> => !!v && typeof v === "object" && !Array.isArray(v);

/** Saved value over the default: objects merge key by key, lists and plain values replace. Wrong types fall back to the default. */
export function mergeValue<T>(def: T, saved: Json): T {
  if (saved === undefined || saved === null) return def;
  if (isObj(def)) {
    if (!isObj(saved)) return def;
    const out: Record<string, Json> = {};
    for (const key of Object.keys(def)) out[key] = mergeValue((def as Record<string, Json>)[key], saved[key]);
    return out as T;
  }
  if (Array.isArray(def)) {
    if (!Array.isArray(saved)) return def;
    const tpl = templateOf(def);
    return (tpl === undefined ? saved : saved.map((item) => mergeValue(tpl, item))) as T;
  }
  if (typeof def === "number") return (typeof saved === "number" && Number.isFinite(saved) ? saved : Number(saved) || def) as T;
  if (typeof def === "boolean") return (typeof saved === "boolean" ? saved : def) as T;
  if (typeof def === "string") return (typeof saved === "string" ? saved : def) as T;
  return saved as T;
}

/** One item shape that covers every item of a default list (used to merge and to add new items). */
export function templateOf(list: Json[]): Json {
  let tpl: Json = undefined;
  for (const item of list) tpl = unite(tpl, item);
  return tpl;
}

function unite(a: Json, b: Json): Json {
  if (a === undefined) return b;
  if (isObj(a) && isObj(b)) {
    const out: Record<string, Json> = { ...a };
    for (const k of Object.keys(b)) out[k] = unite(a[k], b[k]);
    return out;
  }
  if (Array.isArray(a) && Array.isArray(b)) return a.length ? (b.length ? [templateOf([...a, ...b])] : a) : b;
  return a;
}

/** An empty copy of a template: blank strings, empty lists, false, 0. */
export function blankOf(tpl: Json): Json {
  if (isObj(tpl)) return Object.fromEntries(Object.entries(tpl).map(([k, v]) => [k, k === "icon" && typeof v === "string" ? v : blankOf(v)]));
  if (Array.isArray(tpl)) return [];
  if (typeof tpl === "string") return "";
  if (typeof tpl === "number") return 0;
  if (typeof tpl === "boolean") return false;
  return tpl;
}

/** Replace {name} placeholders. */
export function fill(text: string, vars: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}
