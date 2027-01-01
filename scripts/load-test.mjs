// Measures how fast the platform answers while many visitors use it at the same time. Needs Node 22 and no packages.
//
//   node scripts/load-test.mjs --url http://localhost:3000 --visitors 50 --seconds 30
//
// Each visitor opens pages and asks the API like a browser, with a short pause to read. With DEMO_PASSWORD (or the password
// of application-dev.yml) some of them sign in as demo patients. Start the platform with RATE_LIMIT_ENABLED=false, because
// all visitors come from one address here. Never use it against a server with real patients.
// The exit code is 1 when a limit is missed, so CI can use it.
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values: options } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    visitors: { type: "string", default: "50" },
    seconds: { type: "string", default: "30" },
    pause: { type: "string", default: "1000" },
    // 95 % of the answers must be faster than this (milliseconds)
    "max-api": { type: "string", default: "500" },
    "max-page": { type: "string", default: "1500" },
  },
});
const base = options.url.replace(/\/$/, "");
const end = Date.now() + 1000 * Number(options.seconds);
const results = new Map();
const failures = new Map();

const PATIENTS = ["margaret.holloway", "thomas.bergeron", "claire.dubois", "daniel.whitford", "layla.al.harbi", "hannah.fraser", "omar.haddad", "jonas.keller"];

function password() {
  if (process.env.DEMO_PASSWORD) return process.env.DEMO_PASSWORD;
  // The backend takes it from the same places
  const places = [
    ["../.env", /^DEMO_PASSWORD=(.+)$/m],
    ["../backend/src/main/resources/application-dev.yml", /DEMO_PASSWORD:([^}]+)\}/],
  ];
  for (const [file, pattern] of places) {
    const url = new URL(file, import.meta.url);
    const found = existsSync(url) && readFileSync(url, "utf8").match(pattern)?.[1].trim();
    if (found) return found;
  }
  return undefined;
}

/** Sends one request and remembers how long it took. */
async function ask(name, path, init = {}) {
  const started = performance.now();
  let status = 0;
  let body = null;
  try {
    const response = await fetch(base + path, { ...init, signal: AbortSignal.timeout(20_000) });
    status = response.status;
    body = (response.headers.get("content-type") ?? "").includes("json") ? await response.json() : await response.text();
  } catch (error) {
    status = error.name === "TimeoutError" ? "timeout" : "no connection";
  }
  if (!results.has(name)) results.set(name, []);
  results.get(name).push(performance.now() - started);
  if (status !== 200) failures.set(`${name}: ${status}`, (failures.get(`${name}: ${status}`) ?? 0) + 1);
  return status === 200 ? body : null;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Half to one and a half times the pause, so that the visitors do not move in step */
const read = () => wait(Number(options.pause) * (0.5 + Math.random()));

async function visitor(catalogue) {
  while (Date.now() < end) {
    await ask("page home", pick(["/", "/de", "/fr", "/ar"]));
    await read();
    await ask("page treatment", `/treatments/${pick(catalogue.treatments).slug}`);
    await read();
    await ask("page hospital", `/hospitals/${pick(catalogue.hospitals).slug}`);
    await ask("api compare", `/api/v1/public/compare?treatment=${pick(catalogue.treatments).slug}&country=${pick(["US", "GB", "DE", "FR", "AE", "AU", "CA", "SA"])}`);
    await read();
    await ask("api hospitals", `/api/v1/public/hospitals?page=0&size=12&q=${pick(["heart", "knee", "cancer", "eye", ""])}`);
    await ask("api doctors", `/api/v1/public/doctors?page=0&size=12`);
    await read();
  }
}

async function patient(name, secret) {
  const login = await ask("api login", "/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `${name}@carevoyage.example`, password: secret }),
  });
  if (!login?.accessToken) return;
  const headers = { Authorization: `Bearer ${login.accessToken}` };
  while (Date.now() < end) {
    for (const path of ["dashboard", "inquiries", "consultations", "quotations", "documents", "invoices", "travel"]) {
      await ask(`api patient ${path}`, `/api/v1/patient/${path}`, { headers });
      if (Date.now() >= end) return;
    }
    await read();
  }
}

const treatments = await ask("api treatments", "/api/v1/public/treatments?size=60");
const hospitals = await ask("api hospitals", "/api/v1/public/hospitals?size=60");
if (!treatments?.items?.length || !hospitals?.items?.length) {
  console.error(`${base} does not answer or has no demo data.`);
  process.exit(1);
}

const secret = password();
const count = Number(options.visitors);
// One in five signs in
const signedIn = secret ? Math.min(Math.round(count / 5), PATIENTS.length * 3) : 0;
console.log(`${count} visitors, ${signedIn} of them signed in, ${options.seconds} seconds, ${base}`);
const started = Date.now();
await Promise.all([
  ...Array.from({ length: count - signedIn }, async () => {
    await wait(Math.random() * 1000);
    await visitor({ treatments: treatments.items, hospitals: hospitals.items });
  }),
  ...Array.from({ length: signedIn }, async (_, i) => {
    await wait(Math.random() * 1000);
    await patient(PATIENTS[i % PATIENTS.length], secret);
  }),
]);

const seconds = (Date.now() - started) / 1000;
const at = (sorted, share) => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]);
const line = (name, times) => {
  const sorted = [...times].sort((a, b) => a - b);
  return { name, requests: sorted.length, "50 %": at(sorted, 0.5), "95 %": at(sorted, 0.95), "99 %": at(sorted, 0.99), slowest: at(sorted, 1) };
};
const all = [...results.entries()];
const group = (prefix) => all.filter(([name]) => name.startsWith(prefix) && name !== "api login").flatMap(([, times]) => times);
const api = line("all of the API (without login)", group("api"));
const pages = line("all pages", group("page"));
console.table([...all.sort().map(([name, times]) => line(name, times)), api, pages].map(({ name, ...rest }) => ({ "milliseconds": name, ...rest })));

const total = all.reduce((sum, [, times]) => sum + times.length, 0);
const failed = [...failures.values()].reduce((sum, n) => sum + n, 0);
console.log(`${total} requests, ${(total / seconds).toFixed(0)} per second, ${failed} failed`);
for (const [what, n] of failures) console.log(`  ${what} (${n} times)`);

const missed = [
  failed > total * 0.001 && "more than 0.1 % of the requests failed",
  api["95 %"] > Number(options["max-api"]) && `the API needs ${api["95 %"]} ms (limit ${options["max-api"]})`,
  pages["95 %"] > Number(options["max-page"]) && `the pages need ${pages["95 %"]} ms (limit ${options["max-page"]})`,
].filter(Boolean);
console.log(missed.length ? `Missed: ${missed.join(", ")}` : "All limits were kept.");
process.exit(missed.length ? 1 : 0);
