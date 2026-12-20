// Privacy screen state, shared by the relay and the on/off command. Missing or unreadable = off.
import fs from "node:fs";
import path from "node:path";

export const STATE_FILE = path.join(path.dirname(new URL(import.meta.url).pathname), "state.json");

export function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")).on === true ? "on" : "off";
  } catch {
    return "off";
  }
}
