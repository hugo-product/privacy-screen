// Privacy screen relay. Sits on a public port (e.g. 3000) in front of a dev server on an inner
// port (e.g. 3100) and passes everything through, Host header untouched.
// HTML pages get a small script that reloads them when the privacy state changes; when the state
// is "on" they also get the CSS that swaps media and the in-page filter (filter.js).
// State: ./state.json, written by privacy.mjs. Usually started by run.mjs, next to the dev server.
import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { readState } from "./state.mjs";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const IMG_DIR = path.join(DIR, "img");
const PER_SHAPE = 10;

// First run: draw the replacement images.
if (!fs.existsSync(IMG_DIR)) await import("./make-images.mjs");

const img = (name) => `/__privacy/img/${name}.svg`;
const CSS = [
  // Gate: masked until filter.js has swapped the words (rules carrying --privacy-gate are removed then).
  "body{--privacy-gate:1;opacity:0!important}",
  'html::after{--privacy-gate:1;content:"Privacy screen failed: page hidden";position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font:15px system-ui,sans-serif;color:#aaa;background:#111;opacity:0;pointer-events:none;z-index:2147483647;animation:__privacy-fail 0s 8s forwards}',
  "@keyframes __privacy-fail{to{opacity:1}}",
  // Media, until filter.js adds one rule per media.
  `img{content:url(${img("s0")})!important}`,
  // App icons and logos (SVG) stay: they are never media, and the app is unusable without them.
  'img[src*=".svg"]:not(#__privacy-keep){content:normal!important}',
  `video{object-position:-99999px -99999px!important;background:#222 url(${img("l0")}) center/cover no-repeat!important}`,
  `[style*="url("]{background-image:url(${img("l1")})!important}`,
  `[class*="bg-[url"]{background-image:url(${img("l1")})!important}`,
].join("\n");

// filter.js and words.mjs are read again when they change, so an edit applies at the next page load.
const WORDS_FILE = path.join(DIR, "words.mjs");
let words = { at: -1 };
const LOCAL_WORDS_FILE = path.join(DIR, "words.local.mjs");
async function loadWords() {
  const at = fs.statSync(WORDS_FILE).mtimeMs + (fs.existsSync(LOCAL_WORDS_FILE) ? fs.statSync(LOCAL_WORDS_FILE).mtimeMs : 0);
  if (at !== words.at) words = { at, ...(await import(`./words.mjs?v=${at}`)) };
  return words;
}
const filterFor = async (state) => {
  const { WORDS, VEGETABLES } = await loadWords();
  return fs
    .readFileSync(path.join(DIR, "filter.js"), "utf8")
    .replaceAll("__PAGE_STATE__", JSON.stringify(state))
    .replaceAll("__CONFIG__", JSON.stringify({ words: WORDS, vegetables: VEGETABLES, perShape: PER_SHAPE }));
};

// Project-specific CSS (hiding a logo, say) goes in privacy.local.css, which git ignores. Read on
// each page load while the screen is on.
const LOCAL_CSS_FILE = path.join(DIR, "privacy.local.css");
const localCss = () => (fs.existsSync(LOCAL_CSS_FILE) ? fs.readFileSync(LOCAL_CSS_FILE, "utf8").replace(/<\/style/gi, "") : "");

// CRC-32 for the PNG chunks (zlib.crc32 only exists from Node 22.2).
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
};

