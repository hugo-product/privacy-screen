---
name: privacy
description: Turns the localhost privacy screen on or off (media swapped for neutral pictures, explicit words swapped for vegetables). Use when the user types /privacy, /privacy on, /privacy off, or asks for it in words.
---

# /privacy

The privacy screen is a relay in front of each local dev server started with `run.mjs`.

## Do

1. Run this command and nothing else (`/privacy` alone means `toggle`):
   `node /path/to/privacy-screen/privacy.mjs <on|off|toggle|status>`
   Open tabs reload by themselves within a second.
2. Answer in one line: the state, and each port listed.
3. If a port shows "NOT behind the relay", say that this server was started without `run.mjs`, and offer to restart it through the relay. Restart it only with the user's OK, since their tabs will reload.

## While the screen is on

- Never open an inner port (the one the dev server listens on behind the relay): it is not filtered.
- Your screenshots show the replacements. Ask the user before looking at a real media or a real text.
- Server logs may quote media file names, some of them explicit. Read them filtered (errors only, or a search) and never copy them into an answer.
