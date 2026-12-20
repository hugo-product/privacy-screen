# privacy-screen

Work on an adult (or otherwise sensitive) web app in a café, on a train or at a coworking desk without showing it to the room.

## Is it for you?

| Your situation | For you? | Why |
|---|:---:|---|
| You build an adult or sensitive web app and work in cafés, trains, coworking | ✅ | That is exactly what it is for |
| You run the app on your own computer (`localhost`) with a dev server | ✅ | It sits in front of that dev server |
| You are at ease with a terminal and Node.js 18+ | ✅ | You start it and turn it on from the terminal |
| Your app is built with React (Next.js, Remix, Vite + React…) | ✅ | Best fit, tested with Next.js |
| Your app uses Vue, Svelte or plain HTML | ⚠️ | Works, but a page with a listed word can stay blank for up to 5 seconds |
| You use Chrome, Edge, Brave or Arc | ✅ | Tested |
| You use Firefox or Safari | ⚠️ | Not tested: the image swap may not work |
| Your dev server runs on HTTPS | ❌ | HTTP only |
| Your app speaks another language than English or French | ⚠️ | Add your own words to the list |
| You use Claude Code | ✅ | Bonus: a ready-made `/privacy on` / `/privacy off` command |
| You are not a developer | ❌ | There is no app to install, only scripts |
| You want to hide real websites while browsing | ❌ | It only filters your own dev server: use a browser extension |
| You want NSFW detection or moderation | ❌ | It does not look at images, it replaces all of them |
| You need the address bar hidden too | ❌ | A page cannot hide its own URL |
| You want to hide things from someone who uses your computer | ❌ | It only hides your screen from passers-by: the originals are still in your browser |

## 🚀 Quick start

1. Get it (once):

   ```bash
   git clone https://github.com/hugo-product/privacy-screen.git ~/privacy-screen
   ```

2. Start your dev server through the relay. Instead of `npx next dev`, run:

   ```bash
   node ~/privacy-screen/run.mjs 3000 3100 npx next dev --port 3100
   ```

   Open `http://localhost:3000` as usual. Other dev servers: see [Setup](#setup).

3. Before you go out, turn the screen on. Back home, turn it off:

   ```bash
   node ~/privacy-screen/privacy.mjs on
   node ~/privacy-screen/privacy.mjs off
   ```

4. Using Claude Code? Install the `/privacy` command:

   ```bash
   mkdir -p ~/.claude/skills/privacy && sed "s|/path/to/privacy-screen|$HOME/privacy-screen|g" ~/privacy-screen/skill/SKILL.md > ~/.claude/skills/privacy/SKILL.md
   ```

   Then type `/privacy on` or `/privacy off` in Claude Code.

## ⚙️ What it does

- Before you go out, `node privacy.mjs on`. Every photo, video and background image becomes a neutral picture. Explicit and suggestive words become vegetables of about the same length, so the layout barely moves ("Sexy nude photos" reads "Okra beet photos"). The tab icon becomes a neutral dot.
- Your open tabs switch by themselves, and the app stays fully usable: buttons, forms and navigation work as usual.
- A page stays hidden until it has been filtered. If the filter breaks, the page stays hidden: it never shows the originals by mistake.
- Back home, `node privacy.mjs off`. Your app's code never changes, and there are no dependencies: Node.js only.

## How it works in detail

```
browser ──▶ relay :3000 ──▶ dev server :3100
             │
             ├─ off: passes everything through, adds a tiny script that reloads the tab when the state changes
             └─ on:  also injects CSS + filter.js into each HTML page
```

When the screen is on:

- **Media.** CSS swaps what `<img>`, `<video>` and inline `background-image: url(...)` display (`content: url(...)`, `object-position`), so nothing original is ever painted, even before scripts run. `filter.js` then gives each media its own replacement, picked by a hash of its URL: the same media always gets the same picture, and the page does not flicker on re-render. SVG images (icons, logos) are left alone. Not covered: drawings in a `<canvas>`, inline `<svg><image>`, background images set in stylesheets (other than `bg-[url(...)]` classes), and `alt` / `aria-label` text.
- **Words.** `filter.js` replaces whole words from `words.mjs` in text nodes, title included, with the vegetable closest to it in length, so the layout barely moves (the same word always gets the same vegetable, case kept). It waits until React has hydrated a text node before changing it, so React never sees a hydration mismatch. Text fields you type in are never touched.
- **Tab icon.** Requests for `/favicon*`, `/icon*`, `/apple-icon*` and `/apple-touch-icon*` get a neutral grey-green dot.
- **Gate.** The page body stays transparent until the first full pass leaves nothing to replace. Client-side navigation is covered by a `MutationObserver`, which runs before the browser paints.
- **Peek.** Hold **Option/Alt** and hover a media to see the original, one at a time.
- **State.** `state.json`, written by `privacy.mjs`. Each relay watches it and pushes the change to open tabs over a WebSocket (one per tab, no polling). The state survives restarts.

## Setup

Requires Node.js 18+. Tested in Chromium-based browsers.

Start your dev server on an inner port, with the relay on the port you normally use. `run.mjs` starts both and stops both:

```bash
# node run.mjs <public port> <inner port> <dev server command...>
node ~/privacy-screen/run.mjs 3000 3100 npx next dev --port 3100
node ~/privacy-screen/run.mjs 5173 5273 npx vite --port 5273
node ~/privacy-screen/run.mjs 6006 6106 npx storybook dev -p 6106 --no-open
```

Keep opening `http://localhost:3000` as before. Never open the inner port: it is not filtered.

The replacement images are drawn on the relay's first start (30 SVG files in `img/`, portrait, square and landscape).

## Usage

```bash
node privacy.mjs on       # turn the screen on
node privacy.mjs off      # turn it off
node privacy.mjs toggle
node privacy.mjs status   # state, and which ports are behind the relay
```

`status` checks ports 3000, 3001, 3002, 5173, 6006 and 6007 by default. Set `PRIVACY_PORTS=3000,8080` to change the list. A port reported as "NOT behind the relay" runs a server started without `run.mjs`.

## Customizing

- **Words:** `words.mjs`. A trailing `*` matches any ending (`porn*` covers "porno" and "pornography"). Matching ignores case and takes whole words only, so `ass` never touches "assets". Edits apply at the next page load. Put words specific to your project (a brand name, your app's own wording) in `words.local.mjs`, which git ignores: `export const WORDS = ["..."];`
- **Vegetables:** also in `words.mjs`. They are chosen to have no double meaning (no eggplant, cucumber, carrot or zucchini) and cover lengths from 3 to 16 letters: each word gets the closest one.
- **Your own CSS:** put rules specific to your project in `privacy.local.css`, which git ignores. It is applied while the screen is on, for example to swap your logo for the neutral dot: `img[src*="my-logo"]:not(#x) { content: url(/__privacy/icon.png) !important; }` (the `:not(#x)` beats the rule that keeps SVG images).
- **Pictures:** edit `make-images.mjs` and run `node make-images.mjs`, or drop your own SVG files in `img/` with the same names (`p0`–`p9` portrait, `s0`–`s9` square, `l0`–`l9` landscape).

## Using it from Claude Code

`skill/SKILL.md` is a [Claude Code skill](https://docs.claude.com/en/docs/claude-code/skills) that adds a `/privacy on|off` command. The command in [Quick start](#-quick-start) installs it for a clone in `~/privacy-screen`. Cloned elsewhere? Replace `$HOME/privacy-screen` in that command with your path.

## License

MIT
