import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const cli = require.resolve("next/dist/bin/next");
const args = process.argv.slice(2);
const staticBuild = args.includes("--static");
const nextArgs = args.filter((arg) => arg !== "--static");
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
if (staticBuild) env.NEXT_EXPORT = "1";
const result = spawnSync(process.execPath, [cli, ...nextArgs], { env, stdio: "inherit" });
process.exit(result.status ?? 1);
