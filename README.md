# privacy-screen

Work on an adult (or otherwise sensitive) web app in a café, on a train or at a coworking desk without showing it to the room.

A small relay sits in front of your local dev server. When the screen is **on**, every photo, video and background image becomes a neutral generated picture, and explicit words become vegetables ("Sexy nude photos" reads "Okra beet photos"). The app stays fully usable: layout, buttons, forms and navigation work as usual. Turn it on before you leave, off when you are back. Your app's code does not change.

- No dependencies: Node.js only.
- Works with any dev server that serves HTML (Next.js, Vite, Storybook…). Text replacement is safe with React hydration.
- Open tabs switch by themselves when you toggle the screen: no manual reload.
- Fail-closed: while the screen is on, a page stays hidden until it has been filtered. If the filter breaks, the page stays hidden and says so.

> This is a screen against shoulder surfing, not a security boundary. The originals still reach your browser, your server logs and your dev tools.

## How it works

```
browser ──▶ relay :3000 ──▶ dev server :3100
             │
             ├─ off: passes everything through, adds a tiny script that reloads the tab when the state changes
             └─ on:  also injects CSS + filter.js into each HTML page
```

When the screen is on:

- **Media.** CSS swaps what `<img>`, `<video>` and inline `background-image: url(...)` display (`content: url(...)`, `object-position`), so nothing original is ever painted, even before scripts run. `filter.js` then gives each media its own replacement, picked by a hash of its URL: the same media always gets the same picture, and the page does not flicker on re-render. SVG images (icons, logos) are left alone.
- **Words.** `filter.js` replaces whole words from `words.mjs` in text nodes, title included, with the vegetable closest to it in length, so the layout barely moves (the same word always gets the same vegetable, case kept). It waits until React has hydrated a text node before changing it, so React never sees a hydration mismatch. Text fields you type in are never touched.
- **Tab icon.** Requests for `/favicon*`, `/icon*`, `/apple-icon*` and `/apple-touch-icon*` get a neutral grey-green dot.
- **Gate.** The page body stays transparent until the first full pass leaves nothing to replace. Client-side navigation is covered by a `MutationObserver`, which runs before the browser paints.
- **Peek.** Hold **Option/Alt** and hover a media to see the original, one at a time.
- **State.** `state.json`, written by `privacy.mjs`. Each relay watches it and pushes the change to open tabs over a WebSocket (one per tab, no polling). The state survives restarts.

## Setup

Requires Node.js 18+. Tested in Chromium-based browsers.

```bash
git clone https://github.com/hugo-product/privacy-screen.git
```

Start your dev server on an inner port, with the relay on the port you normally use. `run.mjs` starts both and stops both:

```bash
# node run.mjs <public port> <inner port> <dev server command...>
node /path/to/privacy-screen/run.mjs 3000 3100 npx next dev --port 3100
node /path/to/privacy-screen/run.mjs 5173 5273 npx vite --port 5273
node /path/to/privacy-screen/run.mjs 6006 6106 npx storybook dev -p 6106 --no-open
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

`skill/SKILL.md` is a [Claude Code skill](https://docs.claude.com/en/docs/claude-code/skills) that adds a `/privacy on|off` command. Copy it to `~/.claude/skills/privacy/SKILL.md` and set the path to `privacy.mjs` in it.

## Limitations

- Canvas, inline `<svg><image>`, CSS background images set in stylesheets (other than `bg-[url(...)]` classes) and `alt` / `aria-label` text are not replaced.
- Text React never takes over (raw HTML injected with `dangerouslySetInnerHTML`) is replaced after a 5-second fallback, so such a page can stay hidden for up to 5 seconds.
- Server logs and dev tools still show original URLs and text, and so does the address bar.
- `content: url(...)` on `<img>` is not supported everywhere: check your browser before relying on it.

## License

MIT
