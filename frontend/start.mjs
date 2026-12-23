// "npm start" runs the finished website as the container does: the standalone server, together with the files it hands out itself.
import { cpSync, existsSync } from "node:fs";

const SERVER = ".next/standalone/server.js";

if (!existsSync(SERVER)) {
  console.error("There is no finished website yet. Run: npm run build");
  process.exit(1);
}
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
if (existsSync("public")) cpSync("public", ".next/standalone/public", { recursive: true });
// Only for this computer. Some shells set HOSTNAME to the name of the computer, and then others could open the website.
process.env.HOSTNAME = "localhost";
await import(`./${SERVER}`);
