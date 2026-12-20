// Starts a dev server on an inner port with the privacy relay in front of it.
// Usage: node run.mjs <publicPort> <innerPort> <command> [args...]
// The command must itself listen on <innerPort>. Stopping this process stops the dev server too.
import { spawn } from "node:child_process";
import { startRelay } from "./relay.mjs";

const [publicPort, innerPort, cmd, ...args] = process.argv.slice(2);
const child = spawn(cmd, args, { stdio: "inherit" });
startRelay({ listenPort: Number(publicPort), targetPort: Number(innerPort) });

const stop = () => {
  child.kill("SIGTERM");
  setTimeout(() => process.exit(0), 3000).unref();
};
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, stop);
process.on("exit", () => child.kill("SIGTERM"));
child.on("exit", (code) => process.exit(code ?? 0));
