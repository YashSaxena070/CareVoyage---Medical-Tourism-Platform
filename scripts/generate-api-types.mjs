// Writes frontend/types/api.ts from the Java records of the backend, so that both sides cannot drift apart.
// Run it with "npm run types" in frontend/. CI fails when the file on disk differs from the result (--check).
//
// Rules: a primitive is always there. A boxed number or a field marked @Nullable can be null.
// In requests, a field without @NotNull, @NotBlank or @NotEmpty can be left out.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "backend/src/main/java/com/carevoyage");
const target = join(root, "frontend/types/api.ts");

/** Records outside of dto/ packages that the API also returns. */
const EXTRA = new Set(["PageResponse", "FaqView", "AgencyView", "AuditEntry", "SettingView", "StageView", "IntegrationView", "SettingRequest", "GeoPoint"]);
/** Records in dto/ packages that never leave the backend. */
const INTERNAL = new Set(["NewPatient"]);

const PRIMITIVE = { boolean: "boolean", int: "number", long: "number", double: "number" };
const BOXED = { Integer: "number", Long: "number", Double: "number", Boolean: "boolean" };
const PLAIN = { String: "string", UUID: "string", Instant: "string", LocalDate: "string", LocalTime: "string", BigDecimal: "number", Object: "unknown" };
const REQUIRED = ["NotNull", "NotBlank", "NotEmpty", "StrongPassword"];

const files = readdirSync(source, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && e.name.endsWith(".java"))
  .map((e) => join(e.parentPath, e.name))
  .sort();

/** Index just after the bracket that closes the one at `start`. */
function closing(text, start, open, close) {
  let depth = 0;
  let quoted = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && text[i - 1] !== "\\") quoted = !quoted;
    if (quoted) continue;
    if (c === open) depth++;
    if (c === close && --depth === 0) return i + 1;
  }
  throw new Error("Unbalanced brackets");
}

function split(text) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let current = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && text[i - 1] !== "\\") quoted = !quoted;
    if (!quoted && "(<{".includes(c)) depth++;
    if (!quoted && ")>}".includes(c)) depth--;
    if (c === "," && depth === 0 && !quoted) {
      parts.push(current);
      current = "";
    } else current += c;
  }
  if (current.trim()) parts.push(current);
  return parts.map((p) => p.trim());
}

/** Removes annotations and returns their names. */
function withoutAnnotations(text) {
  const names = [];
  for (let at = text.indexOf("@"); at >= 0; at = text.indexOf("@")) {
    const name = /^@[\w.]+/.exec(text.slice(at))[0];
    let end = at + name.length;
    if (text[end] === "(") end = closing(text, end, "(", ")");
    names.push(name.split(".").pop().replace("@", ""));
    text = text.slice(0, at) + text.slice(end).trimStart();
  }
  return { text: text.trim(), names };
}

/** Only the annotations of the field itself count, not those of the elements of a list. */
function ownAnnotations(text) {
  const outer = text.replace(/<[^<>]*(?:<[^<>]*>[^<>]*)*>(?=\s+\w+$)/, "");
  return withoutAnnotations(outer).names;
}

const enums = new Map();
const ambiguous = new Set();
const records = new Map();
for (const file of files) {
  const text = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  for (const m of text.matchAll(/\benum (\w+)[^{]*\{([^;}]*)/g)) {
    const values = split(m[2])
      .map((v) => /^\w+/.exec(v)?.[0])
      .filter(Boolean);
    if (enums.has(m[1])) ambiguous.add(m[1]);
    if (values.length) enums.set(m[1], values);
  }
  const isDto = /[\\/]dto[\\/]/.test(file);
  for (const m of text.matchAll(/\brecord (\w+)(<\w+>)?\s*\(/g)) {
    if (!(isDto && !INTERNAL.has(m[1])) && !EXTRA.has(m[1])) continue;
    const start = m.index + m[0].length - 1;
    const body = text.slice(start + 1, closing(text, start, "(", ")") - 1);
    const fields = split(body).map((part) => {
      const { text: plain } = withoutAnnotations(part);
      const cut = plain.lastIndexOf(" ");
      return { name: plain.slice(cut + 1), type: plain.slice(0, cut).trim(), notes: ownAnnotations(part) };
    });
    if (records.has(m[1])) throw new Error(`Two records are called ${m[1]}`);
    records.set(m[1], { generic: m[2] ?? "", fields });
  }
}

const used = new Set();
function typeOf(java, generic) {
  const m = /^(\w+)<(.+)>$/.exec(java);
  if (m && ["List", "Set", "Collection"].includes(m[1])) return `${typeOf(m[2], generic)}[]`;
  if (m && m[1] === "Map") return `Record<string, ${typeOf(split(m[2])[1], generic)}>`;
  if (m) return `${m[1]}<${typeOf(m[2], generic)}>`;
  const name = java.split(".").pop();
  if (generic === `<${name}>`) return name;
  if (ambiguous.has(name)) throw new Error(`Two enums are called ${name}`);
  if (enums.has(name)) used.add(name);
  else if (!(name in PRIMITIVE || name in BOXED || name in PLAIN || records.has(name))) throw new Error(`Unknown type ${java}`);
  return PRIMITIVE[name] ?? BOXED[name] ?? PLAIN[name] ?? name;
}

const REQUEST_NAMES = /(Request|Question|Update|Decision|DecisionNote|CheckoutResult|SandboxOutcome|FollowUpAnswer|AssistantTurn)$/;
const isRequest = (name, r) => REQUEST_NAMES.test(name) || r.fields.some((f) => f.notes.some((n) => REQUIRED.includes(n)));

const parts = [];
for (const [name, r] of [...records].sort(([a], [b]) => (a < b ? -1 : 1))) {
  const request = isRequest(name, r);
  const lines = r.fields.map((f) => {
    const type = typeOf(f.type, r.generic);
    if (request) {
      const required = f.type in PRIMITIVE || f.notes.some((n) => REQUIRED.includes(n));
      return required ? `  ${f.name}: ${type};` : `  ${f.name}?: ${type} | null;`;
    }
    return `  ${f.name}: ${type}${f.type in BOXED || f.notes.includes("Nullable") ? " | null" : ""};`;
  });
  parts.push(`export interface ${name}${r.generic} {\n${lines.join("\n")}\n}`);
}
const unions = [...used].sort().map((name) => `export type ${name} = ${enums.get(name).map((v) => `"${v}"`).join(" | ")};`);
const result = `// Generated by scripts/generate-api-types.mjs from the Java records of the backend. Do not edit.\n\n${unions.join("\n")}\n\n${parts.join("\n\n")}\n`;

if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8").replaceAll("\r\n", "\n") !== result) {
    console.error("frontend/types/api.ts is out of date. Run: npm run types");
    process.exit(1);
  }
} else writeFileSync(target, result);
console.log(`${parts.length} types, ${unions.length} enums`);
