// Turns the privacy screen on or off. Usage: node privacy.mjs on|off|toggle|status
// Open tabs reload by themselves within a second. The state survives restarts.
// PRIVACY_PORTS (comma-separated) lists the public ports to report on.
import fs from "node:fs";
import net from "node:net";
import { readState, STATE_FILE } from "./state.mjs";

const PORTS = (process.env.PRIVACY_PORTS ?? "3000,3001,3002,5173,6006,6007").split(",").map(Number);

const arg = process.argv[2] ?? "status";
let state = readState();
if (arg === "on" || arg === "off") state = arg;
else if (arg === "toggle") state = state === "on" ? "off" : "on";
else if (arg !== "status") {
  process.stderr.write("usage: node privacy.mjs on|off|toggle|status\n");
  process.exit(2);
}
if (arg !== "status") fs.writeFileSync(STATE_FILE, JSON.stringify({ on: state === "on" }) + "\n");

// true: the relay answers on this port. false: something else does. null: nothing listens.
const relayOn = (port) =>
  new Promise((resolve) => {
    const req = net.connect(port, "127.0.0.1");
    req.setTimeout(800);
    req.on("connect", () => {
      req.end(`GET /__privacy/state HTTP/1.0\r\nHost: localhost\r\n\r\n`);
    });
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => resolve(body.includes('"state"')));
    req.on("error", () => resolve(null));
    req.on("timeout", () => (req.destroy(), resolve(null)));
  });

const lines = [`Privacy screen: ${state}`];
for (const port of PORTS) {
  const r = await relayOn(port);
  if (r === null) continue;
  lines.push(`  ${port}: ${r ? "behind the relay" : "NOT behind the relay (server started without run.mjs)"}`);
}
process.stdout.write(lines.join("\n") + "\n");