// Neutral tab icon: a 32x32 grey-green dot, drawn as a PNG (every browser takes PNG favicons).
const NEUTRAL_ICON = (() => {
  const size = 32;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
      const a = Math.max(0, Math.min(1, size / 2 - 1 - d + 0.5));
      raw.set([110, 140, 120, Math.round(a * 255)], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
})();
// Tab and home-screen icons, whatever the framework names them.
const ICON_PATH = /^\/(favicon[^/]*|icon[^/]*|apple-icon[^/]*|apple-touch-icon[^/]*)$/i;
const sendIcon = (res) => {
  res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" });
  res.end(NEUTRAL_ICON);
};

const injection = (state) =>
  state === "on"
    ? `<style id="__privacy-style">${CSS}\n${localCss()}</style><script src="/__privacy/filter.js?s=on"></script>`
    : `<script src="/__privacy/filter.js?s=off" async></script>`;

// ---- Minimal WebSocket push of the state (one connection per tab, no polling) ----
const sockets = new Set();
const frame = (text) => {
  const body = Buffer.from(text);
  return Buffer.concat([Buffer.from([0x81, body.length]), body]);
};
function acceptPrivacySocket(req, socket) {
  const key = req.headers["sec-websocket-key"];
  if (!key) return socket.destroy();
  const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write(
    `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  sockets.add(socket);
  socket.write(frame(readState()));
  socket.on("data", (d) => {
    if ((d[0] & 0x0f) === 8) socket.end(); // close frame
  });
  socket.on("close", () => sockets.delete(socket));
  socket.on("error", () => sockets.delete(socket));
}
let lastState = readState();
fs.watch(DIR, (_, file) => {
  if (file !== "state.json") return;
  const now = readState();
  if (now === lastState) return;
  lastState = now;
  for (const s of sockets) s.write(frame(now));
});

const STARTING_PAGE = `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="1"><body style="background:#111;color:#aaa;font:15px system-ui;display:grid;place-items:center;height:100vh;margin:0">Starting the dev server…</body>`;

export function startRelay({ listenPort, targetPort }) {
  const server = http.createServer((req, res) => {
    const url = req.url ?? "/";
    if (url.startsWith("/__privacy/img/")) {
      const name = url.slice("/__privacy/img/".length).split("?")[0];
      if (!/^[psl]\d{1,2}\.svg$/.test(name)) return void res.writeHead(404).end();
      res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "max-age=3600" });
      return void fs.createReadStream(path.join(IMG_DIR, name)).pipe(res);
    }
    if (url.startsWith("/__privacy/filter.js")) {
      const state = url.includes("s=on") ? "on" : "off";
      return void filterFor(state).then(
        (js) => {
          res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
          res.end(js);
        },
        () => res.writeHead(500).end(), // the page then stays hidden
      );
    }
    if (url.startsWith("/__privacy/icon.png")) return void sendIcon(res);
    if (ICON_PATH.test(url.split("?")[0]) && readState() === "on") return void sendIcon(res);
    if (url === "/__privacy/state") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      return void res.end(JSON.stringify({ state: readState() }));
    }

    const wantsHtml = (req.headers.accept ?? "").includes("text/html");
    const headers = { ...req.headers };
    if (wantsHtml) headers["accept-encoding"] = "identity";
    const upstream = http.request(
      { host: "127.0.0.1", port: targetPort, method: req.method, path: url, headers },
      (up) => {
        const out = { ...up.headers };
        if (!wantsHtml || !(out["content-type"] ?? "").includes("text/html")) {
          res.writeHead(up.statusCode ?? 502, out);
          return void up.pipe(res);
        }
        const state = readState();
        delete out["content-length"];
        delete out.etag;
        out["cache-control"] = "no-store";
        res.writeHead(up.statusCode ?? 502, out);
        // Hold the stream until <head ...> has arrived, insert after it, then pass the rest through.
        let held = Buffer.alloc(0);
        let done = false;
        const insert = (buf) => {
          const text = buf.toString("latin1");
          const m = /<head(\s[^>]*)?>/i.exec(text);
          if (!m) return null;
          const at = m.index + m[0].length;
          return Buffer.concat([buf.subarray(0, at), Buffer.from(injection(state)), buf.subarray(at)]);
        };
        up.on("data", (chunk) => {
          if (done) return void res.write(chunk);
          held = Buffer.concat([held, chunk]);
          const withScript = insert(held);
          if (withScript) {
            done = true;
            res.write(withScript);
          } else if (held.length > 512 * 1024) {
            done = true;
            res.write(Buffer.concat([Buffer.from(injection(state)), held]));
          }
        });
        up.on("end", () => {
          if (!done) {
            // No <head>: put it first (after a doctype) so a page is never shown unfiltered.
            const text = held.toString("latin1");
            const m = /^\s*<!doctype[^>]*>/i.exec(text);
            const at = m ? m[0].length : 0;
            res.write(Buffer.concat([held.subarray(0, at), Buffer.from(injection(state)), held.subarray(at)]));
          }
          res.end();
        });
      },
    );
    upstream.on("error", () => {
      if (res.headersSent) return void res.end();
      if (wantsHtml) {
        res.writeHead(503, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
        return void res.end(STARTING_PAGE);
      }
      res.writeHead(502).end();
    });
    req.pipe(upstream);
  });

  server.on("upgrade", (req, socket, head) => {
    if ((req.url ?? "").startsWith("/__privacy/ws")) return acceptPrivacySocket(req, socket);
    // Dev server sockets (HMR): replay the request as received, then pipe both ways.
    const upstream = net.connect(targetPort, "127.0.0.1", () => {
      const lines = [`${req.method} ${req.url} HTTP/1.1`];
      for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      upstream.write(lines.join("\r\n") + "\r\n\r\n");
      if (head?.length) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    upstream.on("error", () => socket.destroy());
    socket.on("error", () => upstream.destroy());
  });

  server.listen(listenPort, () => {
    process.stdout.write(`privacy relay: http://localhost:${listenPort} -> :${targetPort} (state ${readState()})\n`);
  });
  return server;
}

// Direct use: node relay.mjs <listenPort> <targetPort>
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [listenPort, targetPort] = process.argv.slice(2).map(Number);
  startRelay({ listenPort, targetPort });
}
